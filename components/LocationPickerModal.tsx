import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ExpoLocation from 'expo-location';
import { Colors } from '../constants/Colors';
import { useLocationStore, UserLocation } from '../lib/locationStore';
import { usePurchaseStore } from '../lib/purchaseStore';

type NominatimResult = {
  lat: string;
  lon: string;
  display_name: string;
  address: {
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    country?: string;
    country_code?: string;
  };
};

const RADIUS_OPTIONS = [25, 50, 100, 200];
const FREE_MAX_RADIUS = 25;

function formatNominatimResult(result: NominatimResult): string {
  const a = result.address;
  const place = a.city || a.town || a.village || a.county || '';
  const region = a.state || '';
  const country = (a.country_code ?? '').toUpperCase();
  if (place && region && country === 'US') return `${place}, ${region}`;
  if (place && country) return `${place}, ${country === 'US' ? region : a.country || country}`;
  return result.display_name.split(',').slice(0, 2).join(',').trim();
}

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Show the search-radius selector (default true). */
  showRadius?: boolean;
  /** Hide the "Use My Live Location" GPS button — manual entry only. */
  hideGPS?: boolean;
  /** Called when the user taps a radius option locked behind the paywall. */
  onLockedRadius?: () => void;
  /** Called after a location has been set (manually or via GPS). */
  onLocationSet?: (loc: UserLocation) => void;
}

