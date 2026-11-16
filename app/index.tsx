import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Colors } from '../constants/Colors';
import { Ionicons } from '@expo/vector-icons';
import { useLocationStore } from '../lib/locationStore';
import { LocationPickerModal } from '../components/LocationPickerModal';
import { fetchStreamConditions, StreamConditions } from '../lib/usgs';
import { findNearbyGauges } from '../lib/usgs';
import { getRecommendedFlies, detectRegion, getTimeOfDayAdvice } from '../lib/hatchChart';
import { getSeasonStatus, extractStateCode } from '../lib/fishingSeasons';
import { PaywallModal } from './paywall';

type WeatherData = {
  tempF: number;
  code: number;
  windMph: number;
  precipitation: number;
};

function getTimePeriodName(hour: number): string {
  if (hour >= 5 && hour < 8) return 'Dawn';
  if (hour >= 8 && hour < 11) return 'Morning';
  if (hour >= 11 && hour < 14) return 'Midday';
  if (hour >= 14 && hour < 17) return 'Afternoon';
  if (hour >= 17 && hour < 20) return 'Evening';
  if (hour >= 20 && hour < 22) return 'Dusk';
  return 'Night';
}

function getWeatherEmoji(code: number): string {
  if (code === 0) return '☀️';
  if (code <= 3) return '⛅';
  if (code <= 48) return '🌫️';
  if (code <= 67) return '🌧️';
  if (code <= 77) return '❄️';
  if (code <= 82) return '🌦️';
  return '⛈️';
}

function getWeatherDescription(code: number): string {
  if (code === 0) return 'Clear sky';
  if (code <= 3) return 'Partly cloudy';
  if (code <= 48) return 'Foggy';
  if (code <= 67) return 'Rainy';
  if (code <= 77) return 'Snowy';
  if (code <= 82) return 'Showers';
  return 'Thunderstorm';
}

function getFishingCondition(code: number, windMph: number): { label: string; color: string } {
  if (code >= 95) return { label: 'Stay home', color: Colors.statusDanger };
  if (code >= 80 || windMph > 25) return { label: 'Challenging', color: Colors.statusWarn };
  if (code <= 3) return { label: 'Great day', color: Colors.statusGood };
  return { label: 'Good day', color: Colors.gold };
}

// ── Weather cache (module-level, persists across renders/tab switches) ────────
let weatherCache: { data: WeatherData; key: string; ts: number } | null = null;
const WEATHER_CACHE_TTL = 30 * 60 * 1000; // 30 minutes

// ── FlyTypeIcon ──────────────────────────────────────────────────────────────
function FlyTypeIcon({ type }: { type: string }) {
  const map: Record<string, { label: string; color: string }> = {
    dry:      { label: 'DRY', color: Colors.statusGood },
    nymph:    { label: 'NYM', color: Colors.gold },
    streamer: { label: 'STR', color: Colors.accent },
    emerger:  { label: 'EMG', color: Colors.statusWarn },
  };
  const { label, color } = map[type] ?? { label: 'FLY', color: Colors.creamDim };
  return (
    <View style={{
      backgroundColor: color + '22',
      borderWidth: 1.5,
      borderColor: color + '66',
      borderRadius: 4,
      paddingHorizontal: 5,
      paddingVertical: 2,
      minWidth: 30,
      alignItems: 'center',
    }}>
      <Text style={{ fontSize: 8, color, fontFamily: 'DM_Sans_900Black', letterSpacing: 0.8 }}>
        {label}
      </Text>
    </View>
  );
}

