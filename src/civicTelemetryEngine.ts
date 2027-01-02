import type { ReviewAnalysisMode } from './types';

export type CivicStampStyle = 'dashcam-bar' | 'evidence-corner' | 'minimal-strip';
export type CivicStampPosition = 'bottom' | 'top';
export type CivicGpsQuality =
  | 'EXCELLENT'
  | 'GOOD'
  | 'FAIR'
  | 'WEAK'
  | 'IP_APPROX'
  | 'CACHED'
  | 'SEARCHING'
  | 'DENIED';
export type CivicHeadingSource = 'gps' | 'compass' | 'none';
export type CivicLocationSource =
  | 'nominatim'
  | 'overpass'
  | 'photon'
  | 'ip-auto'
  | 'cached'
  | 'manual'
  | 'coords'
  | 'none';

export interface CivicAddressCandidate {
  id: string;
  label: string;
  formattedAddress: string;
  shortLocation: string;
  houseNumber: string;
  road: string;
  ward: string;
  district: string;
  city: string;
  distanceMeters: number;
  source: 'nominatim' | 'overpass' | 'photon';
  kind: 'address' | 'road' | 'intersection';
}

export interface CivicAddressSearchResult {
  id: string;
  label: string;
  formattedAddress: string;
  shortLocation: string;
  lat: number;
  lng: number;
  houseNumber: string;
  road: string;
  ward: string;
  district: string;
  city: string;
  source: 'nominatim' | 'photon' | 'coords';
  matchType: 'exact' | 'street' | 'area';
  distanceMeters?: number;
}

export interface CivicReverseGeocodeResult {
  formattedAddress: string;
  shortLocation?: string;
  houseNumber?: string;
  street: string;
  ward: string;
  district: string;
  city: string;
  nearestCrossStreet?: string;
  roadDistanceMeters?: number | null;
  candidates?: CivicAddressCandidate[];
  source: 'nominatim' | 'overpass' | 'photon' | 'manual' | 'none';
  cached?: boolean;
}

export interface CivicTelemetrySnapshot {
  timestampMs: number;
  lat: number | null;
  lng: number | null;
  accuracyMeters: number | null;
  altitudeMeters: number | null;
  speedKmh: number | null;
  headingDeg: number | null;
  headingSource: CivicHeadingSource;
  gpsQuality: CivicGpsQuality;
  address: string;
  shortLocation: string;
  nearestCrossStreet: string;
  roadDistanceMeters: number | null;
  nearbyCandidates: CivicAddressCandidate[];
  manualLockedAddress: boolean;
  locationSource: CivicLocationSource;
  isResolvingAddress: boolean;
  errorMessage: string | null;
  lastFixAtMs?: number | null;
  speedSource?: 'gps' | 'derived' | 'none';
  isStaleFix?: boolean;
  sampleCount?: number;
}

export interface CivicCachedLocationRecord {
  lat: number;
  lng: number;
  accuracyMeters: number | null;
  address: string;
  shortLocation: string;
  savedAtMs: number;
}

export interface CivicOverlayConfig {
  enabled: boolean;
  style: CivicStampStyle;
  position: CivicStampPosition;
  showDms: boolean;
  showSpeedHeading: boolean;
  showEvidenceCode: boolean;
  customNote: string;
  lensLabel?: string;
  outputDimLabel?: string;
  isRecording?: boolean;
}

export interface CivicTakeMetadata {
  evidenceCode: string;
  capturedAtIso: string;
  timestampDisplay: string;
  address: string;
  lat: number | null;
  lng: number | null;
  accuracyMeters: number | null;
  speedKmh: number | null;
  headingLabel: string;
  gpsQualityLabel: string;
  customNote: string;
}

export interface VietnamTimestampInfo {
  dateVi: string;
  timeVi: string;
  tzLabel: string;
  compactLine: string;
  fileSlug: string;
  evidenceCode: string;
  isoGmt7: string;
}

export interface GpsAccuracyClassification {
  quality: CivicGpsQuality;
  labelVi: string;
  colorHex: string;
  bars: 0 | 1 | 2 | 3 | 4;
}

const VN_DATE_PARTS_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

const COMPASS_CARDINALS_VI = ['B', 'ĐB', 'Đ', 'ĐN', 'N', 'TN', 'T', 'TB'] as const;
const COMPASS_CARDINALS_EN = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

export const DEFAULT_CIVIC_OVERLAY_CONFIG: CivicOverlayConfig = {
  enabled: false,
  style: 'dashcam-bar',
  position: 'bottom',
  showDms: false,
  showSpeedHeading: true,
  showEvidenceCode: true,
  customNote: '',
};

export function createEmptyCivicTelemetrySnapshot(
  timestampMs: number = Date.now()
): CivicTelemetrySnapshot {
  return {
    timestampMs,
    lat: null,
    lng: null,
    accuracyMeters: null,
    altitudeMeters: null,
    speedKmh: null,
    headingDeg: null,
    headingSource: 'none',
    gpsQuality: 'SEARCHING',
    address: '',
    shortLocation: '',
    nearestCrossStreet: '',
    roadDistanceMeters: null,
    nearbyCandidates: [],
    manualLockedAddress: false,
    locationSource: 'none',
    isResolvingAddress: false,
    errorMessage: null,
    lastFixAtMs: null,
    speedSource: 'none',
    isStaleFix: false,
    sampleCount: 0,
  };
}

export function shouldAutoEnableCivicOverlay(reviewType: ReviewAnalysisMode): boolean {
  return reviewType === 'civic';
}