export function LocationPickerModal({
  visible,
  onClose,
  showRadius = true,
  hideGPS = false,
  onLockedRadius,
  onLocationSet,
}: Props) {
  const { radiusMiles, setManualLocation, setRadiusMiles, refreshGPS } = useLocationStore();
  const { isSubscribed } = usePurchaseStore();

  const [locationSearch, setLocationSearch] = useState('');
  const [nominatimResults, setNominatimResults] = useState<NominatimResult[]>([]);
  const [nominatimLoading, setNominatimLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [geocodeError, setGeocodeError] = useState('');
  const nominatimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Nominatim debounced search
  useEffect(() => {
    if (nominatimTimerRef.current) clearTimeout(nominatimTimerRef.current);
    if (!locationSearch.trim() || locationSearch.trim().length < 3) {
      setNominatimResults([]);
      return;
    }
    nominatimTimerRef.current = setTimeout(async () => {
      setNominatimLoading(true);
      try {
        const q = encodeURIComponent(locationSearch.trim());
        const url = `https://nominatim.openstreetmap.org/search?q=${q}&format=json&limit=6&addressdetails=1`;
        const res = await fetch(url, { headers: { 'User-Agent': 'FishWiz/1.0' } });
        const data: NominatimResult[] = await res.json();
        setNominatimResults(data);
      } catch {
        setNominatimResults([]);
      }
      setNominatimLoading(false);
    }, 400);
    return () => { if (nominatimTimerRef.current) clearTimeout(nominatimTimerRef.current); };
  }, [locationSearch]);

  function handleClose() {
    setLocationSearch('');
    setNominatimResults([]);
    setGeocodeError('');
    onClose();
  }

  function handleSelectNominatim(result: NominatimResult) {
    const lat = parseFloat(result.lat);
    const lng = parseFloat(result.lon);
    if (isNaN(lat) || isNaN(lng)) {
      setGeocodeError('Invalid location data. Please try a different search.');
      return;
    }
    const city = formatNominatimResult(result);
    const loc: UserLocation = { lat, lng, city };
    setManualLocation(loc);
    handleClose();
    onLocationSet?.(loc);
  }

  async function handleUseGPS() {
    // If permission was already denied on a previous occasion, requesting again
    // is a no-op on iOS. The user is actively trying to use a feature that
    // can't work without access — per App Review 5.1.1, informing them and
    // offering a Settings link is allowed in exactly this context.
    const perm = await ExpoLocation.getForegroundPermissionsAsync();
    if (perm.status === 'denied' && !perm.canAskAgain) {
      Alert.alert(
        'Location Is Off',
        "FishWiz doesn't have location access, so it can't find your position. You can type any city or address below instead — or allow location access for FishWiz in Settings.",
        [
          { text: 'Type a Location', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ]
      );
      return;
    }

    setGpsLoading(true);
    const loc = await refreshGPS();
    setGpsLoading(false);
    if (loc) {
      handleClose();
      onLocationSet?.(loc);
    }
    // If the user just denied the system prompt, respect the decision
    // silently — no alert, no Settings redirect. Manual entry stays available
    // right here in the modal.
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.modalContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.modalHandle} />
          <Text style={styles.modalTitle}>Set Location</Text>
          <Text style={styles.modalSubtitle}>
            Type any city or address — or use GPS if you prefer. Location access is never required.
          </Text>

          {/* Search input */}
          <View style={styles.searchRow}>
            <TextInput
              style={styles.searchInput}
              placeholder="City, state or address…"
              placeholderTextColor={Colors.cardTextDim}
              value={locationSearch}
              onChangeText={(t) => { setLocationSearch(t); setGeocodeError(''); }}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
            />
            {nominatimLoading && (
              <View style={styles.searchSpinner}>
                <ActivityIndicator size="small" color={Colors.gold} />
              </View>
            )}
          </View>

          {geocodeError ? (
            <Text style={styles.geocodeError}>{geocodeError}</Text>
          ) : null}

          {/* Autocomplete results */}
          {nominatimResults.length > 0 && (
            <View style={styles.suggestionsCard}>
              {nominatimResults.map((result, idx) => {
                const primary = formatNominatimResult(result);
                const secondary = result.display_name.split(',').slice(1, 3).join(',').trim();
                return (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.suggestionRow, idx < nominatimResults.length - 1 && styles.suggestionBorder]}
                    onPress={() => handleSelectNominatim(result)}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="location-outline" size={14} color={Colors.gold} style={{ marginTop: 1 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.suggestionPrimary} numberOfLines={1}>{primary}</Text>
                      {secondary ? (
                        <Text style={styles.suggestionSecondary} numberOfLines={1}>{secondary}</Text>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {!hideGPS && (
            <>
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>OR</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* GPS button */}
              <TouchableOpacity
                style={[styles.gpsBtn, gpsLoading && { opacity: 0.6 }]}
                onPress={handleUseGPS}
                disabled={gpsLoading}
                activeOpacity={0.85}
              >
                {gpsLoading ? (
                  <ActivityIndicator size="small" color={Colors.bgPrimary} />
                ) : (
                  <>
                    <Ionicons name="locate" size={18} color={Colors.bgPrimary} />
                    <Text style={styles.gpsBtnText}>Use My Live Location</Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          )}

          {/* Radius selector */}
          {showRadius && (
            <>
              <Text style={styles.radiusLabel}>Search Radius</Text>
              <View style={styles.radiusRow}>
                {RADIUS_OPTIONS.map((r) => {
                  const locked = !isSubscribed && r > FREE_MAX_RADIUS;
                  return (
                    <TouchableOpacity
                      key={r}
                      style={[styles.radiusBtn, radiusMiles === r && styles.radiusBtnActive, locked && styles.radiusBtnLocked]}
                      onPress={() => locked ? onLockedRadius?.() : setRadiusMiles(r)}
                      activeOpacity={0.8}
                    >
                      {locked && <Ionicons name="lock-closed" size={10} color={Colors.creamDim} style={{ marginRight: 3 }} />}
                      <Text style={[styles.radiusBtnText, radiusMiles === r && styles.radiusBtnTextActive, locked && styles.radiusBtnTextLocked]}>
                        {r} mi
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          <TouchableOpacity style={styles.closeBtn} onPress={handleClose}>
            <Text style={styles.closeBtnText}>Done</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.bgPrimary,
    padding: 20,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.gold,
    alignSelf: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 28,
    fontFamily: 'Fraunces_900Black',
    color: Colors.cream,
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 13,
    color: Colors.creamMuted,
    fontFamily: 'DM_Sans_400Regular',
    marginBottom: 24,
    lineHeight: 19,
  },
  gpsBtn: {
    backgroundColor: Colors.gold,
    borderRadius: 10,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 8,
  },
  gpsBtnText: {
    fontSize: 14,
    fontFamily: 'DM_Sans_900Black',
    color: Colors.bgPrimary,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    marginBottom: 20,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: Colors.cream + '1a' },
  dividerText: {
    fontSize: 9,
    color: Colors.creamDim,
    fontFamily: 'DM_Sans_900Black',
    letterSpacing: 1.5,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: Colors.bgSecondary,
    borderRadius: 10,
    padding: 14,
    fontSize: 15,
    color: Colors.cream,
    fontFamily: 'DM_Sans_400Regular',
    borderWidth: 2,
    borderColor: Colors.cream + '1a',
  },
  searchSpinner: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  geocodeError: {
    fontSize: 12,
    color: Colors.accent,
    fontFamily: 'DM_Sans_400Regular',
    marginBottom: 16,
  },
  suggestionsCard: {
    backgroundColor: Colors.cardBg,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.cardBorder,
    marginBottom: 8,
    overflow: 'hidden',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  suggestionBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  suggestionPrimary: {
    fontSize: 14,
    color: Colors.cardText,
    fontFamily: 'DM_Sans_700Bold',
    marginBottom: 1,
  },
  suggestionSecondary: {
    fontSize: 11,
    color: Colors.cardTextMuted,
    fontFamily: 'DM_Sans_400Regular',
  },
  radiusLabel: {
    fontSize: 11,
    fontFamily: 'DM_Sans_900Black',
    color: Colors.gold,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginTop: 20,
    marginBottom: 10,
  },
  radiusRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 24,
  },
  radiusBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    borderWidth: 2,
    borderColor: Colors.cream + '1a',
    backgroundColor: Colors.bgSecondary,
  },
  radiusBtnActive: {
    borderColor: Colors.gold,
    backgroundColor: Colors.gold + '1a',
  },
  radiusBtnText: {
    fontSize: 12,
    fontFamily: 'DM_Sans_900Black',
    color: Colors.creamMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  radiusBtnTextActive: { color: Colors.gold },
  radiusBtnLocked: { opacity: 0.45 },
  radiusBtnTextLocked: { color: Colors.creamDim },
  closeBtn: {
    backgroundColor: Colors.bgSecondary,
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.cream + '1a',
    marginTop: 8,
    marginBottom: 16,
  },
  closeBtnText: {
    fontSize: 14,
    color: Colors.creamMuted,
    fontFamily: 'DM_Sans_700Bold',
  },
});