// ── HomeScreen ───────────────────────────────────────────────────────────────
export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { location, radiusMiles, locationLoading } = useLocationStore();

  const [dataLoading, setDataLoading] = useState(false);
  const [conditions, setConditions] = useState<StreamConditions | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherFailed, setWeatherFailed] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);

  // Location picker modal
  const [showLocationModal, setShowLocationModal] = useState(false);

  const now = new Date();
  const month = now.getMonth() + 1;
  const hour = now.getHours();

  const region = location ? detectRegion(location.lat, location.lng) : 'appalachian';
  const { hatches } = getRecommendedFlies(month, conditions?.waterTempF ?? null, region);
  const timeAdvice = getTimeOfDayAdvice(hour);
  const topHatch = hatches[0];

  const loadData = useCallback(async () => {
    if (!location) return;
    setDataLoading(true);
    setWeatherFailed(false);

    await Promise.allSettled([
      (async () => {
        const wKey = `${location.lat.toFixed(2)},${location.lng.toFixed(2)}`;
        if (weatherCache && weatherCache.key === wKey && Date.now() - weatherCache.ts < WEATHER_CACHE_TTL) {
          setWeather(weatherCache.data);
          return;
        }
        try {
          // Use current Open-Meteo param names (weather_code, wind_speed_10m)
          const url = `https://api.open-meteo.com/v1/forecast?latitude=${location.lat}&longitude=${location.lng}&current=temperature_2m,weather_code,wind_speed_10m,precipitation&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto`;
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 8_000);
          const res = await fetch(url, { signal: controller.signal });
          clearTimeout(timeout);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          const tempF = data.current?.temperature_2m;
          if (tempF == null) throw new Error('Missing temperature');
          const w: WeatherData = {
            tempF: Math.round(tempF),
            code: data.current?.weather_code ?? data.current?.weathercode ?? 0,
            windMph: Math.round(data.current?.wind_speed_10m ?? data.current?.windspeed_10m ?? 0),
            precipitation: data.current?.precipitation ?? 0,
          };
          weatherCache = { data: w, key: wKey, ts: Date.now() };
          setWeather(w);
        } catch {
          setWeatherFailed(true);
        }
      })(),
      (async () => {
        try {
          const gauges = await findNearbyGauges(location.lat, location.lng, radiusMiles);
          const best = gauges.find((g) => g.flowCfs !== null || g.waterTempF !== null);
          if (best) {
            setConditions({
              siteId: best.siteId,
              siteName: best.siteName,
              flowCfs: best.flowCfs,
              waterTempF: best.waterTempF,
              waterTempC: best.waterTempF !== null ? Math.round((best.waterTempF - 32) * 5 / 9) : null,
              gaugeHeight: best.gaugeHeight,
              timestamp: best.timestamp,
              flowCategory: best.flowCategory,
            });
          }
        } catch {
          // conditions unavailable
        }
      })(),
    ]);

    setDataLoading(false);
  }, [location, radiusMiles]);

  useEffect(() => {
    if (location) loadData();
  }, [location, loadData]);

  const locationLabel = locationLoading
    ? 'Getting location…'
    : location?.city
    ? location.city
    : location
    ? `${location.lat.toFixed(2)}°N, ${Math.abs(location.lng).toFixed(2)}°W`
    : 'Set your location';

  const stateCode = location?.city ? extractStateCode(location.city) : null;
  const season = stateCode ? getSeasonStatus(stateCode) : null;

  const weatherEmoji = weather ? getWeatherEmoji(weather.code) : '🌤';
  const weatherDesc = weather
    ? getWeatherDescription(weather.code)
    : weatherFailed ? 'Unavailable' : 'Loading…';
  const fishing = weather ? getFishingCondition(weather.code, weather.windMph) : null;
  // Only block the full screen on first load (no data yet). During refreshes, keep showing existing data.
  const hasData = conditions !== null || weather !== null;
  const initializing = locationLoading || (dataLoading && !hasData);
  const isRefreshing = dataLoading && hasData;

  return (
    <>
      <ScrollView
        style={[styles.container, { paddingTop: insets.top + 8 }]}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero title + location chip */}
        <View style={styles.heroSection}>
          <Text style={styles.heroTitle}>Fish Wiz</Text>
          <TouchableOpacity
            style={styles.locationChip}
            onPress={() => setShowLocationModal(true)}
            activeOpacity={0.7}
          >
            <Ionicons name="location" size={13} color={Colors.gold} />
            <Text style={styles.locationChipText} numberOfLines={1}>
              {locationLabel}
            </Text>
            <Ionicons name="chevron-forward" size={13} color={Colors.cream + '80'} />
          </TouchableOpacity>
        </View>

        {/* Season Banner */}
        {season && (
          <TouchableOpacity
            style={styles.seasonBanner}
            onPress={() => { const { Linking } = require('react-native'); Linking.openURL(season.agencyUrl); }}
            activeOpacity={0.8}
          >
            <View style={styles.seasonHeader}>
              <Text style={styles.seasonTitle}>TROUT SEASON</Text>
              <Ionicons name="open-outline" size={12} color={Colors.creamDim} />
            </View>
            {season.waterTypes.map((wt, i) => {
              const dotColor = wt.status === 'open' ? Colors.statusGood : wt.status === 'closed' ? Colors.accent : wt.status === 'catch_release' ? Colors.statusWarn : Colors.creamDim;
              return (
                <View key={i} style={styles.seasonRow}>
                  <View style={[styles.seasonDot, { backgroundColor: dotColor }]} />
                  <Text style={styles.seasonWaterName}>{wt.name}</Text>
                  <Text style={[styles.seasonStatusLabel, { color: dotColor }]}>{wt.statusLabel}</Text>
                  {wt.nextChange ? <Text style={styles.seasonNext}>{wt.nextChange}</Text> : null}
                </View>
              );
            })}
          </TouchableOpacity>
        )}

        {isRefreshing && (
          <View style={styles.refreshingBar}>
            <ActivityIndicator size="small" color={Colors.gold} />
            <Text style={styles.refreshingText}>Updating…</Text>
          </View>
        )}

        {initializing ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.gold} />
          </View>
        ) : !location ? (
          <View style={styles.loadingContainer}>
            <Ionicons name="location-outline" size={48} color={Colors.creamDim} />
            <Text style={styles.noLocationText}>
              Choose an area to see stream conditions and hatch charts. Type any city — no GPS needed.
            </Text>
            <TouchableOpacity
              style={styles.setLocationBtn}
              onPress={() => setShowLocationModal(true)}
              activeOpacity={0.85}
            >
              <Ionicons name="search-outline" size={16} color={Colors.bgPrimary} />
              <Text style={styles.setLocationBtnText}>Set Location</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* ── HATCHING CARD ── */}
            <TouchableOpacity
              style={styles.hatchCard}
              onPress={() => router.push('/flies')}
              activeOpacity={0.85}
            >
              {/* Mascot */}
              <Image
                source={require('../assets/mascot.png')}
                style={styles.mascot}
                resizeMode="contain"
                pointerEvents="none"
              />

              <View style={styles.labelRow}>
                <Ionicons name="bug" size={14} color={Colors.cardText} />
                <Text style={styles.cardLabel}>HATCHING</Text>
              </View>

              {topHatch ? (
                <>
                  <Text style={styles.hatchName}>{topHatch.insect}</Text>
                  <Text style={styles.hatchLatin}>{topHatch.latinName}</Text>

                  <View style={styles.pillRow}>
                    <View style={styles.pill}>
                      <Ionicons name="time-outline" size={12} color={Colors.cream} style={{ opacity: 0.8 }} />
                      <Text style={styles.pillText}>
                        {topHatch.timeOfDay.charAt(0).toUpperCase() + topHatch.timeOfDay.slice(1)}
                      </Text>
                    </View>
                    <View style={styles.pill}>
                      <Ionicons name="water-outline" size={12} color={Colors.cream} style={{ opacity: 0.8 }} />
                      <Text style={styles.pillText}>
                        {topHatch.waterTempMin}–{topHatch.waterTempMax}°F
                      </Text>
                    </View>
                  </View>

                  <View style={styles.flyListDivider} />

                  {topHatch.flies.slice(0, 4).map((fly) => (
                    <View key={fly.name} style={styles.flyRow}>
                      <FlyTypeIcon type={fly.type} />
                      <Text style={styles.flyName} numberOfLines={1}>{fly.name}</Text>
                      <View style={styles.flySizeBadge}>
                        <Text style={styles.flySizeText}>#{fly.size}</Text>
                      </View>
                    </View>
                  ))}
                </>
              ) : (
                <>
                  <Text style={styles.hatchName}>Attractors</Text>
                  <Text style={styles.hatchLatin}>No major hatches this month</Text>
                  <Text style={styles.moreLink}>See all patterns →</Text>
                </>
              )}
            </TouchableOpacity>

            {/* ── BOTTOM ROW — Weather + Right Now ── */}
            <View style={styles.bottomRow}>

              {/* WEATHER */}
              <View style={styles.smallCard}>
                <View style={styles.labelRow}>
                  <Text style={styles.weatherEmoji}>{weatherEmoji}</Text>
                  <Text style={styles.cardLabel}>Weather</Text>
                </View>
                <Text style={styles.tempValue}>
                  {weather ? `${weather.tempF}°` : weatherFailed ? '—' : '--°'}
                </Text>
                <Text style={styles.weatherDesc}>{weatherDesc}</Text>
                {weather != null && (
                  <Text style={styles.windText}>{weather.windMph} mph wind</Text>
                )}
                {weatherFailed && !weather && (
                  <TouchableOpacity onPress={loadData} activeOpacity={0.7}>
                    <Text style={styles.retryText}>Tap to retry</Text>
                  </TouchableOpacity>
                )}
                <View style={{ flex: 1 }} />
                {fishing && (
                  <View style={[styles.conditionBadge, { borderColor: fishing.color }]}>
                    <View style={[styles.conditionDot, { backgroundColor: fishing.color }]} />
                    <Text style={[styles.conditionText, { color: fishing.color }]}>{fishing.label}</Text>
                  </View>
                )}
              </View>

              {/* RIGHT NOW */}
              <View style={styles.smallCard}>
                <View style={styles.labelRow}>
                  <Ionicons name="time-outline" size={14} color={Colors.cardText} />
                  <Text style={styles.cardLabel}>Right Now</Text>
                </View>
                <Text style={styles.periodName} numberOfLines={1} adjustsFontSizeToFit>{getTimePeriodName(hour).toUpperCase()}</Text>
                <Text style={styles.adviceText} numberOfLines={6}>{timeAdvice}</Text>
              </View>

            </View>
          </>
        )}
      </ScrollView>

      {/* ── LOCATION PICKER MODAL ── */}
      <LocationPickerModal
        visible={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        onLockedRadius={() => setShowPaywall(true)}
      />
      <PaywallModal visible={showPaywall} onClose={() => setShowPaywall(false)} reason="radius" />
    </>
  );
}