export function formatVietnamTimestamp(dateInput: Date | number = Date.now()): VietnamTimestampInfo {
  const date = typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const parts = VN_DATE_PARTS_FORMATTER.formatToParts(safeDate);
  const pick = (type: Intl.DateTimeFormatPartTypes, fallback = '00') =>
    parts.find((p) => p.type === type)?.value || fallback;

  const year = pick('year', '2026');
  const month = pick('month', '01');
  const day = pick('day', '01');
  const rawHour = pick('hour', '00');
  const hour = rawHour === '24' ? '00' : rawHour;
  const minute = pick('minute', '00');
  const second = pick('second', '00');

  const dateVi = `${day}/${month}/${year}`;
  const timeVi = `${hour}:${minute}:${second}`;
  const tzLabel = 'GMT+7';
  const fileSlug = `${year}${month}${day}-${hour}${minute}${second}`;

  return {
    dateVi,
    timeVi,
    tzLabel,
    compactLine: `${dateVi} · ${timeVi} ${tzLabel}`,
    fileSlug,
    evidenceCode: `GT-${fileSlug}`,
    isoGmt7: `${year}-${month}-${day}T${hour}:${minute}:${second}+07:00`,
  };
}

export function buildCivicEvidenceCode(dateInput: Date | number = Date.now()): string {
  return formatVietnamTimestamp(dateInput).evidenceCode;
}

export function isValidCoordinatePair(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    typeof lng === 'number' &&
    Number.isFinite(lng) &&
    lng >= -180 &&
    lng <= 180
  );
}

export function formatCoordinatesDecimal(
  lat: number | null,
  lng: number | null,
  decimals = 6
): string {
  if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return '--.------, ---.------';
  }
  const safeDecimals = Math.max(2, Math.min(7, Math.round(decimals)));
  return `${lat.toFixed(safeDecimals)}, ${lng.toFixed(safeDecimals)}`;
}

function toDmsComponent(value: number, posHemi: string, negHemi: string): string {
  const hemi = value >= 0 ? posHemi : negHemi;
  const abs = Math.abs(value);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const sec = ((minFloat - min) * 60).toFixed(1);
  return `${deg}°${String(min).padStart(2, '0')}'${sec.padStart(4, '0')}"${hemi}`;
}

export function formatCoordinatesDms(lat: number | null, lng: number | null): string {
  if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return "--°--'--.-" + '"N ---°--' + "'--.-" + '"E';
  }
  return `${toDmsComponent(lat, 'N', 'S')} ${toDmsComponent(lng, 'E', 'W')}`;
}

export function formatHeadingCardinal(headingDeg: number | null): {
  deg: number;
  cardinalVi: string;
  cardinalEn: string;
  label: string;
} | null {
  if (headingDeg === null || !Number.isFinite(headingDeg)) return null;
  const normalized = ((Math.round(headingDeg) % 360) + 360) % 360;
  const idx = Math.round(normalized / 45) % 8;
  const cardinalVi = COMPASS_CARDINALS_VI[idx];
  const cardinalEn = COMPASS_CARDINALS_EN[idx];
  return {
    deg: normalized,
    cardinalVi,
    cardinalEn,
    label: `${normalized}° ${cardinalVi}`,
  };
}

export function normalizeSpeedKmh(speedMetersPerSec: number | null | undefined): number | null {
  if (typeof speedMetersPerSec !== 'number' || !Number.isFinite(speedMetersPerSec)) return null;
  if (speedMetersPerSec < 0) return null;
  const kmh = speedMetersPerSec * 3.6;
  // Filter GPS drift under ~1.2 km/h to 0.0 when stationary
  return kmh < 1.2 ? 0 : Math.round(kmh * 10) / 10;
}

export function isPermissionsPolicyGeoError(message?: string | null): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes('permissions policy') ||
    lower.includes('feature policy') ||
    lower.includes('disabled in this document')
  );
}

export function classifyGpsAccuracy(
  accuracyMeters: number | null,
  options?: {
    permissionDenied?: boolean;
    hasFix?: boolean;
    isIpApprox?: boolean;
    isCached?: boolean;
  }
): GpsAccuracyClassification {
  if (options?.isIpApprox) {
    return {
      quality: 'IP_APPROX',
      labelVi: 'Định vị mạng (Tự động)',
      colorHex: '#38bdf8',
      bars: 2,
    };
  }
  if (options?.isCached) {
    return {
      quality: 'CACHED',
      labelVi: 'Vị trí gần nhất',
      colorHex: '#fbbf24',
      bars: 2,
    };
  }
  if (options?.permissionDenied) {
    return {
      quality: 'DENIED',
      labelVi: 'Chưa cấp GPS',
      colorHex: '#f43f5e',
      bars: 0,
    };
  }
  const hasFix = options?.hasFix ?? (accuracyMeters !== null && Number.isFinite(accuracyMeters));
  if (!hasFix || accuracyMeters === null || !Number.isFinite(accuracyMeters) || accuracyMeters < 0) {
    return {
      quality: 'SEARCHING',
      labelVi: 'Đang định vị...',
      colorHex: '#f59e0b',
      bars: 1,
    };
  }
  const rounded = Math.max(1, Math.round(accuracyMeters));
  if (rounded <= 10) {
    return {
      quality: 'EXCELLENT',
      labelVi: `±${rounded}m · Rất chuẩn`,
      colorHex: '#10b981',
      bars: 4,
    };
  }
  if (rounded <= 25) {
    return {
      quality: 'GOOD',
      labelVi: `±${rounded}m · Chuẩn`,
      colorHex: '#34d399',
      bars: 3,
    };
  }
  if (rounded <= 60) {
    return {
      quality: 'FAIR',
      labelVi: `±${rounded}m · Khá`,
      colorHex: '#f59e0b',
      bars: 2,
    };
  }
  if (rounded >= 1000) {
    const km = (rounded / 1000).toFixed(rounded >= 5000 ? 0 : 1);
    return {
      quality: 'IP_APPROX',
      labelVi: `±${km}km · Mạng`,
      colorHex: '#38bdf8',
      bars: 2,
    };
  }
  return {
    quality: 'WEAK',
    labelVi: `±${rounded}m · Yếu`,
    colorHex: '#fb7185',
    bars: 1,
  };
}

