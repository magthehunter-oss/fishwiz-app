import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Linking,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useLocationStore } from '../lib/locationStore';
import { findNearbyGauges, NearbyGauge, flowCategoryLabel, flowCategoryColor } from '../lib/usgs';
import { Colors } from '../constants/Colors';
import { getRegulation, REGULATION_BADGE, RegulationMatch } from '../lib/regulations';
import { LocationPickerModal } from '../components/LocationPickerModal';
import { PaywallModal } from './paywall';

const vintageBorder = {
  borderWidth: 2,
  borderColor: Colors.cardBorder,
  shadowColor: '#000',
  shadowOffset: { width: 4, height: 4 },
  shadowOpacity: 0.2,
  shadowRadius: 0,
  elevation: 4,
};

function formatTimestamp(ts: string): string {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function tempAdvice(tempF: number): string {
  if (tempF < 38) return '🥶 Very cold — slow nymph presentations near bottom.';
  if (tempF < 48) return '❄️ Cold — midday midge/BWO activity. Deep nymphing.';
  if (tempF < 58) return '✅ Good — prime range for hatches and feeding.';
  if (tempF < 65) return '✅ Excellent — peak feeding, dry fly and nymph both effective.';
  if (tempF < 70) return '⚠️ Warm — fish early morning and evening.';
  if (tempF < 75) return '⚠️ Hot — significant stress on trout. Early morning only.';
  return '🚫 Too warm — protect the fish.';
}

function buildMapHtml(gauges: NearbyGauge[], location: { lat: number; lng: number }): string {
  const markers = JSON.stringify(
    gauges.map((g) => ({
      siteId: g.siteId,
      name: g.siteName,
      lat: g.lat,
      lng: g.lng,
      color: flowCategoryColor(g.flowCategory),
    }))
  );

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: ${Colors.bgPrimary}; overflow: hidden; }
    #map { width: 100vw; height: 100vh; }
    .leaflet-container { background: #071a18; }
    .leaflet-control-attribution { display: none; }
    .leaflet-control-zoom { border: none !important; margin: 14px !important; }
    .leaflet-control-zoom a {
      background: ${Colors.bgSecondary} !important;
      color: ${Colors.gold} !important;
      border: 1px solid ${Colors.gold} !important;
      width: 34px !important; height: 34px !important;
      line-height: 32px !important; font-size: 20px !important;
      display: flex !important; align-items: center !important; justify-content: center !important;
    }
    .leaflet-control-zoom-in { border-radius: 8px 8px 0 0 !important; }
    .leaflet-control-zoom-out { border-radius: 0 0 8px 8px !important; }
    @keyframes pulse { 0% { transform: scale(1); opacity: 0.7; } 100% { transform: scale(3.5); opacity: 0; } }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: true });
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19, subdomains: 'abcd'
    }).addTo(map);
    var userLat = ${location.lat};
    var userLng = ${location.lng};
    var userHtml =
      '<div style="position:relative;width:16px;height:16px;">' +
        '<div style="position:absolute;inset:0;background:rgba(177,137,67,0.45);border-radius:50%;animation:pulse 1.8s ease-out infinite;"></div>' +
        '<div style="position:absolute;inset:3px;background:${Colors.gold};border-radius:50%;border:2px solid ${Colors.cream};box-shadow:0 0 8px rgba(177,137,67,0.8);"></div>' +
      '</div>';
    L.marker([userLat, userLng], {
      icon: L.divIcon({ html: userHtml, iconSize: [16, 16], iconAnchor: [8, 8], className: '' }),
      zIndexOffset: 1000
    }).addTo(map);
    var gaugesData = ${markers};
    gaugesData.forEach(function(g) {
      var dotHtml =
        '<div style="position:relative;">' +
          '<div style="width:14px;height:14px;background:' + g.color + ';border:2.5px solid rgba(255,255,255,0.9);border-radius:50%;box-shadow:0 2px 10px rgba(0,0,0,0.7);"></div>' +
          '<div style="position:absolute;left:18px;top:-2px;white-space:nowrap;font-family:-apple-system,sans-serif;font-size:11px;font-weight:700;color:#fff;text-shadow:0 1px 5px rgba(0,0,0,0.95);">' + g.name + '</div>' +
        '</div>';
      L.marker([g.lat, g.lng], {
        icon: L.divIcon({ html: dotHtml, iconSize: [200, 14], iconAnchor: [7, 7], className: '' })
      }).addTo(map).on('click', function() {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ siteId: g.siteId }));
        }
      });
    });
    var allPoints = [[userLat, userLng]].concat(gaugesData.map(function(g) { return [g.lat, g.lng]; }));
    map.fitBounds(L.latLngBounds(allPoints), { padding: [50, 50] });
  </script>
