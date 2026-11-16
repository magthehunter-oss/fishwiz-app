import { Colors } from '../constants/Colors';

const USGS_BASE = 'https://waterservices.usgs.gov/nwis';

export interface StreamConditions {
  siteId: string;
  siteName: string;
  flowCfs: number | null;
  waterTempF: number | null;
  waterTempC: number | null;
  gaugeHeight: number | null;
  timestamp: string;
  flowCategory: 'very_low' | 'low' | 'normal' | 'high' | 'flood' | 'unknown';
}

export interface USGSSite {
  siteCode: string;
  siteName: string;
}

// Fetch current conditions for a USGS gauge site
export async function fetchStreamConditions(siteId: string): Promise<StreamConditions | null> {
  try {
    const url = `${USGS_BASE}/iv/?sites=${siteId}&parameterCd=00060,00065,00010&format=json&siteStatus=active`;
    const response = await fetch(url);
    if (!response.ok) return null;

    const data = await response.json();
    const timeSeries = data?.value?.timeSeries;
    if (!timeSeries || timeSeries.length === 0) return null;

    let flowCfs: number | null = null;
    let gaugeHeight: number | null = null;
    let waterTempC: number | null = null;
    let siteName = '';
    let timestamp = '';

    for (const series of timeSeries) {
      const paramCode = series.variable?.variableCode?.[0]?.value;
      const values = series.values?.[0]?.value;
      const latestValue = values?.find((v: { value: string; dateTime: string }) => v.value !== '-999999');

      siteName = siteName || series.sourceInfo?.siteName || '';
      if (latestValue) {
        timestamp = timestamp || latestValue.dateTime;
        const val = parseFloat(latestValue.value);
        if (!isNaN(val)) {
          if (paramCode === '00060') flowCfs = val;        // discharge
          if (paramCode === '00065') gaugeHeight = val;    // gauge height
          if (paramCode === '00010') waterTempC = val;     // water temp C
        }
      }
    }

    const waterTempF = waterTempC !== null ? Math.round((waterTempC * 9) / 5 + 32) : null;

    return {
      siteId,
      siteName,
      flowCfs,
      waterTempF,
      waterTempC,
      gaugeHeight,
      timestamp,
      flowCategory: categorizeFlow(flowCfs),
    };
  } catch {
    return null;
  }
}

function categorizeFlow(cfs: number | null): StreamConditions['flowCategory'] {
  if (cfs === null) return 'unknown';
  if (cfs < 20) return 'very_low';
  if (cfs < 80) return 'low';
  if (cfs < 400) return 'normal';
  if (cfs < 1500) return 'high';
  return 'flood';
}

export function flowCategoryLabel(category: StreamConditions['flowCategory']): string {
  const labels: Record<StreamConditions['flowCategory'], string> = {
    very_low: 'Very Low — Gin clear, fish tight to structure',
    low: 'Low — Great visibility, small flies',
    normal: 'Normal — Prime conditions',
    high: 'High & Off-Color — Streamers and San Juan worms',
    flood: 'Flood — Dangerous, stay off the water',
    unknown: 'Data unavailable',
  };
  return labels[category];
}

export function flowCategoryColor(category: StreamConditions['flowCategory']): string {
  const colors: Record<StreamConditions['flowCategory'], string> = {
    very_low: Colors.gold,
    low: Colors.statusGood,
    normal: Colors.statusGood,
    high: Colors.statusWarn,
    flood: Colors.statusDanger,
    unknown: Colors.statusUnknown,
  };
  return colors[category];
}

// Fetch conditions for multiple sites at once
export async function fetchMultipleSiteConditions(siteIds: string[]): Promise<StreamConditions[]> {
  const results = await Promise.allSettled(siteIds.map((id) => fetchStreamConditions(id)));
  return results
    .filter((r): r is PromiseFulfilledResult<StreamConditions | null> => r.status === 'fulfilled')
    .map((r) => r.value)
    .filter((c): c is StreamConditions => c !== null);
}

// ── In-memory gauge cache ─────────────────────────────────────────────────────
const gaugeCache = new Map<string, { data: NearbyGauge[]; ts: number }>();
const GAUGE_CACHE_TTL = 10 * 60 * 1000; // 10 minutes (USGS updates every 15 min)