export function getCompactGpsBadgeText(snapshot: CivicTelemetrySnapshot): string {
  if (
    snapshot.gpsQuality === 'IP_APPROX' ||
    snapshot.locationSource === 'ip-auto' ||
    snapshot.gpsQuality === 'CACHED' ||
    snapshot.locationSource === 'cached'
  ) {
    return '';
  }
  if (snapshot.lat !== null && snapshot.lng !== null && snapshot.accuracyMeters !== null) {
    const rounded = Math.max(1, Math.round(snapshot.accuracyMeters));
    if (rounded < 1000) {
      return `±${rounded}m`;
    }
  }
  return '';
}

export const CIVIC_LOCATION_CACHE_KEY = 'civic_last_known_location_v1';
export const CIVIC_LOCATION_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function saveLastKnownCivicLocation(
  record: Omit<CivicCachedLocationRecord, 'savedAtMs'> & { savedAtMs?: number }
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  if (!isValidCoordinatePair(record.lat, record.lng)) return;
  try {
    const payload: CivicCachedLocationRecord = {
      lat: record.lat,
      lng: record.lng,
      accuracyMeters: record.accuracyMeters,
      address: record.address.trim(),
      shortLocation: record.shortLocation.trim(),
      savedAtMs: record.savedAtMs ?? Date.now(),
    };
    window.localStorage.setItem(CIVIC_LOCATION_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

export function loadLastKnownCivicLocation(
  nowMs: number = Date.now()
): CivicCachedLocationRecord | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(CIVIC_LOCATION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CivicCachedLocationRecord>;
    if (!isValidCoordinatePair(parsed.lat, parsed.lng)) return null;
    if (typeof parsed.savedAtMs !== 'number' || !Number.isFinite(parsed.savedAtMs)) return null;
    if (nowMs - parsed.savedAtMs > CIVIC_LOCATION_CACHE_MAX_AGE_MS) return null;
    return {
      lat: parsed.lat,
      lng: parsed.lng,
      accuracyMeters:
        typeof parsed.accuracyMeters === 'number' && Number.isFinite(parsed.accuracyMeters)
          ? parsed.accuracyMeters
          : null,
      address: typeof parsed.address === 'string' ? parsed.address.trim() : '',
      shortLocation: typeof parsed.shortLocation === 'string' ? parsed.shortLocation.trim() : '',
      savedAtMs: parsed.savedAtMs,
    };
  } catch {
    return null;
  }
}

export function computeHaversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusM = 6_371_000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusM * c;
}

export function shouldRefreshReverseGeocode(
  lastCoords: { lat: number; lng: number } | null,
  nextLat: number,
  nextLng: number,
  lastFetchAtMs: number,
  nowMs: number,
  minDistanceMeters = 18,
  minIntervalMs = 10_000
): boolean {
  if (!lastCoords) return true;
  if (nowMs - lastFetchAtMs < minIntervalMs) return false;
  const moved = computeHaversineDistanceMeters(lastCoords.lat, lastCoords.lng, nextLat, nextLng);
  return moved >= minDistanceMeters;
}

/**
 * Bypass reverse-geocode throttling immediately when GPS locks significantly tighter
 * (e.g. jumps from a coarse 150m Wi-Fi fix down to a crisp 12m satellite fix).
 */
export function shouldBypassGeocodeThrottleForAccuracy(
  prevBestAccuracyMeters: number | null,
  nextAccuracyMeters: number | null,
  movedMeters: number
): boolean {
  if (nextAccuracyMeters === null || !Number.isFinite(nextAccuracyMeters) || nextAccuracyMeters <= 0) {
    return false;
  }
  if (prevBestAccuracyMeters === null || !Number.isFinite(prevBestAccuracyMeters)) {
    return true;
  }
  // Significant improvement: dropped by >=35% AND is now accurate enough to refine street name
  if (nextAccuracyMeters <= 45 && nextAccuracyMeters <= prevBestAccuracyMeters * 0.65) {
    return true;
  }
  // Fine street-level refinement even if already fairly accurate
  if (nextAccuracyMeters <= 15 && prevBestAccuracyMeters > 25 && movedMeters >= 5) {
    return true;
  }
  return false;
}

/**
 * Accuracy-weighted EMA GPS smoothing with coarse-outlier rejection so stationary
 * traffic capture stops bouncing between parallel streets or alleys.
 */
export function smoothGpsCoordinates(
  prev: { lat: number; lng: number; accuracyMeters: number | null; source?: CivicLocationSource } | null,
  next: { lat: number; lng: number; accuracyMeters: number | null; speedMetersPerSec?: number | null }
): { accepted: boolean; lat: number; lng: number; accuracyMeters: number | null } {
  if (!prev || prev.source === 'ip-auto' || prev.source === 'cached') {
    return { accepted: true, lat: next.lat, lng: next.lng, accuracyMeters: next.accuracyMeters };
  }
  const prevAcc = prev.accuracyMeters ?? 50;
  const nextAcc = next.accuracyMeters ?? 50;

  // Reject severe coarse outliers (>300m) when we already hold a crisp (<50m) live GPS fix
  if (prevAcc < 50 && nextAcc > 300) {
    return { accepted: false, lat: prev.lat, lng: prev.lng, accuracyMeters: prev.accuracyMeters };
  }

  const distanceM = computeHaversineDistanceMeters(prev.lat, prev.lng, next.lat, next.lng);
  const speedMs = typeof next.speedMetersPerSec === 'number' && Number.isFinite(next.speedMetersPerSec)
    ? next.speedMetersPerSec
    : 0;

  // If moving or jump is large / accuracy got sharply better, snap immediately (zero lag!)
  if (speedMs >= 1.5 || distanceM >= 22 || nextAcc <= prevAcc * 0.6) {
    return { accepted: true, lat: next.lat, lng: next.lng, accuracyMeters: next.accuracyMeters };
  }

  // Stationary inverse-variance weighting (better accuracy pulls coordinate harder)
  const wPrev = 1 / Math.max(4, prevAcc * prevAcc);
  const wNext = 1 / Math.max(4, nextAcc * nextAcc);
  const alpha = Math.max(0.18, Math.min(0.85, wNext / (wPrev + wNext)));
  const posteriorAcc = 1 / Math.sqrt(wPrev + wNext);
  const minBound = Math.max(2, Math.min(prevAcc, nextAcc) * 0.82);
  const blendedAcc = Math.min(Math.max(prevAcc, nextAcc), Math.max(minBound, posteriorAcc));
  return {
    accepted: true,
    lat: prev.lat + (next.lat - prev.lat) * alpha,
    lng: prev.lng + (next.lng - prev.lng) * alpha,
    accuracyMeters: Math.round(blendedAcc * 10) / 10,
  };
}

/**
 * Shortest signed circular angle delta from `aDeg` to `bDeg` in (-180, 180].
 * Fixes 359° -> 0° wrap-around jitter on compass and GPS bearing sensors.
 */
export function computeCircularAngleDiffDeg(aDeg: number, bDeg: number): number {
  let diff = ((bDeg - aDeg + 540) % 360) - 180;
  if (diff <= -180) diff += 360;
  return diff;
}

/**
 * Circular exponential moving average for compass / GPS headings in [0, 360).
 */
export function smoothHeadingDeg(
  prevDeg: number | null,
  nextDeg: number,
  alpha = 0.28
): number {
  const normNext = ((nextDeg % 360) + 360) % 360;
  if (prevDeg === null || !Number.isFinite(prevDeg)) {
    return normNext;
  }
  const safeAlpha = Math.max(0.05, Math.min(1, alpha));
  const delta = computeCircularAngleDiffDeg(prevDeg, normNext);
  return ((prevDeg + delta * safeAlpha) % 360 + 360) % 360;
}

/**
 * Accuracy-gated Haversine/dt fallback speed estimator (km/h) for Android Chrome/WebView
 * devices that emit `coords.speed === null` while moving. Returns `null` when accuracy or
 * elapsed time cannot support a trustworthy estimate.
 */
export function estimateFallbackSpeedKmh(
  prev: { lat: number; lng: number; accuracyMeters: number | null; timestampMs: number } | null,
  next: { lat: number; lng: number; accuracyMeters: number | null; timestampMs: number }
): number | null {
  if (!prev) return null;
  const dtSec = (next.timestampMs - prev.timestampMs) / 1000;
  if (!Number.isFinite(dtSec) || dtSec < 0.8 || dtSec > 8) return null;

  const prevAcc = prev.accuracyMeters ?? Number.POSITIVE_INFINITY;
  const nextAcc = next.accuracyMeters ?? Number.POSITIVE_INFINITY;
  if (prevAcc > 35 || nextAcc > 35) return null;

  const distM = computeHaversineDistanceMeters(prev.lat, prev.lng, next.lat, next.lng);
  if (!Number.isFinite(distM)) return null;

  const rawKmh = (distM / dtSec) * 3.6;
  if (!Number.isFinite(rawKmh) || rawKmh > 180) return null;

  // Reject stationary GPS noise smaller than combined positional uncertainty or < 1.8 km/h
  const noiseFloorM = Math.max(2.2, Math.hypot(prevAcc, nextAcc) * 0.35);
  if (distM < noiseFloorM && rawKmh < 5) {
    return 0;
  }
  if (rawKmh < 1.8) {
    return 0;
  }
  return Math.round(rawKmh * 10) / 10;
}

/**
 * Detects whether a live satellite/network fix has stopped updating (e.g. entering a tunnel).
 * Cached, manual, and IP approximations are handled separately by their own quality badges.
 */
export function isGpsFixStale(
  snapshot: Pick<CivicTelemetrySnapshot, 'lastFixAtMs' | 'locationSource' | 'lat' | 'lng'>,
  nowMs: number = Date.now(),
  maxAgeMs = 15_000
): boolean {
  if (snapshot.lat === null || snapshot.lng === null) return false;
  if (
    snapshot.locationSource === 'manual' ||
    snapshot.locationSource === 'cached' ||
    snapshot.locationSource === 'ip-auto' ||
    snapshot.locationSource === 'none'
  ) {
    return false;
  }
  if (typeof snapshot.lastFixAtMs !== 'number' || !Number.isFinite(snapshot.lastFixAtMs)) {
    return false;
  }
  return nowMs - snapshot.lastFixAtMs > maxAgeMs;
}

/**
 * Crisp ~5.5m cache grid key so opposite sides of a road / nearby intersections stay distinct.
 */
export function computePrecisionGridCacheKey(lat: number, lng: number): string {
  const step = 20_000; // 0.00005 deg ≈ 5.5m latitude
  const gLat = (Math.round(lat * step) / step).toFixed(5);
  const gLng = (Math.round(lng * step) / step).toFixed(5);
  return `${gLat},${gLng}`;
}

/**
 * Local tangent-plane perpendicular distance (meters) from point P to segment AB.
 */
export function pointToSegmentDistanceMeters(
  pLat: number,
  pLng: number,
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number
): number {
  const cosLat = Math.cos((pLat * Math.PI) / 180);
  const mPerDegLat = 111_320;
  const mPerDegLng = 111_320 * cosLat;

  const ax = (aLng - pLng) * mPerDegLng;
  const ay = (aLat - pLat) * mPerDegLat;
  const bx = (bLng - pLng) * mPerDegLng;
  const by = (bLat - pLat) * mPerDegLat;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-9) {
    return Math.hypot(ax, ay);
  }
  const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return Math.hypot(projX, projY);
}

