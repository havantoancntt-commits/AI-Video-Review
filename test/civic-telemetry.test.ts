import assert from 'node:assert/strict';
import {
  buildCivicEvidenceCode,
  buildCivicTakeMetadata,
  buildCivicTelemetryCopyText,
  classifyGpsAccuracy,
  composeAddressWithPreservedHouseNumber,
  computeCircularAngleDiffDeg,
  computeHaversineDistanceMeters,
  computePrecisionGridCacheKey,
  createEmptyCivicTelemetrySnapshot,
  estimateFallbackSpeedKmh,
  formatCoordinatesDecimal,
  formatCoordinatesDms,
  formatHeadingCardinal,
  formatStreetAddressWithIntersection,
  formatVietnamTimestamp,
  formatVietnameseAddressParts,
  getCompactGpsBadgeText,
  isGpsFixStale,
  isPermissionsPolicyGeoError,
  isValidCoordinatePair,
  normalizeSpeedKmh,
  normalizeVietnameseRoadName,
  parseDirectCoordinateInput,
  parseVietnameseHouseNumberPrefix,
  pointToPolylineMinDistanceMeters,
  pointToSegmentDistanceMeters,
  resolveDisplayAddress,
  shouldAutoEnableCivicOverlay,
  shouldBypassGeocodeThrottleForAccuracy,
  shouldRefreshReverseGeocode,
  smoothGpsCoordinates,
  smoothHeadingDeg,
} from '../src/civicTelemetryEngine';