const vintageBorder = {
  borderWidth: 2,
  borderColor: Colors.cardBorder,
  shadowColor: '#000',
  shadowOffset: { width: 4, height: 4 },
  shadowOpacity: 0.2,
  shadowRadius: 0,
  elevation: 4,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bgPrimary,
    paddingHorizontal: 20,
  },
  content: {
    paddingBottom: 24,
  },
  /* Season banner */
  seasonBanner: {
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 16,
    borderWidth: 1.5,
    backgroundColor: Colors.bgSecondary,
    borderColor: Colors.cream + '18',
    gap: 7,
  },
  seasonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  seasonTitle: {
    fontFamily: 'DM_Sans_900Black',
    fontSize: 9,
    color: Colors.gold,
    letterSpacing: 2,
  },
  seasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  seasonDot: { width: 7, height: 7, borderRadius: 4 },
  seasonWaterName: {
    fontFamily: 'DM_Sans_700Bold',
    fontSize: 11,
    color: Colors.cream,
    flex: 1,
  },
  seasonStatusLabel: {
    fontFamily: 'DM_Sans_900Black',
    fontSize: 10,
    letterSpacing: 0.3,
  },
  seasonNext: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 10,
    color: Colors.creamDim,
  },
  /* Hero section */
  heroSection: {
    position: 'relative',
    marginBottom: 16,
    alignItems: 'center',
  },
  heroTitle: {
    fontSize: 52,
    color: Colors.cream,
    fontFamily: 'Fraunces_900Black',
    letterSpacing: -1.5,
    lineHeight: 56,
    marginBottom: 8,
    textAlign: 'center',
  },

  /* Location chip */
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: Colors.bgSecondary,
    borderRadius: 100,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: Colors.cream + '1a',
    maxWidth: 260,
  },
  locationChipText: {
    fontSize: 11,
    color: Colors.cream,
    fontFamily: 'DM_Sans_700Bold',
    letterSpacing: 0.5,
    flex: 1,
  },

  refreshingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
    opacity: 0.6,
  },
  refreshingText: {
    fontSize: 11,
    color: Colors.gold,
    fontFamily: 'DM_Sans_700Bold',
    letterSpacing: 0.5,
  },
  retryText: {
    fontSize: 11,
    color: Colors.gold,
    fontFamily: 'DM_Sans_700Bold',
    marginTop: 4,
    textDecorationLine: 'underline',
  },
  loadingContainer: {
    height: 300,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  noLocationText: {
    fontSize: 14,
    color: Colors.creamDim,
    fontFamily: 'DM_Sans_400Regular',
    textAlign: 'center',
    maxWidth: 260,
    lineHeight: 21,
  },
  setLocationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.gold,
    borderRadius: 10,
    paddingVertical: 13,
    paddingHorizontal: 24,
    marginTop: 6,
  },
  setLocationBtnText: {
    fontSize: 13,
    fontFamily: 'DM_Sans_900Black',
    color: Colors.bgPrimary,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  /* ─── Hatching card ─── */
  hatchCard: {
    backgroundColor: Colors.cardBg,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    ...vintageBorder,
    overflow: 'visible',
  },
  mascot: {
    position: 'absolute',
    top: -44,
    right: -8,
    width: 140,
    height: 140,
    opacity: 0.95,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  cardLabel: {
    fontSize: 11,
    fontFamily: 'DM_Sans_900Black',
    color: Colors.cardText,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  hatchName: {
    fontSize: 28,
    fontFamily: 'Fraunces_900Black',
    color: Colors.cardText,
    letterSpacing: -1,
    lineHeight: 30,
    marginBottom: 2,
    maxWidth: '72%',
  },
  hatchLatin: {
    fontSize: 12,
    color: Colors.cardTextMuted,
    fontStyle: 'italic',
    marginBottom: 10,
    fontFamily: 'DM_Sans_400Regular',
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.bgPrimary,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 2,
    borderColor: Colors.cream + '1a',
  },
  pillText: {
    fontSize: 11,
    color: Colors.cream,
    fontFamily: 'DM_Sans_900Black',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  flyListDivider: {
    borderTopWidth: 2,
    borderTopColor: Colors.cardBorder,
    marginBottom: 12,
  },
  flyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  flyName: {
    flex: 1,
    fontSize: 16,
    color: Colors.cardText,
    fontFamily: 'DM_Sans_700Bold',
    letterSpacing: -0.3,
  },
  flySizeBadge: {
    backgroundColor: Colors.gold + '1a',
    borderWidth: 2,
    borderColor: Colors.gold + '33',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  flySizeText: {
    fontSize: 11,
    color: Colors.gold,
    fontFamily: 'DM_Sans_900Black',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  moreLink: {
    fontSize: 13,
    color: Colors.gold,
    fontFamily: 'DM_Sans_700Bold',
    marginTop: 8,
  },

  /* ─── Bottom row ─── */
  bottomRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 8,
  },
  smallCard: {
    flex: 1,
    backgroundColor: Colors.cardBg,
    borderRadius: 12,
    padding: 16,
    minHeight: 180,
    ...vintageBorder,
  },
  weatherEmoji: { fontSize: 14 },
  tempValue: {
    fontSize: 48,
    fontFamily: 'Fraunces_900Black',
    color: Colors.cardText,
    letterSpacing: -2,
    lineHeight: 52,
    marginBottom: 2,
  },
  weatherDesc: {
    fontSize: 12,
    color: Colors.cardTextMuted,
    fontFamily: 'DM_Sans_700Bold',
    marginBottom: 2,
  },
  windText: {
    fontSize: 11,
    color: Colors.cardTextDim,
    fontFamily: 'DM_Sans_400Regular',
    marginBottom: 8,
  },
  conditionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 2,
    borderRadius: 100,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  conditionDot: { width: 6, height: 6, borderRadius: 3 },
  conditionText: { fontSize: 10, fontFamily: 'DM_Sans_900Black', letterSpacing: 0.5, textTransform: 'uppercase' },
  periodName: {
    fontSize: 24,
    fontFamily: 'Fraunces_900Black',
    color: Colors.cardText,
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  adviceText: {
    fontSize: 12,
    color: Colors.cardTextMuted,
    lineHeight: 18,
    fontFamily: 'DM_Sans_400Regular',
  },

});