export function pointToPolylineMinDistanceMeters(
  lat: number,
  lng: number,
  geometry: Array<{ lat: number; lon: number }>
): number {
  if (!geometry || geometry.length === 0) return Number.POSITIVE_INFINITY;
  if (geometry.length === 1) {
    return computeHaversineDistanceMeters(lat, lng, geometry[0].lat, geometry[0].lon);
  }
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < geometry.length - 1; i++) {
    const d = pointToSegmentDistanceMeters(
      lat,
      lng,
      geometry[i].lat,
      geometry[i].lon,
      geometry[i + 1].lat,
      geometry[i + 1].lon
    );
    if (d < best) best = d;
  }
  return best;
}

export function normalizeVietnameseRoadName(raw?: string): string {
  if (!raw) return '';
  let cleaned = raw.replace(/\s+/g, ' ').trim();
  // Remove accidental duplicated Vietnamese prefixes like "Đường Đường Nguyễn Huệ"
  cleaned = cleaned.replace(/^(Đường|Phố|Hẻm|Ngõ|Ngách|Đại lộ)\s+\1\s+/i, '$1 ');
  return cleaned;
}

export function formatStreetAddressWithIntersection(
  primaryAddress: string,
  crossStreet?: string
): string {
  const base = primaryAddress.trim();
  const cross = normalizeVietnameseRoadName(crossStreet);
  if (!base || !cross) return base;
  if (base.toLowerCase().includes(cross.toLowerCase())) return base;
  return `${base} (gần giao ${cross})`;
}