export function runCivicTelemetryTests() {
  console.log('--- Running Civic Traffic GPS Telemetry Tests ---');

  // 1. Vietnam GMT+7 timezone accuracy regardless of host timezone
  // 2026-12-25T17:05:09Z -> 2026-12-26 00:05:09 GMT+7
  const fixedUtc = Date.UTC(2026, 11, 25, 17, 5, 9);
  const ts = formatVietnamTimestamp(fixedUtc);
  assert.equal(ts.dateVi, '26/12/2026');
  assert.equal(ts.timeVi, '00:05:09');
  assert.equal(ts.tzLabel, 'GMT+7');
  assert.equal(ts.evidenceCode, 'GT-20261226-000509');
  assert.equal(buildCivicEvidenceCode(fixedUtc), 'GT-20261226-000509');

  // 2. Auto-enable only in civic mode
  assert.equal(shouldAutoEnableCivicOverlay('civic'), true);
  assert.equal(shouldAutoEnableCivicOverlay('product'), false);
  assert.equal(shouldAutoEnableCivicOverlay('normal'), false);
  assert.equal(shouldAutoEnableCivicOverlay('crypto'), false);
  assert.equal(shouldAutoEnableCivicOverlay('realestate'), false);

  // 3. Coordinate validation & formatting (Decimal + DMS)
  assert.equal(isValidCoordinatePair(10.776889, 106.700806), true);
  assert.equal(isValidCoordinatePair(91, 106), false);
  assert.equal(isValidCoordinatePair(10, -181), false);
  assert.equal(isValidCoordinatePair(Number.NaN, 106), false);
  assert.equal(formatCoordinatesDecimal(10.776889, 106.700806, 6), '10.776889, 106.700806');
  assert.equal(formatCoordinatesDecimal(null, null), '--.------, ---.------');
  const dms = formatCoordinatesDms(10.776889, 106.700806);
  assert.ok(dms.includes('10°46\''));
  assert.ok(dms.includes('N'));
  assert.ok(dms.includes('106°42\''));
  assert.ok(dms.includes('E'));

  // 4. Compass heading Vietnamese 8-point cardinal mapping
  assert.equal(formatHeadingCardinal(0)?.cardinalVi, 'B');
  assert.equal(formatHeadingCardinal(45)?.cardinalVi, 'ĐB');
  assert.equal(formatHeadingCardinal(90)?.cardinalVi, 'Đ');
  assert.equal(formatHeadingCardinal(135)?.cardinalVi, 'ĐN');
  assert.equal(formatHeadingCardinal(180)?.cardinalVi, 'N');
  assert.equal(formatHeadingCardinal(225)?.cardinalVi, 'TN');
  assert.equal(formatHeadingCardinal(270)?.cardinalVi, 'T');
  assert.equal(formatHeadingCardinal(315)?.cardinalVi, 'TB');
  assert.equal(formatHeadingCardinal(360)?.deg, 0);
  assert.equal(formatHeadingCardinal(-45)?.cardinalVi, 'TB');
  assert.equal(formatHeadingCardinal(null), null);

  // 5. Speed normalization filters GPS drift
  assert.equal(normalizeSpeedKmh(0.2), 0);
  assert.equal(normalizeSpeedKmh(10), 36);
  assert.equal(normalizeSpeedKmh(-1), null);
  assert.equal(normalizeSpeedKmh(null), null);

  // 6. Accuracy classification tiers
  assert.equal(classifyGpsAccuracy(6).quality, 'EXCELLENT');
  assert.equal(classifyGpsAccuracy(6).bars, 4);
  assert.equal(classifyGpsAccuracy(18).quality, 'GOOD');
  assert.equal(classifyGpsAccuracy(18).bars, 3);
  assert.equal(classifyGpsAccuracy(42).quality, 'FAIR');
  assert.equal(classifyGpsAccuracy(42).bars, 2);
  assert.equal(classifyGpsAccuracy(120).quality, 'WEAK');
  assert.equal(classifyGpsAccuracy(120).bars, 1);
  assert.equal(classifyGpsAccuracy(null, { permissionDenied: true }).quality, 'DENIED');
  assert.equal(classifyGpsAccuracy(null, { hasFix: false }).quality, 'SEARCHING');

  // 7. Haversine distance & reverse-geocode debounce gating
  const dSame = computeHaversineDistanceMeters(10.7769, 106.7008, 10.7769, 106.7008);
  assert.ok(dSame < 0.01);
  const dMoved = computeHaversineDistanceMeters(10.7769, 106.7008, 10.7779, 106.7008);
  assert.ok(dMoved > 100 && dMoved < 120);
  assert.equal(shouldRefreshReverseGeocode(null, 10.77, 106.7, 0, 1000), true);
  assert.equal(
    shouldRefreshReverseGeocode({ lat: 10.7769, lng: 106.7008 }, 10.77695, 106.7008, 1000, 30_000),
    false
  );
  assert.equal(
    shouldRefreshReverseGeocode({ lat: 10.7769, lng: 106.7008 }, 10.7779, 106.7008, 10_000, 15_000),
    false
  );
  assert.equal(
    shouldRefreshReverseGeocode({ lat: 10.7769, lng: 106.7008 }, 10.7779, 106.7008, 10_000, 30_000),
    true
  );

  // 8. Vietnamese address deduplication & clean formatting
  const formatted = formatVietnameseAddressParts({
    houseNumber: '123',
    road: 'Nguyễn Huệ',
    ward: 'Phường Bến Nghé',
    district: 'Quận 1',
    city: 'Thành phố Hồ Chí Minh',
  });
  assert.equal(
    formatted.formattedAddress,
    '123 Nguyễn Huệ, Phường Bến Nghé, Quận 1, Thành phố Hồ Chí Minh'
  );
  assert.equal(formatted.shortLocation, '123 Nguyễn Huệ, Quận 1');

  const dedup = formatVietnameseAddressParts({
    road: 'Lê Lợi',
    district: 'Quận 1',
    city: 'Quận 1',
  });
  assert.equal(dedup.formattedAddress, 'Lê Lợi, Quận 1');

  // 9. Display address fallback & take metadata / clipboard text
  const emptySnap = createEmptyCivicTelemetrySnapshot(fixedUtc);
  assert.ok(resolveDisplayAddress(emptySnap, 'Ngã tư Hàng Xanh').includes('Hàng Xanh'));

  const populatedSnap = {
    ...emptySnap,
    lat: 10.776889,
    lng: 106.700806,
    accuracyMeters: 8,
    speedKmh: 24.5,
    headingDeg: 90,
    headingSource: 'gps' as const,
    gpsQuality: 'EXCELLENT' as const,
    address: '123 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
    shortLocation: '123 Nguyễn Huệ, Quận 1',
    locationSource: 'nominatim' as const,
  };
  const meta = buildCivicTakeMetadata(
    populatedSnap,
    {
      enabled: true,
      style: 'dashcam-bar',
      position: 'bottom',
      showDms: false,
      showSpeedHeading: true,
      showEvidenceCode: true,
      customNote: 'Làn xe máy',
    },
    fixedUtc
  );
  assert.equal(meta.evidenceCode, 'GT-20261226-000509');
  assert.equal(meta.headingLabel, '90° Đ');
  const copyText = buildCivicTelemetryCopyText(meta);
  assert.ok(copyText.includes('GT-20261226-000509'));
  assert.ok(copyText.includes('10.776889, 106.700806'));
  assert.ok(copyText.includes('24.5 km/h'));
  assert.ok(copyText.includes('Làn xe máy'));

  // 10. Permissions policy detection & multi-tier smart GPS badges
  assert.equal(
    isPermissionsPolicyGeoError('Geolocation has been disabled in this document by permissions policy.'),
    true
  );
  assert.equal(isPermissionsPolicyGeoError('User denied Geolocation'), false);
  assert.equal(classifyGpsAccuracy(3500, { isIpApprox: true }).quality, 'IP_APPROX');
  assert.equal(classifyGpsAccuracy(12, { isCached: true }).quality, 'CACHED');
  assert.equal(classifyGpsAccuracy(3500, { hasFix: true }).quality, 'IP_APPROX');
  assert.equal(
    getCompactGpsBadgeText({ ...emptySnap, lat: 10.77, lng: 106.7, accuracyMeters: 3500, gpsQuality: 'IP_APPROX', locationSource: 'ip-auto' }),
    ''
  );
  assert.equal(
    getCompactGpsBadgeText({ ...emptySnap, lat: 10.77, lng: 106.7, accuracyMeters: 1200, gpsQuality: 'IP_APPROX', locationSource: 'nominatim' }),
    ''
  );
  assert.equal(
    getCompactGpsBadgeText({ ...emptySnap, lat: 10.77, lng: 106.7, accuracyMeters: 12, gpsQuality: 'CACHED', locationSource: 'cached' }),
    ''
  );
  assert.equal(
    getCompactGpsBadgeText({ ...emptySnap, lat: 10.77, lng: 106.7, accuracyMeters: 8, gpsQuality: 'EXCELLENT', locationSource: 'nominatim' }),
    '±8m'
  );

  // 11. Precision GPS smoothing, outlier rejection & accuracy-improvement geocode bypass
  const rejected = smoothGpsCoordinates(
    { lat: 10.7769, lng: 106.7008, accuracyMeters: 10, source: 'nominatim' },
    { lat: 10.7850, lng: 106.7100, accuracyMeters: 450, speedMetersPerSec: 0 }
  );
  assert.equal(rejected.accepted, false);
  assert.equal(rejected.lat, 10.7769);

  const snappedTight = smoothGpsCoordinates(
    { lat: 10.7769, lng: 106.7008, accuracyMeters: 120, source: 'coords' },
    { lat: 10.7771, lng: 106.7010, accuracyMeters: 12, speedMetersPerSec: 0 }
  );
  assert.equal(snappedTight.accepted, true);
  assert.equal(snappedTight.lat, 10.7771);

  assert.equal(shouldBypassGeocodeThrottleForAccuracy(120, 18, 10), true);
  assert.equal(shouldBypassGeocodeThrottleForAccuracy(12, 11, 2), false);

  // 12. Local tangent-plane road centerline distance & 5.5m grid key
  const distToLine = pointToSegmentDistanceMeters(
    10.7769,
    106.7008,
    10.7769,
    106.7000,
    10.7769,
    106.7015
  );
  assert.ok(distToLine < 0.5);

  const polyDist = pointToPolylineMinDistanceMeters(10.77699, 106.7008, [
    { lat: 10.7769, lon: 106.7000 },
    { lat: 10.7769, lon: 106.7015 },
  ]);
  assert.ok(polyDist > 8 && polyDist < 12);

  assert.notEqual(
    computePrecisionGridCacheKey(10.77690, 106.70080),
    computePrecisionGridCacheKey(10.77698, 106.70080)
  );
  assert.equal(normalizeVietnameseRoadName('Đường Đường Lý Tự Trọng'), 'Đường Lý Tự Trọng');
  assert.equal(
    formatStreetAddressWithIntersection('63 Đường Lý Tự Trọng, Phường Sài Gòn', 'Đường Pasteur'),
    '63 Đường Lý Tự Trọng, Phường Sài Gòn (gần giao Đường Pasteur)'
  );

  // 13. Vietnamese house/alley prefix parsing, coordinate parsing & preserved composition
  assert.deepEqual(parseVietnameseHouseNumberPrefix('43/2 Tây Lân, Bà Điểm, Hồ Chí Minh'), {
    houseNumber: '43/2',
    strippedQuery: 'Tây Lân, Bà Điểm, Hồ Chí Minh',
  });
  assert.deepEqual(parseVietnameseHouseNumberPrefix('Số 12/5A đường Nguyễn Huệ'), {
    houseNumber: '12/5A',
    strippedQuery: 'đường Nguyễn Huệ',
  });
  assert.deepEqual(parseVietnameseHouseNumberPrefix('Ngã tư Hàng Xanh'), {
    houseNumber: '',
    strippedQuery: 'Ngã tư Hàng Xanh',
  });

  assert.deepEqual(parseDirectCoordinateInput('10.843220, 106.599104'), {
    lat: 10.84322,
    lng: 106.599104,
  });
  assert.deepEqual(parseDirectCoordinateInput('10.84322 106.59910'), {
    lat: 10.84322,
    lng: 106.5991,
  });
  assert.equal(parseDirectCoordinateInput('95.1, 106.5'), null);
  assert.equal(parseDirectCoordinateInput('43/2 Tây Lân'), null);

  const preserved = composeAddressWithPreservedHouseNumber('43/2', {
    ward: 'Ấp Tây Lân',
    district: 'Xã Bà Điểm',
    city: 'Thành phố Hồ Chí Minh',
  });
  assert.ok(preserved.formattedAddress.startsWith('43/2 Tây Lân'));
  assert.ok(preserved.label.includes('43/2'));

  // 14. Posterior accuracy blending, circular heading wrap-around, fallback speed & stale-fix detection
  const stationaryBlend = smoothGpsCoordinates(
    { lat: 10.7769, lng: 106.7008, accuracyMeters: 12, source: 'coords' },
    { lat: 10.77692, lng: 106.70081, accuracyMeters: 12, speedMetersPerSec: 0 }
  );
  assert.equal(stationaryBlend.accepted, true);
  assert.ok(
    stationaryBlend.accuracyMeters !== null && stationaryBlend.accuracyMeters < 12 && stationaryBlend.accuracyMeters >= 9.5,
    `Expected conservative inverse-variance posterior accuracy between 9.5 and 12, got ${stationaryBlend.accuracyMeters}`
  );

  // Circular heading handles 359° <-> 2° North wrap-around without spinning backward
  assert.equal(computeCircularAngleDiffDeg(359, 2), 3);
  assert.equal(computeCircularAngleDiffDeg(2, 359), -3);
  const smoothedNorth = smoothHeadingDeg(359, 3, 0.5);
  assert.ok(smoothedNorth < 2 || smoothedNorth > 359, `Expected heading near North, got ${smoothedNorth}`);

  // Derived fallback speed when coords.speed is null
  const validSpeed = estimateFallbackSpeedKmh(
    { lat: 10.7769, lng: 106.7008, accuracyMeters: 8, timestampMs: 1000 },
    { lat: 10.7771, lng: 106.7008, accuracyMeters: 8, timestampMs: 3000 } // ~22.2m / 2s ≈ 40 km/h
  );
  assert.ok(validSpeed !== null && validSpeed > 34 && validSpeed < 46, `Expected ~40 km/h, got ${validSpeed}`);
  // Reject noisy stationary drift
  const driftSpeed = estimateFallbackSpeedKmh(
    { lat: 10.7769, lng: 106.7008, accuracyMeters: 15, timestampMs: 1000 },
    { lat: 10.77691, lng: 106.7008, accuracyMeters: 15, timestampMs: 3000 }
  );
  assert.equal(driftSpeed, 0);
  // Reject poor accuracy (>35m)
  assert.equal(
    estimateFallbackSpeedKmh(
      { lat: 10.7769, lng: 106.7008, accuracyMeters: 80, timestampMs: 1000 },
      { lat: 10.7772, lng: 106.7008, accuracyMeters: 80, timestampMs: 3000 }
    ),
    null
  );

  // Stale fix detection (live satellite vs manual/cached/ip-auto)
  assert.equal(
    isGpsFixStale({ lat: 10.77, lng: 106.7, locationSource: 'nominatim', lastFixAtMs: 1000 }, 20_000, 15_000),
    true
  );
  assert.equal(
    isGpsFixStale({ lat: 10.77, lng: 106.7, locationSource: 'nominatim', lastFixAtMs: 10_000 }, 20_000, 15_000),
    false
  );
  assert.equal(
    isGpsFixStale({ lat: 10.77, lng: 106.7, locationSource: 'manual', lastFixAtMs: 1000 }, 99_000, 15_000),
    false
  );

  console.log('✅ Civic Traffic GPS Telemetry tests passed!');
}
