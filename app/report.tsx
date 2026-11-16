import React, { useState, useEffect, useRef } from 'react';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Colors } from '../constants/Colors';
import { useLocationStore } from '../lib/locationStore';
import { findNearbyGauges, NearbyGauge, flowCategoryLabel } from '../lib/usgs';
import { generateFishingReport, FishingReport } from '../lib/claude';
import { getRecommendedFlies, detectRegion, getTimeOfDayAdvice } from '../lib/hatchChart';
import { usePurchaseStore } from '../lib/purchaseStore';
import { canGenerateReport, incrementReportCount, FREE_REPORT_LIMIT } from '../lib/purchases';
import { PaywallModal } from './paywall';
import { useSkillLevel } from '../lib/skillLevel';
import { LocationPickerModal } from '../components/LocationPickerModal';

const REPORT_CACHE_KEY = '@fishwiz_last_report';

const vintageBorder = {
  borderWidth: 2,
  borderColor: Colors.cardBorder,
  shadowColor: '#000',
  shadowOffset: { width: 4, height: 4 },
  shadowOpacity: 0.2,
  shadowRadius: 0,
  elevation: 4,
};

const BOBBER_SIZE = 48;
const STICK_HEIGHT = 20;

function BobberLoader() {
  const bobAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(bobAnim, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bobAnim, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const translateY = bobAnim.interpolate({ inputRange: [0, 1], outputRange: [-10, 10] });

  return (
    <View style={bobberStyles.overlay}>
      <View style={bobberStyles.lineContainer}>
        <View style={bobberStyles.fishingLine} />
      </View>
      <Animated.View style={[bobberStyles.bobberGroup, { transform: [{ translateY }] }]}>
        <View style={bobberStyles.stick} />
        <View style={bobberStyles.topHalf} />
        <View style={bobberStyles.bottomHalf} />
      </Animated.View>
      <Text style={bobberStyles.loadingText}>Reading the water...</Text>
    </View>
  );
}

export default function ReportScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { location, radiusMiles, locationLoading } = useLocationStore();
  const { skillLevel } = useSkillLevel();
  const [nearbyGauges, setNearbyGauges] = useState<NearbyGauge[]>([]);
  const [report, setReport] = useState<FishingReport | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const { isSubscribed, freeReportsUsed, refreshCount } = usePurchaseStore();

  const webhookUrl = (Constants.expoConfig?.extra?.n8nWebhookUrl as string | undefined) ?? '';

  const now = new Date();
  const month = now.getMonth() + 1;

  // Load cached report on mount
  useEffect(() => {
    AsyncStorage.getItem(REPORT_CACHE_KEY).then((raw) => {
      if (raw) {
        try {
          const cached = JSON.parse(raw) as FishingReport;
          setReport(cached);
          setFromCache(true);
        } catch {}
      }
    });
  }, []);

  useEffect(() => {
    if (!location) return;
    findNearbyGauges(location.lat, location.lng, radiusMiles).then(setNearbyGauges);
  }, [location, radiusMiles]);

  // Best gauge for conditions reference — first one with any data
  const bestGauge = nearbyGauges.find((g) => g.flowCfs !== null || g.waterTempF !== null) ?? nearbyGauges[0];

  function locationDisplay(): string {
    if (!location) return 'No location set';
    if (location.city) return location.city;
    if (bestGauge) return `Near ${bestGauge.siteName}`;
    return `${location.lat.toFixed(3)}°N, ${Math.abs(location.lng).toFixed(3)}°W`;
  }

  function locationCoords(): string | null {
    if (!location) return null;
    if (location.city) return `${location.lat.toFixed(3)}°N, ${Math.abs(location.lng).toFixed(3)}°W`;
    return null;
  }

  async function handleGenerateReport() {
    if (!location) return;
    const allowed = await canGenerateReport(isSubscribed);
    if (!allowed) { setShowPaywall(true); return; }
    const currentHour = new Date().getHours();
    const region = detectRegion(location.lat, location.lng);
    const { hatches, attractors } = getRecommendedFlies(month, bestGauge?.waterTempF ?? null, region);
    setLoading(true);
    const result = await generateFishingReport({
      location: locationDisplay(),
      lat: location.lat,
      lng: location.lng,
      month,
      currentHour,
      waterTempF: bestGauge?.waterTempF ?? null,
      flowCfs: bestGauge?.flowCfs ?? null,
      flowCondition: bestGauge
        ? flowCategoryLabel(bestGauge.flowCategory)
        : 'Unknown — no gauge data available',
      gaugeStreamName: bestGauge?.siteName ?? 'nearest gauge',
      nearbyStreams: nearbyGauges.slice(0, 8),
      activeHatches: hatches,
      attractorPatterns: attractors,
      timeOfDayAdvice: getTimeOfDayAdvice(currentHour),
      region,
      skillLevel,
    }, webhookUrl || undefined);
    if (result && !result.isError) {
      await incrementReportCount();
      await AsyncStorage.setItem(REPORT_CACHE_KEY, JSON.stringify(result));
    }
    await refreshCount();
    setReport(result);
    setFromCache(false);
    setLoading(false);
  }

  const ReportSection = ({ title, content, icon }: { title: string; content: string; icon: string }) => {
    if (!content) return null;
    return (
      <View style={styles.reportSection}>
        <View style={styles.reportSectionHeader}>
          <Text style={styles.reportSectionIcon}>{icon}</Text>
          <Text style={styles.reportSectionTitle}>{title}</Text>
        </View>
        <Text style={styles.reportSectionText}>{content}</Text>
      </View>
    );
  };

  return (
    <View style={{ flex: 1 }}>
    <ScrollView
      style={[styles.container, { paddingTop: insets.top + 8 }]}
      contentContainerStyle={styles.content}
    >
      {/* Hero header */}
      <Text style={styles.heroTitle}>{'AI\nReport'}</Text>

      {/* Gold divider */}
      <View style={styles.divider} />

      {/* Location + Conditions Summary */}
      {!locationLoading && (
        <View style={styles.contextCard}>
          <View style={styles.contextRow}>
            <Ionicons name="location" size={14} color={Colors.gold} />
            <View style={{ flex: 1 }}>
              <Text style={styles.contextPrimary}>{locationDisplay()}</Text>
              {locationCoords() && (
                <Text style={styles.contextSecondary}>{locationCoords()}</Text>
              )}
            </View>
          </View>
          {bestGauge && (
            <View style={styles.contextRow}>
              <Ionicons name="water-outline" size={14} color={Colors.gold} />
              <Text style={styles.contextPrimary}>
                {bestGauge.waterTempF ? `${bestGauge.waterTempF}°F · ` : ''}
                {bestGauge.flowCfs ? `${Math.round(bestGauge.flowCfs)} cfs` : 'Flow unknown'}
                {bestGauge.siteName ? ` — ${bestGauge.siteName}` : ''}
              </Text>
            </View>
          )}
          <View style={styles.contextRow}>
            <Ionicons name="calendar-outline" size={14} color={Colors.gold} />
            <Text style={styles.contextPrimary}>
              {now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
            </Text>
          </View>
          {!location && (
            <TouchableOpacity
              style={styles.setLocationBtn}
              onPress={() => setShowLocationModal(true)}
              activeOpacity={0.85}
            >
              <Ionicons name="search-outline" size={14} color={Colors.bgPrimary} />
              <Text style={styles.setLocationBtnText}>Set Location</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Generate Button */}
      <TouchableOpacity
        style={[styles.generateBtn, (loading || locationLoading || !location) && styles.generateBtnDisabled]}
        onPress={handleGenerateReport}
        disabled={loading || locationLoading || !location}
        activeOpacity={0.85}
      >
        <Ionicons name="sparkles" size={18} color={Colors.bgPrimary} />
        <Text style={styles.generateBtnText}>
          {loading ? 'Generating...' : 'Generate Report'}
        </Text>
      </TouchableOpacity>

      {/* Free report counter */}
      {!isSubscribed && !loading && (
        <Text style={styles.reportCounter}>
          {freeReportsUsed >= FREE_REPORT_LIMIT
            ? 'Upgrade to Pro for unlimited reports'
            : `${FREE_REPORT_LIMIT - freeReportsUsed} free report${FREE_REPORT_LIMIT - freeReportsUsed === 1 ? '' : 's'} remaining`}
        </Text>
      )}

      {/* Placeholder */}
      {!report && !loading && (
        <View style={styles.placeholder}>
          <Text style={styles.placeholderIcon}>🎣</Text>
          <Text style={styles.placeholderText}>
            Tap "Generate Report" for a full fishing briefing — what's hatching, which streams to hit, specific flies, and when to be on the water.
          </Text>
        </View>
      )}

      {/* Report Output */}
      {report && (
        <View style={styles.reportContainer}>
          {/* Offline cache banner */}
          {fromCache && (
            <View style={styles.cacheBanner}>
              <Ionicons name="cloud-offline-outline" size={14} color={Colors.statusWarn} />
              <Text style={styles.cacheBannerText}>
                Last saved report · {new Date(report.generatedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })} at {new Date(report.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          )}

          <View style={styles.reportHeader}>
            <Ionicons name="sparkles" size={16} color={Colors.gold} />
            <Text style={styles.reportHeaderTitle}>Fishing Report</Text>
            {!fromCache && (
              <Text style={styles.reportTime}>
                {new Date(report.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            )}
          </View>

          <ReportSection title="Right Now" content={report.conditions} icon="🌊" />

          {skillLevel === 'beginner' ? (
            <>
              <ReportSection title="Best Rig to Start With" content={report.flyRecommendations} icon="🪢" />
              <ReportSection title="What Your Fly Looks Like" content={report.topStreams} icon="🔍" />
              <ReportSection title="Where to Stand and How to Cast" content={report.proTips} icon="📍" />
            </>
          ) : (
            <>
              <ReportSection title="Flies to Tie On" content={report.flyRecommendations} icon="🪰" />
              {report.topStreams ? (
                <View style={styles.reportSection}>
                  <View style={styles.reportSectionHeader}>
                    <Text style={styles.reportSectionIcon}>🎯</Text>
                    <Text style={styles.reportSectionTitle}>Best Bets Today</Text>
                  </View>
                  <View style={styles.bestBetsCard}>
                    <Text style={styles.bestBetsText}>{report.topStreams}</Text>
                  </View>
                </View>
              ) : null}
              <ReportSection title="Tactics for Today" content={report.proTips} icon="🎣" />
            </>
          )}

          <ReportSection title="When to Fish" content={report.timing} icon="🕐" />

          {/* Feedback button */}
          <TouchableOpacity
            style={styles.feedbackBtn}
            onPress={() => router.push('/feedback')}
            activeOpacity={0.8}
          >
            <Ionicons name="chatbubble-outline" size={16} color={Colors.gold} />
            <Text style={styles.feedbackBtnText}>How'd it go? Log your session →</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
    {loading && <BobberLoader />}
    <PaywallModal visible={showPaywall} onClose={() => setShowPaywall(false)} reason="report" />
    <LocationPickerModal
      visible={showLocationModal}
      onClose={() => setShowLocationModal(false)}
      showRadius={false}
    />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bgPrimary },
  content: { paddingHorizontal: 20, paddingBottom: 48 },

  heroTitle: {
    textAlign: 'center',
    fontSize: 64,
    fontFamily: 'Fraunces_900Black',
    color: Colors.cream,
    letterSpacing: -2,
    lineHeight: 58,
    marginBottom: 16,
  },
  divider: {
    width: 80,
    height: 4,
    backgroundColor: Colors.gold + '4d',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 24,
  },

  contextCard: {
    backgroundColor: Colors.cardBg,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    gap: 10,
    ...vintageBorder,
  },
  contextRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  contextPrimary: { fontSize: 14, color: Colors.cardTextMuted, fontFamily: 'DM_Sans_400Regular', flex: 1 },
  contextSecondary: { fontSize: 11, color: Colors.cardTextDim, fontFamily: 'DM_Sans_400Regular', opacity: 0.6, marginTop: 2 },
  setLocationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.gold,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginTop: 10,
    alignSelf: 'flex-start',
  },
  setLocationBtnText: {
    fontSize: 12,
    fontFamily: 'DM_Sans_900Black',
    color: Colors.bgPrimary,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  generateBtn: {
    backgroundColor: Colors.gold,
    borderRadius: 10,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 20,
  },
  generateBtnDisabled: { backgroundColor: Colors.gold + '66' },
  generateBtnText: {
    fontSize: 14,
    fontFamily: 'DM_Sans_900Black',
    color: Colors.bgPrimary,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },

  reportCounter: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 12,
    color: Colors.creamDim,
    textAlign: 'center',
    marginTop: -4,
    marginBottom: 16,
  },

  placeholder: {
    backgroundColor: Colors.cardBg,
    borderRadius: 12,
    padding: 28,
    alignItems: 'center',
    ...vintageBorder,
    gap: 14,
  },
  placeholderIcon: { fontSize: 48 },
  placeholderText: {
    fontSize: 13,
    color: Colors.cardTextMuted,
    textAlign: 'center',
    lineHeight: 20,
    fontFamily: 'DM_Sans_400Regular',
  },

  cacheBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.statusWarn + '18',
    borderWidth: 1.5,
    borderColor: Colors.statusWarn + '44',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  cacheBannerText: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 12,
    color: Colors.statusWarn,
    flex: 1,
  },
  feedbackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: Colors.gold + '44',
    borderRadius: 10,
    paddingVertical: 14,
    marginTop: 8,
    marginBottom: 8,
  },
  feedbackBtnText: {
    fontFamily: 'DM_Sans_700Bold',
    fontSize: 13,
    color: Colors.gold,
    letterSpacing: 0.3,
  },
  reportContainer: { paddingTop: 8 },
  reportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 4,
    borderBottomColor: Colors.cream + '1a',
  },
  reportHeaderTitle: {
    fontSize: 14,
    fontFamily: 'DM_Sans_900Black',
    color: Colors.cream,
    flex: 1,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  reportTime: { fontSize: 11, color: Colors.creamDim, fontFamily: 'DM_Sans_400Regular' },

  reportSection: { marginBottom: 24 },
  reportSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
    paddingTop: 12,
    borderTopWidth: 4,
    borderTopColor: Colors.cream + '1a',
  },
  reportSectionIcon: { fontSize: 22 },
  reportSectionTitle: {
    fontSize: 18,
    fontFamily: 'Fraunces_900Black',
    color: Colors.cream,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  reportSectionText: {
    fontSize: 14,
    color: Colors.cream,
    opacity: 0.85,
    lineHeight: 22,
    fontFamily: 'DM_Sans_900Black',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },

  bestBetsCard: {
    backgroundColor: Colors.gold,
    borderRadius: 10,
    padding: 18,
    ...vintageBorder,
    borderColor: Colors.cream + '33',
  },
  bestBetsText: {
    fontSize: 15,
    fontFamily: 'Fraunces_900Black_Italic',
    color: Colors.bgPrimary,
    lineHeight: 22,
    letterSpacing: -0.3,
  },
});

const bobberStyles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: Colors.bgPrimary,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  lineContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    top: '50%',
    marginTop: STICK_HEIGHT + BOBBER_SIZE / 4,
  },
  fishingLine: {
    width: 200,
    height: 2,
    backgroundColor: Colors.cream,
    opacity: 0.25,
    borderRadius: 1,
  },
  bobberGroup: {
    alignItems: 'center',
    marginTop: -(STICK_HEIGHT + BOBBER_SIZE / 2),
  },
  stick: {
    width: 5,
    height: STICK_HEIGHT,
    backgroundColor: Colors.cream,
    borderRadius: 2,
    opacity: 0.7,
  },
  topHalf: {
    width: BOBBER_SIZE,
    height: BOBBER_SIZE / 2,
    backgroundColor: '#d0575f',
    borderTopLeftRadius: BOBBER_SIZE / 2,
    borderTopRightRadius: BOBBER_SIZE / 2,
  },
  bottomHalf: {
    width: BOBBER_SIZE,
    height: BOBBER_SIZE / 2,
    backgroundColor: '#f0e9d8',
    borderBottomLeftRadius: BOBBER_SIZE / 2,
    borderBottomRightRadius: BOBBER_SIZE / 2,
  },
  loadingText: {
    marginTop: BOBBER_SIZE + STICK_HEIGHT + 28,
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 14,
    color: Colors.creamMuted,
    letterSpacing: 0.5,
    opacity: 0.8,
  },
});