export function formatVietnameseAddressParts(parts: {
  houseNumber?: string;
  road?: string;
  ward?: string;
  district?: string;
  city?: string;
  fallbackDisplay?: string;
}): { formattedAddress: string; shortLocation: string } {
  const clean = (v?: string) => (v || '').replace(/\s+/g, ' ').trim();
  const houseNumber = clean(parts.houseNumber);
  const road = normalizeVietnameseRoadName(parts.road);
  const ward = clean(parts.ward);
  const district = clean(parts.district);
  const city = clean(parts.city);

  const street = [houseNumber, road].filter(Boolean).join(' ').trim();
  const ordered: string[] = [];
  const pushUnique = (seg: string) => {
    if (!seg) return;
    const lower = seg.toLowerCase();
    if (!ordered.some((existing) => existing.toLowerCase() === lower || existing.toLowerCase().includes(lower))) {
      ordered.push(seg);
    }
  };

  pushUnique(street);
  pushUnique(ward);
  pushUnique(district);
  pushUnique(city);

  const formattedAddress =
    ordered.length > 0
      ? ordered.join(', ')
      : clean(parts.fallbackDisplay)
          .replace(/,\s*Việt Nam$/i, '')
          .replace(/,\s*Vietnam$/i, '')
          .trim();

  const shortParts: string[] = [];
  if (street) shortParts.push(street);
  else if (ward) shortParts.push(ward);
  if (district) shortParts.push(district);
  else if (city && !shortParts.includes(city)) shortParts.push(city);

  const shortLocation = shortParts.join(', ') || formattedAddress;
  return { formattedAddress, shortLocation };
}

export function parseVietnameseHouseNumberPrefix(rawQuery: string): {
  houseNumber: string;
  strippedQuery: string;
} {
  const clean = rawQuery.replace(/\s+/g, ' ').trim();
  if (!clean) return { houseNumber: '', strippedQuery: '' };
  // Matches: "43/2 Tây Lân...", "12/5A/3 Đường ABC", "Số 45 đường XYZ", "123B Lê Lợi"
  const match = clean.match(
    /^(?:số\s+|so\s+)?(\d+[a-zA-Z]?(?:\/\d+[a-zA-Z]?){0,3})(?=\s+(?:đường|duong|phố|pho|hẻm|hem|ngõ|ngo|ngách|ngach|ấp|ap|khu)?\s*[a-zA-ZÀ-ỹ])/i
  );
  if (!match) return { houseNumber: '', strippedQuery: clean };
  const houseNumber = match[1].trim();
  const strippedQuery = clean
    .slice(match[0].length)
    .replace(/^[,\s-]+/, '')
    .trim();
  if (!strippedQuery || strippedQuery.length < 3) {
    return { houseNumber: '', strippedQuery: clean };
  }
  return { houseNumber, strippedQuery };
}

