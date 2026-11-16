import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import * as ExpoLocation from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LOCATION_KEY = '@fishwiz_location';

export interface UserLocation {
  lat: number;
  lng: number;
  city?: string;
  manual?: boolean;
}

interface LocationStore {
  location: UserLocation | null;
  isManual: boolean;
  radiusMiles: number;
  locationLoading: boolean;
  setManualLocation: (loc: UserLocation) => void;
  setRadiusMiles: (r: number) => void;
  /**
   * Requests location permission (user-initiated only) and fetches GPS coords.
   * Resolves with the location, or null if permission was denied or unavailable.
   */
  refreshGPS: () => Promise<UserLocation | null>;
}

const LocationContext = createContext<LocationStore>({
  location: null,
  isManual: false,
  radiusMiles: 50,
  locationLoading: true,
  setManualLocation: () => {},
  setRadiusMiles: () => {},
  refreshGPS: async () => null,
});

export function useLocationStore(): LocationStore {
  return useContext(LocationContext);
}

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [isManual, setIsManual] = useState(false);
  const [radiusMiles, setRadiusMilesState] = useState(50);
  const [locationLoading, setLocationLoading] = useState(true);

  // Get GPS coords immediately, then reverse geocode in background.
  // Only requests permission when `requestPermission` is true (i.e. the user
  // explicitly tapped a location button) — never silently at launch, per
  // App Review guideline 5.1.1.
  const getGPSLocation = useCallback(async (
    onUpdate: (loc: UserLocation) => void,
    requestPermission: boolean
  ): Promise<UserLocation | null> => {
    try {
      const { status } = requestPermission
        ? await ExpoLocation.requestForegroundPermissionsAsync()
        : await ExpoLocation.getForegroundPermissionsAsync();
      if (status !== 'granted') return null;

      const pos = await ExpoLocation.getCurrentPositionAsync({
        accuracy: ExpoLocation.Accuracy.Balanced,
      });

      const coords: UserLocation = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      };

      // Return coords immediately — don't wait for reverse geocode
      onUpdate(coords);

      // Reverse geocode in background, then update with city name
      ExpoLocation.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      }).then(([place]) => {
        if (!place) return;
        const city = [place.city, place.region].filter(Boolean).join(', ') || undefined;
        if (city) {
          const withCity: UserLocation = { ...coords, city };
          onUpdate(withCity);
          AsyncStorage.setItem(LOCATION_KEY, JSON.stringify(withCity));
        }
      }).catch(() => {});

      return coords;
    } catch {
      return null;
    }
  }, []);

  // On mount: load cached location instantly, then refresh GPS in background
  useEffect(() => {
    (async () => {
      // 1. Show cached location immediately
      try {
        const saved = await AsyncStorage.getItem(LOCATION_KEY);
        if (saved) {
          const parsed: UserLocation = JSON.parse(saved);
          setLocation(parsed);
          setIsManual(!!parsed.manual);
          setLocationLoading(false);

          // If it was a manual entry, don't override with GPS
          if (parsed.manual) return;
        }
      } catch {
        // AsyncStorage unavailable — fall through to GPS
      }

      // 2. Refresh GPS silently in background — only if permission is already
      // granted. Never triggers the system permission prompt.
      const gpsLoc = await getGPSLocation((loc) => {
        setLocation(loc);
        setIsManual(false);
        AsyncStorage.setItem(LOCATION_KEY, JSON.stringify(loc)).catch(() => {});
      }, false);

      if (!gpsLoc) {
        // GPS failed and no cache → show empty state
        setLocationLoading(false);
      } else {
        setLocationLoading(false);
      }
    })();
  }, []);

  const setManualLocation = useCallback((loc: UserLocation) => {
    const withManual: UserLocation = { ...loc, manual: true };
    setLocation(withManual);
    setIsManual(true);
    AsyncStorage.setItem(LOCATION_KEY, JSON.stringify(withManual)).catch(() => {});
  }, []);

  const setRadiusMiles = useCallback((r: number) => {
    setRadiusMilesState(r);
  }, []);

  const refreshGPS = useCallback(async (): Promise<UserLocation | null> => {
    setLocationLoading(true);
    const gpsLoc = await getGPSLocation((loc) => {
      setLocation(loc);
      setIsManual(false);
      AsyncStorage.setItem(LOCATION_KEY, JSON.stringify(loc)).catch(() => {});
    }, true);
    setLocationLoading(false);
    return gpsLoc;
  }, [getGPSLocation]);

  return React.createElement(
    LocationContext.Provider,
    { value: { location, isManual, radiusMiles, locationLoading, setManualLocation, setRadiusMiles, refreshGPS } },
    children
  );
}