</body>
</html>`;
}

export default function StreamsScreen() {
  const insets = useSafeAreaInsets();
  const { location, radiusMiles, locationLoading } = useLocationStore();
  const [gauges, setGauges] = useState<NearbyGauge[]>([]);
  const [selected, setSelected] = useState<NearbyGauge | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [view, setView] = useState<'list' | 'map'>('list');
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);

  useEffect(() => {
    if (!location) return;
    setLoading(true);
    findNearbyGauges(location.lat, location.lng, radiusMiles).then((results) => {
      setGauges(results);
      setLoading(false);
    });
  }, [location, radiusMiles]);

  async function onRefresh() {
    if (!location) return;
    setRefreshing(true);
    const results = await findNearbyGauges(location.lat, location.lng, radiusMiles, true);
    setGauges(results);
    setRefreshing(false);
  }

  function openMaps(gauge: NearbyGauge) {
    // maps:// is the standard Apple Maps scheme on iOS and iPadOS
    const appleMaps = `maps://?daddr=${gauge.lat},${gauge.lng}`;
    Linking.canOpenURL(appleMaps).then((supported) => {
      if (supported) {
        return Linking.openURL(appleMaps);
      }
      return Linking.openURL(`https://maps.google.com/?daddr=${gauge.lat},${gauge.lng}`);
    }).catch(() => {
      Linking.openURL(`https://maps.google.com/?daddr=${gauge.lat},${gauge.lng}`);
    });
  }

  function handleMapMessage(event: { nativeEvent: { data: string } }) {
    try {
      const { siteId } = JSON.parse(event.nativeEvent.data);
      const gauge = gauges.find((g) => g.siteId === siteId);
      if (gauge) setSelected(gauge);
    } catch {}
  }

  const isLoading = locationLoading || loading;

  return (
    <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
      {/* Header */}
      <Text style={styles.screenTitle}>Streams</Text>

      {/* Toggle */}
      {!isLoading && gauges.length > 0 && (
        <View style={styles.toggleWrapper}>
          <View style={styles.toggleRow}>
            <TouchableOpacity
              style={[styles.toggleBtn, view === 'list' && styles.toggleActive]}
              onPress={() => setView('list')}
              activeOpacity={0.8}
            >
              <Ionicons name="list" size={14} color={view === 'list' ? Colors.cardText : Colors.cream + '80'} />
              <Text style={[styles.toggleText, view === 'list' && styles.toggleTextActive]}>List</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleBtn, view === 'map' && styles.toggleActive]}
              onPress={() => setView('map')}
              activeOpacity={0.8}
            >
              <Ionicons name="map-outline" size={14} color={view === 'map' ? Colors.cardText : Colors.cream + '80'} />
              <Text style={[styles.toggleText, view === 'map' && styles.toggleTextActive]}>Map</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {isLoading ? (
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color={Colors.gold} />
          <Text style={styles.loadingText}>
            {locationLoading ? 'Getting your location…' : 'Finding nearby gauges…'}
          </Text>
        </View>
      ) : !location ? (
        <View style={styles.emptyState}>
          <Ionicons name="location-outline" size={48} color={Colors.creamDim} />
          <Text style={styles.emptyText}>No location set</Text>
          <Text style={styles.emptySubtext}>Choose an area to find nearby streams. Type any city — no GPS needed.</Text>
          <TouchableOpacity
            style={styles.setLocationBtn}
            onPress={() => setShowLocationModal(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="search-outline" size={16} color={Colors.bgPrimary} />
            <Text style={styles.setLocationBtnText}>Set Location</Text>
          </TouchableOpacity>
        </View>
      ) : gauges.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="water-outline" size={48} color={Colors.creamDim} />
          <Text style={styles.emptyText}>No gauges found</Text>
          <Text style={styles.emptySubtext}>No USGS stream gauges within {radiusMiles} miles. Try increasing the radius.</Text>
          <TouchableOpacity
            style={styles.setLocationBtn}
            onPress={() => setShowLocationModal(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="options-outline" size={16} color={Colors.bgPrimary} />
            <Text style={styles.setLocationBtnText}>Change Location or Radius</Text>
          </TouchableOpacity>
        </View>
      ) : view === 'map' ? (
        <WebView
          source={{ html: buildMapHtml(gauges, location) }}
          style={styles.map}
          onMessage={handleMapMessage}
          scrollEnabled={false}
          originWhitelist={['*']}
          javaScriptEnabled
          startInLoadingState
          renderLoading={() => (
            <View style={styles.mapLoading}>
              <ActivityIndicator size="large" color={Colors.gold} />
              <Text style={styles.mapLoadingText}>Loading map…</Text>
            </View>
          )}
          renderError={() => (
            <View style={styles.mapLoading}>
              <Ionicons name="map-outline" size={40} color={Colors.creamDim} />
              <Text style={styles.mapLoadingText}>Map unavailable — switch to List view</Text>
            </View>
          )}
        />
      ) : (
        <ScrollView
          style={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.gold} />}
        >
          {/* Flow legend */}
          <View style={styles.legend}>
            {(['normal', 'low', 'high'] as const).map((cat) => (
              <View key={cat} style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: flowCategoryColor(cat) }]} />
                <Text style={styles.legendText}>{cat.charAt(0).toUpperCase() + cat.slice(1)}</Text>
              </View>
            ))}
          </View>

          <View style={styles.gaugeList}>
            {gauges.map((gauge) => {
              const color = flowCategoryColor(gauge.flowCategory);
              const regulation = getRegulation(gauge.siteName);
              return (
                <TouchableOpacity
                  key={gauge.siteId}
                  style={styles.gaugeCard}
                  onPress={() => setSelected(gauge)}
                  activeOpacity={0.85}
                >
                  <View style={styles.cardTopRow}>
                    <Text style={styles.gaugeName} numberOfLines={2}>{gauge.siteName}</Text>
                    <Text style={styles.gaugeDistance}>{gauge.distanceMiles.toFixed(1)} mi</Text>
                  </View>

                  <View style={styles.badgeRow}>
                    <View style={[styles.statusBadge, { backgroundColor: color + '1a', borderColor: color }]}>
                      <View style={[styles.statusDot, { backgroundColor: color }]} />
                      <Text style={[styles.statusText, { color }]}>{flowCategoryLabel(gauge.flowCategory)}</Text>
                    </View>
                    {regulation && (
                      <TouchableOpacity
                        style={[styles.regBadge, { backgroundColor: REGULATION_BADGE[regulation.type].bg, borderColor: REGULATION_BADGE[regulation.type].color }]}
                        onPress={(e) => {
                          e.stopPropagation();
                          Alert.alert(
                            regulation.label,
                            regulation.note,
                            [
                              { text: 'View Regulations', onPress: () => Linking.openURL(regulation.agencyUrl) },
                              { text: 'Close', style: 'cancel' },
                            ]
                          );
                        }}
                        activeOpacity={0.75}
                      >
                        <Ionicons name="information-circle-outline" size={11} color={REGULATION_BADGE[regulation.type].color} />
                        <Text style={[styles.regBadgeText, { color: REGULATION_BADGE[regulation.type].color }]}>{regulation.label}</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <View style={styles.statsRow}>
                    <View style={styles.stat}>
                      <Text style={styles.statValue}>{gauge.flowCfs !== null ? Math.round(gauge.flowCfs) : '—'}</Text>
                      <Text style={styles.statLabel}>CFS</Text>
                    </View>
                    <View style={[styles.stat, styles.statBordered]}>
                      <Text style={styles.statValue}>{gauge.waterTempF !== null ? `${gauge.waterTempF}°F` : '—'}</Text>
                      <Text style={styles.statLabel}>TEMP</Text>
                    </View>
                    <View style={styles.stat}>
                      <Text style={styles.statValue}>{gauge.gaugeHeight !== null ? `${gauge.gaugeHeight.toFixed(1)} ft` : '—'}</Text>
                      <Text style={styles.statLabel}>GAUGE</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      )}

      {/* Detail Modal */}
      <Modal
        visible={!!selected}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelected(null)}
      >
        {selected && (() => {
          const modalReg = getRegulation(selected.siteName);
          return (
          <View style={styles.modal}>
            <View style={styles.modalHandle} />
            <ScrollView>
              <Text style={styles.modalTitle}>{selected.siteName}</Text>
              <Text style={styles.modalSub}>{selected.distanceMiles.toFixed(1)} miles away · USGS #{selected.siteId}</Text>

              <View style={styles.badgeRow}>
                <View style={[styles.statusBadge, { backgroundColor: flowCategoryColor(selected.flowCategory) + '1a', borderColor: flowCategoryColor(selected.flowCategory) }]}>
                  <View style={[styles.statusDot, { backgroundColor: flowCategoryColor(selected.flowCategory) }]} />
                  <Text style={[styles.statusText, { color: flowCategoryColor(selected.flowCategory) }]}>
                    {flowCategoryLabel(selected.flowCategory)}
                  </Text>
                </View>
                {modalReg && (
                  <TouchableOpacity
                    style={[styles.regBadge, { backgroundColor: REGULATION_BADGE[modalReg.type].bg, borderColor: REGULATION_BADGE[modalReg.type].color }]}
                    onPress={() => Alert.alert(
                      modalReg.label,
                      modalReg.note,
                      [
                        { text: 'View Regulations', onPress: () => Linking.openURL(modalReg.agencyUrl) },
                        { text: 'Close', style: 'cancel' },
                      ]
                    )}
                    activeOpacity={0.75}
                  >
                    <Ionicons name="information-circle-outline" size={11} color={REGULATION_BADGE[modalReg.type].color} />
                    <Text style={[styles.regBadgeText, { color: REGULATION_BADGE[modalReg.type].color }]}>{modalReg.label}</Text>
                  </TouchableOpacity>
                )}
              </View>
              {modalReg && (
                <View style={[styles.alertBox, { borderColor: REGULATION_BADGE[modalReg.type].color + '40', backgroundColor: REGULATION_BADGE[modalReg.type].bg, marginBottom: 12 }]}>
                  <Ionicons name="shield-checkmark-outline" size={16} color={REGULATION_BADGE[modalReg.type].color} />
                  <Text style={[styles.alertText, { color: REGULATION_BADGE[modalReg.type].color }]}>{modalReg.note}</Text>
                </View>
              )}

              <View style={styles.modalStatsGrid}>
                <View style={styles.modalStatBox}>
                  <Ionicons name="water-outline" size={20} color={Colors.cardTextDim} style={{ marginBottom: 4, opacity: 0.5 }} />
                  <Text style={styles.modalStatValue}>{selected.flowCfs !== null ? Math.round(selected.flowCfs) : '—'}</Text>
                  <Text style={styles.modalStatLabel}>CFS</Text>
                </View>
                <View style={[styles.modalStatBox, styles.modalStatBordered]}>
                  <Ionicons name="thermometer-outline" size={20} color={Colors.cardTextDim} style={{ marginBottom: 4, opacity: 0.5 }} />
                  <Text style={styles.modalStatValue}>{selected.waterTempF !== null ? `${selected.waterTempF}°F` : '—'}</Text>
                  <Text style={styles.modalStatLabel}>TEMP</Text>
                </View>
                <View style={styles.modalStatBox}>
                  <Ionicons name="resize-outline" size={20} color={Colors.cardTextDim} style={{ marginBottom: 4, opacity: 0.5 }} />
                  <Text style={styles.modalStatValue}>{selected.gaugeHeight !== null ? `${selected.gaugeHeight.toFixed(2)} ft` : '—'}</Text>
                  <Text style={styles.modalStatLabel}>GAUGE</Text>
                </View>
              </View>

              {selected.waterTempF !== null && (
                <View style={styles.alertBox}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.gold} />
                  <Text style={styles.alertText}>{tempAdvice(selected.waterTempF)}</Text>
                </View>
              )}

              {selected.timestamp ? (
                <Text style={styles.timestamp}>Updated {formatTimestamp(selected.timestamp)}</Text>
              ) : null}

              <TouchableOpacity
                style={styles.usgsBtn}
                onPress={() => Linking.openURL(`https://waterdata.usgs.gov/monitoring-location/${selected.siteId}/`)}
              >
                <Ionicons name="open-outline" size={16} color={Colors.bgPrimary} />
                <Text style={styles.usgsBtnText}>View USGS Hydrograph</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.directionsBtn} onPress={() => openMaps(selected)}>
                <Ionicons name="navigate" size={16} color={Colors.bgPrimary} />
                <Text style={styles.directionsBtnText}>Get Directions</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.closeBtn} onPress={() => setSelected(null)}>
                <Text style={styles.closeBtnText}>Close</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
          );
        })()}
      </Modal>

      <LocationPickerModal
        visible={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        onLockedRadius={() => setShowPaywall(true)}
      />
      <PaywallModal visible={showPaywall} onClose={() => setShowPaywall(false)} reason="radius" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bgPrimary },

  screenTitle: {
    textAlign: 'center',
    fontSize: 22,
    fontFamily: 'Fraunces_900Black',
    color: Colors.cream,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 16,
    paddingHorizontal: 20,
  },

  toggleWrapper: { alignItems: 'center', marginBottom: 16, paddingHorizontal: 20 },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: Colors.cream + '0d',
    borderRadius: 10,
    padding: 4,
    borderWidth: 2,
    borderColor: Colors.cream + '1a',
    gap: 2,
  },
  toggleBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 8, paddingHorizontal: 20, borderRadius: 7 },
  toggleActive: { backgroundColor: Colors.cardBg, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 4, elevation: 3 },
  toggleText: { fontSize: 11, fontFamily: 'DM_Sans_900Black', color: Colors.cream + '80', letterSpacing: 1.5, textTransform: 'uppercase' },
  toggleTextActive: { color: Colors.cardText },

  map: { flex: 1, backgroundColor: Colors.bgPrimary },
  mapLoading: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.bgPrimary, gap: 12 },
  mapLoadingText: { fontSize: 14, color: Colors.creamDim, fontFamily: 'DM_Sans_900Black' },

  loadingState: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16 },
  loadingText: { fontSize: 13, color: Colors.creamDim, fontFamily: 'DM_Sans_900Black', letterSpacing: 0.5 },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, gap: 10 },
  emptyText: { fontSize: 16, color: Colors.creamMuted, fontFamily: 'Fraunces_900Black' },
  emptySubtext: { fontSize: 13, color: Colors.creamDim, fontFamily: 'DM_Sans_400Regular', textAlign: 'center', lineHeight: 20 },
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

  listContainer: { flex: 1 },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: Colors.cardBg,
    borderTopWidth: 4,
    borderBottomWidth: 4,
    borderColor: Colors.cardBorder,
    marginBottom: 16,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: Colors.cardBorder },
  legendText: { fontSize: 10, color: Colors.cardText, fontFamily: 'DM_Sans_900Black', textTransform: 'uppercase', letterSpacing: 1 },

  gaugeList: { paddingHorizontal: 20, gap: 16, paddingBottom: 24 },
  gaugeCard: { backgroundColor: Colors.cardBg, borderRadius: 12, padding: 20, ...vintageBorder },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  gaugeName: { fontSize: 20, fontFamily: 'Fraunces_900Black', color: Colors.cardText, letterSpacing: -0.3, lineHeight: 24, flex: 1, paddingRight: 8 },
  gaugeDistance: { fontSize: 10, fontFamily: 'DM_Sans_900Black', color: Colors.cardTextDim, opacity: 0.5, textTransform: 'uppercase', letterSpacing: 1, marginTop: 4 },

  badgeRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 100, borderWidth: 2 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 10, fontFamily: 'DM_Sans_900Black', letterSpacing: 1.5, textTransform: 'uppercase' },
  regBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 100, borderWidth: 2 },
  regBadgeText: { fontSize: 10, fontFamily: 'DM_Sans_900Black', letterSpacing: 1.5, textTransform: 'uppercase' },

  statsRow: { flexDirection: 'row' },
  stat: { flex: 1, alignItems: 'center' },
  statBordered: { borderLeftWidth: 2, borderRightWidth: 2, borderColor: Colors.cardBorder },
  statValue: { fontSize: 20, fontFamily: 'Fraunces_900Black', color: Colors.cardText, letterSpacing: -0.5, marginBottom: 2 },
  statLabel: { fontSize: 9, fontFamily: 'DM_Sans_900Black', color: Colors.cardTextDim, textTransform: 'uppercase', letterSpacing: 1, opacity: 0.5 },

  // Modal
  modal: { flex: 1, backgroundColor: Colors.bgPrimary, padding: 20 },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.gold, alignSelf: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 24, fontFamily: 'Fraunces_900Black', color: Colors.cream, marginBottom: 4, lineHeight: 28 },
  modalSub: { fontSize: 12, color: Colors.gold, marginBottom: 16, fontFamily: 'DM_Sans_900Black', letterSpacing: 0.5 },

  modalStatsGrid: { flexDirection: 'row', marginBottom: 16 },
  modalStatBox: { flex: 1, alignItems: 'center' },
  modalStatBordered: { borderLeftWidth: 2, borderRightWidth: 2, borderColor: Colors.cardBorder },
  modalStatValue: { fontSize: 24, fontFamily: 'Fraunces_900Black', color: Colors.cardText, letterSpacing: -0.5, marginBottom: 2 },
  modalStatLabel: { fontSize: 9, fontFamily: 'DM_Sans_900Black', color: Colors.cardTextDim, textTransform: 'uppercase', letterSpacing: 1, opacity: 0.5 },

  alertBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: Colors.gold + '0d', padding: 12, borderRadius: 8, borderWidth: 2, borderColor: Colors.gold + '1a', marginBottom: 12 },
  alertText: { flex: 1, fontSize: 11, fontFamily: 'DM_Sans_900Black', color: Colors.cardTextMuted, textTransform: 'uppercase', letterSpacing: 0.5, lineHeight: 16 },
  timestamp: { fontSize: 9, fontFamily: 'DM_Sans_900Black', color: Colors.cardTextDim, textAlign: 'right', textTransform: 'uppercase', letterSpacing: 1.5, opacity: 0.4, marginBottom: 16 },

  usgsBtn: { backgroundColor: Colors.bgSecondary, borderRadius: 10, padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 10, borderWidth: 2, borderColor: Colors.cream + '1a' },
  usgsBtnText: { fontSize: 13, fontFamily: 'DM_Sans_900Black', color: Colors.cream, textTransform: 'uppercase', letterSpacing: 1 },
  directionsBtn: { backgroundColor: Colors.gold, borderRadius: 10, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 10 },
  directionsBtnText: { fontSize: 15, fontFamily: 'DM_Sans_900Black', color: Colors.bgPrimary, textTransform: 'uppercase', letterSpacing: 1 },
  closeBtn: { backgroundColor: Colors.bgSecondary, borderRadius: 10, padding: 14, alignItems: 'center', marginBottom: 30, borderWidth: 2, borderColor: Colors.cream + '1a' },
  closeBtnText: { fontSize: 14, color: Colors.creamMuted, fontFamily: 'DM_Sans_700Bold' },
});