// Nearby gauge from USGS bounding-box API — works for any US location
export interface NearbyGauge {
  siteId: string;
  siteName: string;
  lat: number;
  lng: number;
  distanceMiles: number;
  flowCfs: number | null;
  waterTempF: number | null;
  gaugeHeight: number | null;
  flowCategory: StreamConditions['flowCategory'];
  timestamp: string;
}

function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 3958.8;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLng = (lng2 - lng1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function findNearbyGauges(lat: number, lng: number, radiusMiles = 50, force = false): Promise<NearbyGauge[]> {
  const cacheKey = `${lat.toFixed(2)}_${lng.toFixed(2)}_${radiusMiles}`;
  const cached = gaugeCache.get(cacheKey);
  if (!force && cached && Date.now() - cached.ts < GAUGE_CACHE_TTL) {
    return cached.data;
  }

  try {
    const latDeg = radiusMiles / 69;
    const lngDeg = radiusMiles / (69 * Math.cos(lat * (Math.PI / 180)));
    const minLat = (lat - latDeg).toFixed(4);
    const maxLat = (lat + latDeg).toFixed(4);
    const minLng = (lng - lngDeg).toFixed(4);
    const maxLng = (lng + lngDeg).toFixed(4);

    const url =
      `${USGS_BASE}/iv/?bBox=${minLng},${minLat},${maxLng},${maxLat}` +
      `&parameterCd=00060,00065,00010&siteType=ST&siteStatus=active&format=json`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!response.ok) return cached?.data ?? [];

    const data = await response.json();
    const timeSeries = data?.value?.timeSeries;
    if (!timeSeries || timeSeries.length === 0) return [];

    const siteMap = new Map<string, {
      siteName: string;
      lat: number;
      lng: number;
      flowCfs: number | null;
      waterTempF: number | null;
      gaugeHeight: number | null;
      timestamp: string;
    }>();

    for (const series of timeSeries) {
      const siteCode = series.sourceInfo?.siteCode?.[0]?.value;
      if (!siteCode) continue;

      const siteLat = parseFloat(series.sourceInfo?.geoLocation?.geogLocation?.latitude);
      const siteLng = parseFloat(series.sourceInfo?.geoLocation?.geogLocation?.longitude);
      if (isNaN(siteLat) || isNaN(siteLng)) continue;

      const siteName = series.sourceInfo?.siteName || siteCode;

      if (!siteMap.has(siteCode)) {
        siteMap.set(siteCode, { siteName, lat: siteLat, lng: siteLng, flowCfs: null, waterTempF: null, gaugeHeight: null, timestamp: '' });
      }

      const site = siteMap.get(siteCode)!;
      const paramCode = series.variable?.variableCode?.[0]?.value;
      const values = series.values?.[0]?.value;
      const latestValue = values?.find((v: { value: string; dateTime: string }) => v.value !== '-999999');

      if (latestValue) {
        if (!site.timestamp) site.timestamp = latestValue.dateTime;
        const val = parseFloat(latestValue.value);
        if (!isNaN(val)) {
          if (paramCode === '00060') site.flowCfs = val;
          if (paramCode === '00065') site.gaugeHeight = val;
          if (paramCode === '00010') site.waterTempF = Math.round((val * 9) / 5 + 32);
        }
      }
    }

    const results: NearbyGauge[] = [];
    for (const [siteId, site] of siteMap.entries()) {
      const distanceMiles = haversineDistance(lat, lng, site.lat, site.lng);
      results.push({
        siteId,
        siteName: site.siteName,
        lat: site.lat,
        lng: site.lng,
        distanceMiles,
        flowCfs: site.flowCfs,
        waterTempF: site.waterTempF,
        gaugeHeight: site.gaugeHeight,
        flowCategory: categorizeFlow(site.flowCfs),
        timestamp: site.timestamp,
      });
    }

    results.sort((a, b) => a.distanceMiles - b.distanceMiles);
    gaugeCache.set(cacheKey, { data: results, ts: Date.now() });
    return results;
  } catch {
    return cached?.data ?? [];
  }
}