export function parseDirectCoordinateInput(
  rawQuery: string
): { lat: number; lng: number } | null {
  const clean = rawQuery.trim();
  if (!clean) return null;
  const match = clean.match(/^(-?\d{1,2}(?:\.\d+)?)[,\s]+(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!isValidCoordinatePair(lat, lng)) return null;
  return { lat, lng };
}

export function composeAddressWithPreservedHouseNumber(
  houseNumber: string,
  base: {
    road?: string;
    ward?: string;
    district?: string;
    city?: string;
    fallbackDisplay?: string;
  }
): { formattedAddress: string; shortLocation: string; label: string } {
  const cleanHouse = houseNumber.replace(/\s+/g, ' ').trim();
  const road = normalizeVietnameseRoadName(base.road || '');
  const formatted = formatVietnameseAddressParts({
    houseNumber: road ? cleanHouse : '',
    road,
    ward: base.ward,
    district: base.district,
    city: base.city,
    fallbackDisplay: base.fallbackDisplay,
  });

  if (cleanHouse && !road && formatted.formattedAddress) {
    const cleanedBase = formatted.formattedAddress.replace(/^ấp\s+/i, '').trim();
    const firstSeg = cleanedBase.split(',')[0]?.trim() || cleanedBase;
    const shortCity =
      base.city && !firstSeg.toLowerCase().includes(base.city.toLowerCase())
        ? `, ${base.city}`
        : '';
    return {
      formattedAddress: `${cleanHouse} ${cleanedBase}`,
      shortLocation: `${cleanHouse} ${firstSeg}${shortCity}`,
      label: `${cleanHouse} ${firstSeg}`,
    };
  }

  const label = [cleanHouse, road].filter(Boolean).join(' ').trim() || formatted.shortLocation;
  return {
    formattedAddress: formatted.formattedAddress,
    shortLocation: formatted.shortLocation,
    label,
  };
}

export function resolveDisplayAddress(
  snapshot: CivicTelemetrySnapshot,
  customNote: string
): string {
  const note = customNote.trim();
  if (snapshot.address.trim()) return snapshot.address.trim();
  if (note) return note;
  if (snapshot.lat !== null && snapshot.lng !== null) {
    return snapshot.isResolvingAddress
      ? `Đang xác định địa chỉ (${snapshot.lat.toFixed(5)}, ${snapshot.lng.toFixed(5)})`
      : `Vị trí: ${formatCoordinatesDecimal(snapshot.lat, snapshot.lng, 5)}`;
  }
  if (snapshot.gpsQuality === 'DENIED') {
    return 'Đang tự động định vị qua mạng...';
  }
  return 'Đang tự động dò vị trí GPS...';
}

export function buildCivicTakeMetadata(
  snapshot: CivicTelemetrySnapshot,
  config: CivicOverlayConfig,
  captureTimestampMs: number = Date.now()
): CivicTakeMetadata {
  const ts = formatVietnamTimestamp(captureTimestampMs);
  const heading = formatHeadingCardinal(snapshot.headingDeg);
  const acc = classifyGpsAccuracy(snapshot.accuracyMeters, {
    permissionDenied: snapshot.gpsQuality === 'DENIED',
    hasFix: snapshot.lat !== null && snapshot.lng !== null,
    isIpApprox: snapshot.gpsQuality === 'IP_APPROX' || snapshot.locationSource === 'ip-auto',
    isCached: snapshot.gpsQuality === 'CACHED' || snapshot.locationSource === 'cached',
  });
  return {
    evidenceCode: ts.evidenceCode,
    capturedAtIso: ts.isoGmt7,
    timestampDisplay: ts.compactLine,
    address: resolveDisplayAddress(snapshot, config.customNote),
    lat: snapshot.lat,
    lng: snapshot.lng,
    accuracyMeters: snapshot.accuracyMeters,
    speedKmh: snapshot.speedKmh,
    headingLabel: heading ? heading.label : '--',
    gpsQualityLabel: acc.labelVi,
    customNote: config.customNote.trim(),
  };
}

export function buildCivicTelemetryCopyText(meta: CivicTakeMetadata): string {
  const lines = [
    `[GHI HÌNH TRẬT TỰ GIAO THÔNG]`,
    `Mã: ${meta.evidenceCode}`,
    `Thời gian: ${meta.timestampDisplay}`,
    `Địa điểm: ${meta.address}`,
  ];
  if (meta.lat !== null && meta.lng !== null) {
    lines.push(
      `Tọa độ GPS: ${formatCoordinatesDecimal(meta.lat, meta.lng, 6)} (${meta.gpsQualityLabel})`
    );
    lines.push(`DMS: ${formatCoordinatesDms(meta.lat, meta.lng)}`);
  }
  if (meta.speedKmh !== null) {
    lines.push(`Tốc độ: ${meta.speedKmh.toFixed(1)} km/h | Hướng: ${meta.headingLabel}`);
  }
  if (meta.customNote && meta.customNote !== meta.address) {
    lines.push(`Ghi chú: ${meta.customNote}`);
  }
  return lines.join('\n');
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current) {
      lines.push(current);
      if (lines.length === maxLines) {
        let last = lines[maxLines - 1];
        while (last.length > 3 && ctx.measureText(`${last}…`).width > maxWidth) {
          last = last.slice(0, -1).trimEnd();
        }
        lines[maxLines - 1] = `${last}…`;
        return lines;
      }
      current = word;
    } else {
      let clipped = word;
      while (clipped.length > 3 && ctx.measureText(`${clipped}…`).width > maxWidth) {
        clipped = clipped.slice(0, -1);
      }
      lines.push(i < words.length - 1 ? `${clipped}…` : clipped);
      if (lines.length === maxLines) return lines;
      current = '';
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawSignalBars(
  ctx: CanvasRenderingContext2D,
  x: number,
  baselineY: number,
  barWidth: number,
  gap: number,
  activeBars: 0 | 1 | 2 | 3 | 4,
  activeColor: string
) {
  const heights = [0.35, 0.56, 0.78, 1.0];
  const maxH = barWidth * 3.4;
  for (let i = 0; i < 4; i++) {
    const h = Math.max(3, Math.round(maxH * heights[i]));
    ctx.fillStyle = i < activeBars ? activeColor : 'rgba(255,255,255,0.22)';
    ctx.fillRect(x + i * (barWidth + gap), baselineY - h, barWidth, h);
  }
}

/**
 * Draws a crisp, un-mirrored, un-tinted dashcam/evidence telemetry HUD directly onto
 * the Canvas 2D recording buffer (must be called AFTER ctx.restore()).
 */
export function drawCivicTelemetryOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  snapshot: CivicTelemetrySnapshot,
  config: CivicOverlayConfig
): void {
  if (!config.enabled || width <= 0 || height <= 0) return;

  const scale = width / 720; // Normalized design width = 720px; scales cleanly to 1080×1920 (1.5×)
  const padX = Math.round(22 * scale);
  const innerPadX = Math.round(18 * scale);
  const innerPadY = Math.round(14 * scale);
  const cornerRadius = Math.round(14 * scale);
  const cardWidth =
    config.style === 'evidence-corner'
      ? Math.round(width * 0.78)
      : width - padX * 2;
  const cardX = padX;
  const contentWidth = cardWidth - innerPadX * 2;

  const nowDrawMs = snapshot.timestampMs || Date.now();
  const ts = formatVietnamTimestamp(nowDrawMs);
  const staleFix = snapshot.isStaleFix ?? isGpsFixStale(snapshot, nowDrawMs);
  const fixAgeSec =
    staleFix && typeof snapshot.lastFixAtMs === 'number'
      ? Math.max(1, Math.round((nowDrawMs - snapshot.lastFixAtMs) / 1000))
      : 0;
  const acc = classifyGpsAccuracy(snapshot.accuracyMeters, {
    permissionDenied: snapshot.gpsQuality === 'DENIED',
    hasFix: snapshot.lat !== null && snapshot.lng !== null,
    isIpApprox: snapshot.gpsQuality === 'IP_APPROX' || snapshot.locationSource === 'ip-auto',
    isCached: snapshot.gpsQuality === 'CACHED' || snapshot.locationSource === 'cached',
  });
  const baseAccCompact = getCompactGpsBadgeText(snapshot);
  const accCompact = staleFix
    ? `Tín hiệu cũ · ${fixAgeSec}s`
    : baseAccCompact;
  const accentBarColor = staleFix
    ? '#f59e0b'
    : acc.quality === 'IP_APPROX'
    ? '#38bdf8'
    : '#f59e0b';
  const heading = formatHeadingCardinal(snapshot.headingDeg);
  const addressText = resolveDisplayAddress(snapshot, config.customNote);
  const coordText = config.showDms
    ? formatCoordinatesDms(snapshot.lat, snapshot.lng)
    : formatCoordinatesDecimal(snapshot.lat, snapshot.lng, 6);
  const speedText =
    snapshot.speedKmh !== null
      ? `${snapshot.speedKmh.toFixed(1)} km/h${snapshot.speedSource === 'derived' ? ' ~' : ''}`
      : '0.0 km/h';
  const showCustomSeparateNote =
    Boolean(config.customNote.trim()) &&
    Boolean(snapshot.address.trim()) &&
    config.customNote.trim() !== snapshot.address.trim();

  const sansFont = '"Be Vietnam Pro", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  const monoFont = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

  ctx.save();
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  if (config.style === 'minimal-strip') {
    const line1Size = Math.round(19 * scale);
    const line2Size = Math.round(16 * scale);
    ctx.font = `600 ${line2Size}px ${sansFont}`;
    const addrLines = wrapCanvasText(ctx, addressText, contentWidth - Math.round(14 * scale), 1);
    const boxH = innerPadY * 2 + line1Size + Math.round(6 * scale) + line2Size;
    const cardY =
      config.position === 'top'
        ? Math.round(height * 0.032)
        : height - boxH - Math.round(height * 0.036);

    drawRoundedRectPath(ctx, cardX, cardY, cardWidth, boxH, Math.round(10 * scale));
    ctx.fillStyle = 'rgba(7, 10, 16, 0.74)';
    ctx.fill();
    ctx.lineWidth = Math.max(1, 1.2 * scale);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.stroke();

    ctx.fillStyle = acc.colorHex;
    ctx.fillRect(cardX, cardY + Math.round(8 * scale), Math.round(4 * scale), boxH - Math.round(16 * scale));

    const textX = cardX + innerPadX;
    let curY = cardY + innerPadY;

    ctx.font = `700 ${line1Size}px ${monoFont}`;
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`${ts.dateVi} ${ts.timeVi} ${ts.tzLabel}`, textX, curY);

    if (accCompact) {
      ctx.font = `700 ${Math.round(15 * scale)}px ${monoFont}`;
      ctx.fillStyle = staleFix ? '#fbbf24' : acc.colorHex;
      ctx.textAlign = 'right';
      ctx.fillText(accCompact, cardX + cardWidth - innerPadX, curY + Math.round(2 * scale));
      ctx.textAlign = 'left';
    }

    curY += line1Size + Math.round(6 * scale);
    ctx.font = `600 ${line2Size}px ${sansFont}`;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(addrLines[0] || addressText, textX, curY);
    ctx.restore();
    return;
  }

  // Full Dashcam Bar or Evidence Corner (tight, crisp, never truncates header or wraps date)
  const headerSize = Math.round(16 * scale);
  const timeSize = Math.round(23 * scale);
  const addressSize = Math.round(18 * scale);
  const metaSize = Math.round(15 * scale);
  const noteSize = Math.round(14 * scale);

  const usableAddrWidth = contentWidth - Math.round(10 * scale);
  ctx.font = `700 ${addressSize}px ${sansFont}`;
  const addressLines = wrapCanvasText(ctx, addressText, usableAddrWidth, 2);

  const compactPadY = Math.round(12 * scale);
  const lineGap = Math.round(6 * scale);
  const addrLineH = Math.round(addressSize * 1.28);

  let boxH =
    compactPadY * 2 +
    headerSize +
    lineGap +
    timeSize +
    lineGap +
    Math.max(1, addressLines.length) * addrLineH +
    lineGap +
    metaSize;

  if (config.showSpeedHeading || config.showEvidenceCode) {
    boxH += lineGap + metaSize;
  }
  if (showCustomSeparateNote) {
    boxH += lineGap + noteSize;
  }

  const cardY =
    config.position === 'top'
      ? Math.round(height * 0.032)
      : height - boxH - Math.round(height * 0.036);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = Math.round(14 * scale);
  ctx.shadowOffsetY = Math.round(4 * scale);
  drawRoundedRectPath(ctx, cardX, cardY, cardWidth, boxH, cornerRadius);
  ctx.fillStyle = 'rgba(7, 10, 16, 0.78)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.lineWidth = Math.max(1, 1.3 * scale);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.stroke();

  const stripeW = Math.round(5 * scale);
  drawRoundedRectPath(
    ctx,
    cardX + Math.round(1 * scale),
    cardY + Math.round(10 * scale),
    stripeW,
    boxH - Math.round(20 * scale),
    stripeW / 2
  );
  ctx.fillStyle = accentBarColor;
  ctx.fill();

  const textX = cardX + innerPadX + Math.round(4 * scale);
  const rightX = cardX + cardWidth - innerPadX;
  let curY = cardY + compactPadY;

  // Row 1: Short non-truncating title + signal bars + compact status badge
  if (config.isRecording) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(
      textX + Math.round(5 * scale),
      curY + Math.round(headerSize * 0.5),
      Math.round(4.5 * scale),
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
  ctx.font = `800 ${headerSize}px ${sansFont}`;
  ctx.fillStyle = '#fbbf24';
  const badgeLabel = config.isRecording ? 'REC · TRẬT TỰ GT' : 'TRẬT TỰ GIAO THÔNG';
  ctx.fillText(badgeLabel, textX + (config.isRecording ? Math.round(14 * scale) : 0), curY);

  const barW = Math.max(2, Math.round(3.5 * scale));
  const barGap = Math.max(1.5, Math.round(2.5 * scale));
  const barsTotalW = barW * 4 + barGap * 3;
  let barsRightX = rightX;
  if (accCompact) {
    ctx.font = `700 ${Math.round(14 * scale)}px ${monoFont}`;
    ctx.fillStyle = staleFix ? '#fbbf24' : acc.colorHex;
    ctx.textAlign = 'right';
    ctx.fillText(accCompact, rightX, curY + Math.round(1 * scale));
    const accTextW = ctx.measureText(accCompact).width;
    barsRightX = rightX - accTextW - Math.round(7 * scale);
    ctx.textAlign = 'left';
  }
  drawSignalBars(
    ctx,
    barsRightX - barsTotalW,
    curY + headerSize - Math.round(1 * scale),
    barW,
    barGap,
    acc.bars,
    acc.colorHex
  );

  // Row 2: Single-line Vietnam Timestamp (HH:mm:ss  DD/MM/YYYY · GMT+7)
  curY += headerSize + lineGap;
  ctx.font = `800 ${timeSize}px ${monoFont}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(ts.timeVi, textX, curY);
  const timeW = ctx.measureText(ts.timeVi).width;
  ctx.font = `600 ${Math.round(16 * scale)}px ${monoFont}`;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(
    `${ts.dateVi} · ${ts.tzLabel}`,
    textX + timeW + Math.round(10 * scale),
    curY + Math.round(5 * scale)
  );

  // Subtle hairline divider
  const divY = curY + timeSize + Math.round(2 * scale);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(textX, divY, rightX - textX, Math.max(1, scale));

  // Row 3: Vietnamese Street Address (max 2 lines)
  curY += timeSize + lineGap + Math.round(2 * scale);
  ctx.font = `700 ${addressSize}px ${sansFont}`;
  ctx.fillStyle = '#f8fafc';
  for (const line of addressLines) {
    ctx.fillText(line, textX, curY);
    curY += addrLineH;
  }

  // Row 4: Coordinates (Decimal or DMS)
  curY += Math.round(2 * scale);
  ctx.font = `600 ${metaSize}px ${monoFont}`;
  ctx.fillStyle = '#38bdf8';
  ctx.fillText(`GPS: ${coordText}`, textX, curY);

  // Row 5: Speed / Heading / Evidence Code (clean — no orphaned dots)
  if (config.showSpeedHeading || config.showEvidenceCode) {
    curY += metaSize + lineGap;
    ctx.font = `600 ${metaSize}px ${monoFont}`;
    ctx.fillStyle = '#cbd5e1';
    if (config.showSpeedHeading) {
      const speedHeadingStr = heading ? `${speedText} · ${heading.label}` : speedText;
      ctx.fillText(speedHeadingStr, textX, curY);
    }
    if (config.showEvidenceCode) {
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(251, 191, 36, 0.92)';
      ctx.fillText(ts.evidenceCode, rightX, curY);
      ctx.textAlign = 'left';
    }
  }

  // Row 6: Optional Custom Note
  if (showCustomSeparateNote) {
    curY += metaSize + lineGap;
    ctx.font = `600 ${noteSize}px ${sansFont}`;
    ctx.fillStyle = '#fde68a';
    const noteLines = wrapCanvasText(ctx, `Ghi chú: ${config.customNote.trim()}`, rightX - textX, 1);
    ctx.fillText(noteLines[0] || '', textX, curY);
  }

  ctx.restore();
}
