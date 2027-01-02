import assert from 'node:assert/strict';
import {
  analyzeCvFrameOptics,
  applyClassAwareNms,
  buildLabelBreakdown,
  classifyCvLabel,
  classifyTrafficLightColor,
  computeAdaptiveDetectIntervalMs,
  computeBoxIoU,
  computeDualLineSpeedKmh,
  computeRgbaSharpness,
  CV_DEFAULT_SPEED_ZONE,
  CV_MODEL_SPECS,
  CvObjectTracker,
  estimateAutoHorizonY,
  estimateAutoZoneMeters,
  estimateTwoTanHalfVFov,
  estimateVehicleDistanceMeters,
  estimateVehicleMetersPerNorm,
  estimateVehiclePlateRoi,
  findReacquisitionCandidate,
  formatMotionArrow,
  formatSpeedLabelVi,
  hitTestTrackAtPoint,
  isLockableVehicleTrack,
  isPlausibleCvDetection,
  mapVideoBoxToCoverViewport,
  matchesCvFilter,
  MEDIAPIPE_LOCAL_WASM_URL,
  MEDIAPIPE_WASM_CDN,
  normYToGroundMeters,
  normalizeVietnamesePlateText,
  refineRawDetectionsContext,
} from '../src/computerVisionEngine';
import { parseMarkdown } from '../src/utils';

export function runComputerVisionTests() {
  console.log('--- Running Real-Time Computer Vision Engine Tests ---');

  // 1. Vietnamese COCO label & category classification
  assert.deepEqual(classifyCvLabel('motorcycle'), {
    labelVi: 'Xe máy',
    category: 'vehicle',
    colorHex: '#fbbf24',
  });
  assert.equal(classifyCvLabel('person').labelVi, 'Người');
  assert.equal(classifyCvLabel('person').category, 'person');
  assert.equal(classifyCvLabel('traffic light').labelVi, 'Đèn GT');
  assert.equal(classifyCvLabel('traffic light').category, 'traffic');
  assert.equal(classifyCvLabel('cell phone').labelVi, 'Điện thoại');
  assert.equal(classifyCvLabel('cell phone').category, 'object');
  assert.equal(classifyCvLabel('unknown_item').category, 'object');

  // 2. Smart filter modes
  assert.equal(matchesCvFilter('vehicle', 'traffic'), true);
  assert.equal(matchesCvFilter('traffic', 'traffic'), true);
  assert.equal(matchesCvFilter('person', 'traffic'), true);
  assert.equal(matchesCvFilter('object', 'traffic'), false);
  assert.equal(matchesCvFilter('object', 'product'), true);
  assert.equal(matchesCvFilter('vehicle', 'product'), false);
  assert.equal(matchesCvFilter('vehicle', 'all'), true);

  // 3. IoU accuracy
  const boxA = { x: 0.1, y: 0.1, w: 0.2, h: 0.2 };
  const boxB = { x: 0.1, y: 0.1, w: 0.2, h: 0.2 };
  const boxC = { x: 0.6, y: 0.6, w: 0.2, h: 0.2 };
  const boxD = { x: 0.2, y: 0.1, w: 0.2, h: 0.2 };
  assert.ok(Math.abs(computeBoxIoU(boxA, boxB) - 1) < 1e-6);
  assert.equal(computeBoxIoU(boxA, boxC), 0);
  const partialIoU = computeBoxIoU(boxA, boxD); // inter=0.02, union=0.06 => 0.333...
  assert.ok(Math.abs(partialIoU - 1 / 3) < 1e-5);

  // 4. Motion direction arrows
  assert.equal(formatMotionArrow(0.02, 0), '→');
  assert.equal(formatMotionArrow(-0.02, 0), '←');
  assert.equal(formatMotionArrow(0, 0.02), '↓');
  assert.equal(formatMotionArrow(0, -0.02), '↑');
  assert.equal(formatMotionArrow(0.001, 0.001), '');

  // 5. Viewport coordinate mapping (crop + front-camera horizontal mirror)
  const cropNorm = { sx: 0.25, sy: 0, sw: 0.5, sh: 1 };
  const mapped = mapVideoBoxToCoverViewport(
    { x: 0.25, y: 0.2, w: 0.25, h: 0.3 },
    cropNorm,
    1080,
    1920,
    false
  );
  assert.ok(mapped !== null);
  assert.ok(Math.abs(mapped.x - 0) < 1);
  assert.ok(Math.abs(mapped.w - 540) < 1);

  const mirrored = mapVideoBoxToCoverViewport(
    { x: 0.25, y: 0.2, w: 0.25, h: 0.3 },
    cropNorm,
    1080,
    1920,
    true
  );
  assert.ok(mirrored !== null);
  assert.ok(Math.abs(mirrored.x - 540) < 1);

  const offscreen = mapVideoBoxToCoverViewport(
    { x: 0.0, y: 0.1, w: 0.1, h: 0.2 },
    cropNorm,
    1080,
    1920,
    false
  );
  assert.equal(offscreen, null);

  // 6. Temporal IoU + EMA tracker persistence, direction, counts & TTL pruning
  const tracker = new CvObjectTracker(0.28, 0.5, 400);
  const f1 = tracker.update(
    [{ label: 'motorcycle', score: 0.85, box: { x: 0.2, y: 0.3, w: 0.2, h: 0.3 } }],
    1000
  );
  assert.equal(f1.length, 1);
  const id1 = f1[0].id;
  assert.equal(tracker.getCounts().vehicles, 0); // Wait for 2 hits to confirm unique object

  const f2 = tracker.update(
    [{ label: 'motorcycle', score: 0.9, box: { x: 0.24, y: 0.3, w: 0.2, h: 0.3 } }],
    1100
  );
  assert.equal(f2.length, 1);
  assert.equal(f2[0].id, id1); // Same persistent ID
  assert.ok(f2[0].box.x > 0.2 && f2[0].box.x < 0.24); // EMA smoothed
  assert.equal(f2[0].directionArrow, '→');
  assert.equal(tracker.getCounts().vehicles, 1);
  assert.equal(tracker.getCounts().total, 1);

  // Stale pruning after >400ms
  const f3 = tracker.update([], 1600);
  assert.equal(f3.length, 0);
  assert.equal(tracker.getCounts().vehicles, 1); // Session total persists

  tracker.reset();
  assert.equal(tracker.getCounts().total, 0);

  // 7. Optics analyzer (sharpness, highlight clipping, motion, density)
  const w = 32;
  const h = 32;
  const flatGray = new Uint8ClampedArray(w * h * 4);
  const sharpChecker = new Uint8ClampedArray(w * h * 4);
  const whiteOut = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      flatGray[idx] = flatGray[idx + 1] = flatGray[idx + 2] = 128;
      flatGray[idx + 3] = 255;
      const v = (x + y) % 2 === 0 ? 20 : 230;
      sharpChecker[idx] = sharpChecker[idx + 1] = sharpChecker[idx + 2] = v;
      sharpChecker[idx + 3] = 255;
      whiteOut[idx] = whiteOut[idx + 1] = whiteOut[idx + 2] = 255;
      whiteOut[idx + 3] = 255;
    }
  }

  const flatRes = analyzeCvFrameOptics(flatGray, w, h, null, 0);
  const sharpRes = analyzeCvFrameOptics(sharpChecker, w, h, flatRes.gray, 6);
  const whiteRes = analyzeCvFrameOptics(whiteOut, w, h, null, 0);

  assert.ok(sharpRes.optics.sharpnessScore > flatRes.optics.sharpnessScore);
  assert.ok(sharpRes.optics.motionScore > 50);
  assert.equal(sharpRes.optics.densityLabelVi, 'Đông đúc');
  assert.equal(whiteRes.optics.overexposed, true);

  // 8. Class-group-aware NMS (dedupes overlapping same-category, keeps cross-category & disjoint)
  const nmsResult = applyClassAwareNms(
    [
      { label: 'bicycle', score: 0.62, box: { x: 0.2, y: 0.3, w: 0.2, h: 0.3 } },
      { label: 'motorcycle', score: 0.88, box: { x: 0.21, y: 0.3, w: 0.2, h: 0.3 } },
      { label: 'person', score: 0.84, box: { x: 0.2, y: 0.15, w: 0.2, h: 0.35 } },
      { label: 'car', score: 0.79, box: { x: 0.65, y: 0.3, w: 0.25, h: 0.2 } },
    ],
    0.48
  );
  assert.equal(nmsResult.length, 3);
  assert.deepEqual(
    nmsResult.map((d) => d.label),
    ['motorcycle', 'person', 'car']
  );

  // 9. HSV traffic-light color classifier (top=red, middle=yellow, bottom=green, dark=unknown)
  const makeLightCrop = (litBand: 'red' | 'yellow' | 'green' | 'none') => {
    const cw = 12;
    const ch = 30;
    const buf = new Uint8ClampedArray(cw * ch * 4);
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const idx = (y * cw + x) * 4;
        let r = 20;
        let g = 22;
        let b = 26;
        const inCenterX = x >= 3 && x <= 8;
        if (litBand === 'red' && inCenterX && y >= 2 && y <= 8) {
          r = 250; g = 35; b = 30;
        } else if (litBand === 'yellow' && inCenterX && y >= 11 && y <= 18) {
          r = 250; g = 205; b = 20;
        } else if (litBand === 'green' && inCenterX && y >= 21 && y <= 28) {
          r = 30; g = 240; b = 110;
        }
        buf[idx] = r;
        buf[idx + 1] = g;
        buf[idx + 2] = b;
        buf[idx + 3] = 255;
      }
    }
    return { buf, cw, ch };
  };
  const redCrop = makeLightCrop('red');
  const yellowCrop = makeLightCrop('yellow');
  const greenCrop = makeLightCrop('green');
  const darkCrop = makeLightCrop('none');
  assert.equal(classifyTrafficLightColor(redCrop.buf, redCrop.cw, redCrop.ch), 'red');
  assert.equal(classifyTrafficLightColor(yellowCrop.buf, yellowCrop.cw, yellowCrop.ch), 'yellow');
  assert.equal(classifyTrafficLightColor(greenCrop.buf, greenCrop.cw, greenCrop.ch), 'green');
  assert.equal(classifyTrafficLightColor(darkCrop.buf, darkCrop.cw, darkCrop.ch), 'unknown');

  // 10. 2-stage ByteTrack low-confidence rescue & no low-conf phantom spawn
  const btTracker = new CvObjectTracker(0.25, 0.52, 500, 0.58);
  const bt1 = btTracker.update(
    [{ label: 'motorcycle', score: 0.86, box: { x: 0.2, y: 0.2, w: 0.16, h: 0.25 } }],
    100,
    false,
    0.36
  );
  const btId = bt1[0].id;
  // Confirm track on hit 2
  btTracker.update(
    [{ label: 'motorcycle', score: 0.9, box: { x: 0.2, y: 0.2, w: 0.16, h: 0.25 } }],
    200,
    false,
    0.36
  );
  // Frame 3: target drops to low confidence (0.24 < 0.36) + unrelated low-conf noise elsewhere
  const bt3 = btTracker.update(
    [
      { label: 'motorcycle', score: 0.24, box: { x: 0.21, y: 0.2, w: 0.16, h: 0.25 } },
      { label: 'car', score: 0.22, box: { x: 0.72, y: 0.4, w: 0.2, h: 0.2 } },
    ],
    350,
    false,
    0.36
  );
  assert.equal(bt3.length, 1); // Low-conf noise did NOT spawn a phantom track
  assert.equal(bt3[0].id, btId); // Confirmed track was rescued
  assert.equal(bt3[0].hits, 3);
  assert.equal(bt3[0].trail.length, 3);

  // 11. Weighted label voting hysteresis (prevents single-frame label flip)
  const bt4 = btTracker.update(
    [{ label: 'bicycle', score: 0.55, box: { x: 0.21, y: 0.2, w: 0.16, h: 0.25 } }],
    450,
    false,
    0.36
  );
  assert.equal(bt4[0].rawLabel, 'motorcycle');
  assert.equal(bt4[0].labelVi, 'Xe máy');

  // 12. Virtual tripwire directional crossing (forward ↓ and reverse ↑)
  const wireTracker = new CvObjectTracker(0.25, 0.7, 500, 0.58);
  // Forward vehicle crossing down past 0.58 (IoU = 0.333, anchorY 0.54 -> 0.61)
  wireTracker.update(
    [{ label: 'car', score: 0.85, box: { x: 0.1, y: 0.34, w: 0.18, h: 0.2 } }],
    100
  );
  wireTracker.update(
    [{ label: 'car', score: 0.87, box: { x: 0.1, y: 0.44, w: 0.18, h: 0.2 } }],
    200
  );
  // Reverse vehicle crossing up past 0.58 (IoU = 0.333, anchorY 0.64 -> 0.57)
  wireTracker.update(
    [{ label: 'motorcycle', score: 0.85, box: { x: 0.6, y: 0.44, w: 0.16, h: 0.2 } }],
    100
  );
  wireTracker.update(
    [{ label: 'motorcycle', score: 0.88, box: { x: 0.6, y: 0.34, w: 0.16, h: 0.2 } }],
    200
  );
  assert.equal(wireTracker.getCounts().lineCrossForward, 1);
  assert.equal(wireTracker.getCounts().lineCrossReverse, 1);

  // 13. Traffic-light state persistence & label breakdown aggregation/sorting
  const lightTracker = new CvObjectTracker(0.25, 0.5, 500);
  const lt1 = lightTracker.update(
    [
      { label: 'traffic light', score: 0.9, box: { x: 0.45, y: 0.05, w: 0.08, h: 0.18 } },
      { label: 'motorcycle', score: 0.85, box: { x: 0.1, y: 0.5, w: 0.15, h: 0.25 } },
      { label: 'motorcycle', score: 0.82, box: { x: 0.7, y: 0.5, w: 0.15, h: 0.25 } },
    ],
    100
  );
  const signalTrack = lt1.find((t) => t.rawLabel === 'traffic light');
  assert.ok(signalTrack);
  lightTracker.applyTrafficLightState(signalTrack.id, 'red');
  const lt2 = lightTracker.update(
    [
      { label: 'traffic light', score: 0.91, box: { x: 0.45, y: 0.05, w: 0.08, h: 0.18 } },
      { label: 'motorcycle', score: 0.86, box: { x: 0.1, y: 0.5, w: 0.15, h: 0.25 } },
      { label: 'motorcycle', score: 0.83, box: { x: 0.7, y: 0.5, w: 0.15, h: 0.25 } },
    ],
    200
  );
  const updatedSignal = lt2.find((t) => t.id === signalTrack.id);
  assert.equal(updatedSignal?.trafficLightState, 'red');
  assert.equal(updatedSignal?.labelVi, 'Đèn ĐỎ');

  const breakdown = buildLabelBreakdown(lt2);
  assert.equal(breakdown.length, 2);
  assert.deepEqual(
    breakdown.map((b) => ({ labelVi: b.labelVi, count: b.count })),
    [
      { labelVi: 'Xe máy', count: 2 },
      { labelVi: 'Đèn ĐỎ', count: 1 },
    ]
  );

  // 14. Regression guards: official gstatic WASM CDN, local fallback & same-origin Lite2 model proxy
  assert.ok(MEDIAPIPE_WASM_CDN.includes('www.gstatic.com/mediapipe/tasks-vision/'));
  assert.ok(!MEDIAPIPE_WASM_CDN.includes('jsdelivr'));
  assert.equal(MEDIAPIPE_LOCAL_WASM_URL, '/mediapipe/wasm');
  assert.equal(CV_MODEL_SPECS.ultra.url, '/api/cv/model/ultra');
  assert.ok(CV_MODEL_SPECS.balanced.url.startsWith('https://storage.googleapis.com/'));
  assert.ok(CV_MODEL_SPECS.turbo.url.startsWith('https://storage.googleapis.com/'));

  // 15. Markdown timestamp badge preserves full HH:MM:SS clock strings & escapes HTML
  const mdClock = parseMarkdown('Lúc 12:30:07 có xe (00:00 - 00:05) <script>alert(1)</script>');
  assert.ok(mdClock.includes('12:30:07'));
  assert.ok(!mdClock.includes('⏱️ 12:30'));
  assert.ok(mdClock.includes('⏱️ 00:00 - 00:05'));
  assert.ok(!mdClock.includes('<script>'));
  assert.ok(mdClock.includes('&lt;script&gt;'));

  // 16. Perspective ground-plane mapping (farY -> 0m, nearY -> zoneMeters, monotonic & non-linear)
  const zone = { ...CV_DEFAULT_SPEED_ZONE, enabled: true, zoneMeters: 10, farYNorm: 0.42, nearYNorm: 0.74, horizonYNorm: 0.12 };
  assert.ok(Math.abs(normYToGroundMeters(0.42, zone) - 0) < 1e-6);
  assert.ok(Math.abs(normYToGroundMeters(0.74, zone) - 10) < 1e-6);
  const m1 = normYToGroundMeters(0.5, zone);
  const m2 = normYToGroundMeters(0.58, zone);
  const m3 = normYToGroundMeters(0.66, zone);
  assert.ok(0 < m1 && m1 < m2 && m2 < m3 && m3 < 10);
  // Perspective: same pixel step farther away covers MORE ground meters than closer to camera
  assert.ok(m1 - 0 > 10 - m3);

  // 17. Dual-line section speed formula & sanity bounds
  assert.equal(computeDualLineSpeedKmh(10, 1000), 36);
  assert.equal(computeDualLineSpeedKmh(15, 900), 60);
  assert.equal(computeDualLineSpeedKmh(10, 0), null);
  assert.equal(computeDualLineSpeedKmh(-5, 1000), null);
  assert.equal(computeDualLineSpeedKmh(10, 50), null); // 720 km/h rejected as spike
  assert.equal(computeDualLineSpeedKmh(10, 60000), null); // 0.6 km/h rejected as stationary
  assert.equal(formatSpeedLabelVi(36, false, 'dual-line'), '36 km/h ✓');
  assert.equal(formatSpeedLabelVi(62.4, true, 'dual-line'), '62 km/h ! VƯỢT');
  assert.equal(formatSpeedLabelVi(40, false, 'flow'), '40 km/h');
  assert.equal(formatSpeedLabelVi(null), '');

  // 18. CvObjectTracker dual-line speed trap (forward ↓ & reverse ↑), speeding alert & stats
  const spdTracker = new CvObjectTracker(0.15, 1.0, 2500);
  spdTracker.setSpeedConfig({
    enabled: true,
    farYNorm: 0.42,
    nearYNorm: 0.74,
    horizonYNorm: 0.12,
    zoneMeters: 10,
    speedLimitKmh: 50,
    cameraShaking: false,
  });

  // Forward car (↓): 10m from farY=0.42 (t=1000ms) to nearY=0.74 (t=2000ms) => ~36 km/h (safe)
  const sf1 = spdTracker.update(
    [{ label: 'car', score: 0.9, box: { x: 0.1, y: 0.2, w: 0.2, h: 0.18 } }], // anchorY = 0.38
    875
  );
  const carId = sf1[0].id;
  // Crosses farY=0.42 linearly from 0.38@875 -> 0.46@1125 => crossMs = 1000
  spdTracker.update(
    [{ label: 'car', score: 0.9, box: { x: 0.1, y: 0.28, w: 0.2, h: 0.18 } }], // anchorY = 0.46
    1125
  );
  // Moves inside zone (anchorY = 0.58)
  spdTracker.update(
    [{ label: 'car', score: 0.9, box: { x: 0.1, y: 0.4, w: 0.2, h: 0.18 } }],
    1500
  );
  // Moves to 0.70@1875
  spdTracker.update(
    [{ label: 'car', score: 0.9, box: { x: 0.1, y: 0.52, w: 0.2, h: 0.18 } }],
    1875
  );
  // Crosses nearY=0.74 linearly from 0.70@1875 -> 0.78@2125 => crossMs = 2000
  const sf5 = spdTracker.update(
    [{ label: 'car', score: 0.9, box: { x: 0.1, y: 0.6, w: 0.2, h: 0.18 } }],
    2125
  );
  const carTrack = sf5.find((t) => t.id === carId);
  assert.ok(carTrack);
  assert.equal(carTrack.speedSource, 'dual-line');
  assert.equal(carTrack.speedLocked, true);
  assert.equal(carTrack.speedKmh, 36);
  assert.equal(carTrack.isSpeeding, false);

  // Reverse motorcycle (↑): 10m from nearY=0.74 (t=3000ms) to farY=0.42 (t=3600ms) => 60 km/h (SPEEDING > 50!)
  const sr1 = spdTracker.update(
    [{ label: 'motorcycle', score: 0.9, box: { x: 0.62, y: 0.6, w: 0.16, h: 0.18 } }], // anchorY = 0.78
    2925
  );
  const motoSpawn = sr1.find((t) => t.rawLabel === 'motorcycle');
  assert.ok(motoSpawn);
  const motoId = motoSpawn.id;
  // Crosses nearY=0.74 linearly from 0.78@2925 -> 0.70@3075 => crossMs = 3000
  spdTracker.update(
    [{ label: 'motorcycle', score: 0.9, box: { x: 0.62, y: 0.52, w: 0.16, h: 0.18 } }],
    3075
  );
  // Inside zone at 0.58@3300
  spdTracker.update(
    [{ label: 'motorcycle', score: 0.9, box: { x: 0.62, y: 0.4, w: 0.16, h: 0.18 } }],
    3300
  );
  // At 0.46@3525
  spdTracker.update(
    [{ label: 'motorcycle', score: 0.9, box: { x: 0.62, y: 0.28, w: 0.16, h: 0.18 } }],
    3525
  );
  // Crosses farY=0.42 linearly from 0.46@3525 -> 0.38@3675 => crossMs = 3600
  const sr5 = spdTracker.update(
    [{ label: 'motorcycle', score: 0.9, box: { x: 0.62, y: 0.2, w: 0.16, h: 0.18 } }],
    3675
  );
  const motoTrack = sr5.find((t) => t.id === motoId);
  assert.ok(motoTrack);
  assert.equal(motoTrack.speedSource, 'dual-line');
  assert.equal(motoTrack.speedKmh, 60);
  assert.equal(motoTrack.isSpeeding, true);

  const spdCounts = spdTracker.getCounts();
  assert.equal(spdCounts.speedMeasuredCount, 2);
  assert.equal(spdCounts.speedAvgKmh, 48); // (36 + 60) / 2
  assert.equal(spdCounts.maxSpeedKmh, 60);
  assert.equal(spdCounts.speedingCount, 1);

  // 19. Camera-shake rejection freezes speed measurement so hand shake cannot spike km/h
  const shakeTracker = new CvObjectTracker(0.15, 1.0, 2000);
  shakeTracker.setSpeedConfig({
    enabled: true,
    farYNorm: 0.42,
    nearYNorm: 0.74,
    horizonYNorm: 0.12,
    zoneMeters: 10,
    speedLimitKmh: 50,
    cameraShaking: true,
  });
  shakeTracker.update([{ label: 'car', score: 0.9, box: { x: 0.2, y: 0.2, w: 0.2, h: 0.18 } }], 100);
  shakeTracker.update([{ label: 'car', score: 0.9, box: { x: 0.2, y: 0.32, w: 0.2, h: 0.18 } }], 300);
  const shakeOut = shakeTracker.update(
    [{ label: 'car', score: 0.9, box: { x: 0.2, y: 0.58, w: 0.2, h: 0.18 } }],
    500
  );
  assert.equal(shakeOut[0].speedKmh, null);
  assert.equal(shakeTracker.getCounts().maxSpeedKmh, 0);
  assert.equal(shakeTracker.getCounts().speedingCount, 0);

  // 20. reset() clears all speed telemetry counters
  spdTracker.reset();
  const afterReset = spdTracker.getCounts();
  assert.equal(afterReset.speedMeasuredCount, 0);
  assert.equal(afterReset.speedAvgKmh, 0);
  assert.equal(afterReset.maxSpeedKmh, 0);
  assert.equal(afterReset.speedingCount, 0);

  // 21. Vehicle-dimension self-calibration helpers reject tiny / edge-clipped boxes
  const carScale = estimateVehicleMetersPerNorm('car', { x: 0.3, y: 0.4, w: 0.22, h: 0.16 });
  assert.ok(carScale !== null && carScale.metersPerNormX > 5 && carScale.metersPerNormY > 5);
  const clippedScale = estimateVehicleMetersPerNorm('car', { x: 0.0, y: 0.4, w: 0.22, h: 0.16 });
  assert.equal(clippedScale, null);
  const tinyScale = estimateVehicleMetersPerNorm('motorcycle', { x: 0.4, y: 0.4, w: 0.02, h: 0.03 });
  assert.equal(tinyScale, null);
  assert.equal(estimateVehicleMetersPerNorm('person', { x: 0.3, y: 0.3, w: 0.1, h: 0.25 }), null);

  // 22. Median outlier-resistant auto corridor estimation
  const autoEst = estimateAutoZoneMeters(
    [
      { rawLabel: 'car', category: 'vehicle', hits: 3, box: { x: 0.2, y: 0.4, w: 0.18, h: 0.14 } },
      { rawLabel: 'car', category: 'vehicle', hits: 4, box: { x: 0.5, y: 0.42, w: 0.18, h: 0.14 } },
      // Outlier occluded tiny box should not drag median wildly
      { rawLabel: 'bus', category: 'vehicle', hits: 2, box: { x: 0.7, y: 0.4, w: 0.08, h: 0.08 } },
    ],
    CV_DEFAULT_SPEED_ZONE
  );
  assert.ok(autoEst !== null && autoEst >= 4 && autoEst <= 32);

  // 23. Zero-config autoCalibrate mode learns scale after 3+ frames & resets cleanly
  const autoTracker = new CvObjectTracker(0.25, 0.7, 1000);
  autoTracker.setSpeedConfig({ enabled: true, autoCalibrate: true, cameraShaking: false });
  assert.equal(autoTracker.isSpeedAutoCalibrated(), false);
  for (let i = 0; i < 5; i++) {
    autoTracker.update(
      [{ label: 'car', score: 0.9, box: { x: 0.32, y: 0.38 + i * 0.015, w: 0.2, h: 0.14 } }],
      1000 + i * 200
    );
  }
  assert.equal(autoTracker.isSpeedAutoCalibrated(), true);
  assert.ok(autoTracker.getSpeedConfig().zoneMeters >= 2.5 && autoTracker.getSpeedConfig().zoneMeters <= 45);
  autoTracker.reset();
  assert.equal(autoTracker.isSpeedAutoCalibrated(), false);

  // 24. Portrait 9:16 sideways passing car ground-truth accuracy (36 km/h = 10 m/s at Z = 15m)
  const pAspect = 9 / 16;
  const pFov = estimateTwoTanHalfVFov(pAspect); // 1.28
  const carH = 1.52;
  const pBoxH = carH / (15 * pFov);
  const pBoxW = 4.3 / (15 * pFov * pAspect);
  const pTracker = new CvObjectTracker(0.15, 1.0, 2000);
  pTracker.setSpeedConfig({
    enabled: true,
    autoCalibrate: true,
    frameAspect: pAspect,
    cameraShaking: false,
  });
  let pTracks: ReturnType<CvObjectTracker['update']> = [];
  for (let i = 0; i < 6; i++) {
    const tMs = 1000 + i * 100; // 0.5s total
    const distM = i * 1.0; // 10 m/s = 36 km/h
    const dcx = distM / (15 * pFov * pAspect);
    pTracks = pTracker.update(
      [{ label: 'car', score: 0.92, box: { x: 0.05 + dcx, y: 0.5, w: pBoxW, h: pBoxH } }],
      tMs
    );
  }
  assert.ok(pTracks[0].speedKmh !== null);
  assert.ok(
    Math.abs(pTracks[0].speedKmh - 36) < 2.5,
    `Expected portrait sideways car ~36 km/h, got ${pTracks[0].speedKmh}`
  );

  // 25. Landscape 16:9 sideways passing car ground-truth accuracy (50 km/h at Z = 20m)
  const lAspect = 16 / 9;
  const lFov = estimateTwoTanHalfVFov(lAspect); // 0.8
  const lBoxH = carH / (20 * lFov);
  const lBoxW = 4.3 / (20 * lFov * lAspect);
  const lTracker = new CvObjectTracker(0.15, 1.0, 2000);
  lTracker.setSpeedConfig({
    enabled: true,
    autoCalibrate: true,
    frameAspect: lAspect,
    cameraShaking: false,
  });
  let lTracks: ReturnType<CvObjectTracker['update']> = [];
  const targetMps = 50 / 3.6;
  for (let i = 0; i < 6; i++) {
    const tMs = 1000 + i * 100;
    const distM = i * 0.1 * targetMps;
    const dcx = distM / (20 * lFov * lAspect);
    lTracks = lTracker.update(
      [{ label: 'car', score: 0.92, box: { x: 0.05 + dcx, y: 0.45, w: lBoxW, h: lBoxH } }],
      tMs
    );
  }
  assert.ok(lTracks[0].speedKmh !== null);
  assert.ok(
    Math.abs(lTracks[0].speedKmh - 50) < 3.5,
    `Expected landscape sideways car ~50 km/h, got ${lTracks[0].speedKmh}`
  );

  // 26. Exact pinhole horizon OLS recovery from flat-road vehicle heights
  const trueHorizon = 0.28;
  const kSlope = 0.34;
  const hSamples = [0.38, 0.46, 0.54, 0.64, 0.74, 0.82].map((anchorY) => ({
    anchorY,
    normHeightPerMeter: kSlope * (anchorY - trueHorizon),
  }));
  const recoveredH = estimateAutoHorizonY(hSamples, 0.36);
  assert.ok(recoveredH !== null && Math.abs(recoveredH - trueHorizon) < 0.01);

  // 27. Head-on approaching car on flat road matches exact pinhole zoneMeters across depths
  const camH = 1.6;
  const zFarCheck = 18;
  const zNearCheck = 9;
  const fY = 0.42;
  const nY = 0.74;
  const anchorAt = (z: number) => trueHorizon + camH / (z * pFov);
  const bhAt = (z: number) => carH / (z * pFov);
  const a1 = anchorAt(zFarCheck);
  const h1 = bhAt(zFarCheck);
  const a2 = anchorAt(zNearCheck);
  const h2 = bhAt(zNearCheck);
  const zEst1 = estimateAutoZoneMeters(
    [{ rawLabel: 'car', category: 'vehicle', hits: 3, box: { x: 0.4, y: a1 - h1, w: 0.14, h: h1 } }],
    { farYNorm: fY, nearYNorm: nY, horizonYNorm: trueHorizon, frameAspect: pAspect }
  );
  const zEst2 = estimateAutoZoneMeters(
    [{ rawLabel: 'car', category: 'vehicle', hits: 3, box: { x: 0.4, y: a2 - h2, w: 0.22, h: h2 } }],
    { farYNorm: fY, nearYNorm: nY, horizonYNorm: trueHorizon, frameAspect: pAspect }
  );
  // Same road viewed at 9m vs 18m must yield virtually IDENTICAL calibrated zoneMeters!
  assert.ok(zEst1 !== null && zEst2 !== null);
  assert.ok(
    Math.abs(zEst1 - zEst2) <= 0.2,
    `Depth-invariant zoneMeters mismatch: ${zEst1} vs ${zEst2}`
  );

  // 28. Parked car jitter yields null (no fake km/h) & stopped vehicle decays cleanly
  const parkTracker = new CvObjectTracker(0.2, 0.8, 2000);
  parkTracker.setSpeedConfig({ enabled: true, autoCalibrate: true, frameAspect: lAspect });
  let pRes: ReturnType<CvObjectTracker['update']> = [];
  for (let i = 0; i < 8; i++) {
    const jitter = i % 2 === 0 ? 0.001 : -0.001;
    pRes = parkTracker.update(
      [{ label: 'car', score: 0.9, box: { x: 0.35 + jitter, y: 0.45, w: lBoxW, h: lBoxH } }],
      1000 + i * 100
    );
  }
  assert.equal(pRes[0].speedKmh, null);

  // 29. Upper-background camera-shake immunity vs real ego-motion
  const bgW = 64;
  const bgH = 64;
  const baseRgba = new Uint8ClampedArray(bgW * bgH * 4);
  for (let i = 0; i < bgW * bgH; i++) {
    const p = i * 4;
    baseRgba[p] = 120;
    baseRgba[p + 1] = 120;
    baseRgba[p + 2] = 120;
    baseRgba[p + 3] = 255;
  }
  const initOptics = analyzeCvFrameOptics(baseRgba, bgW, bgH, null, 2);

  // Heavy traffic motion ONLY in lower 60% of frame (upper 34% background static)
  const lowerTrafficRgba = new Uint8ClampedArray(baseRgba);
  for (let row = Math.floor(bgH * 0.4); row < bgH; row++) {
    for (let col = 0; col < bgW; col++) {
      const p = (row * bgW + col) * 4;
      lowerTrafficRgba[p] = 240;
      lowerTrafficRgba[p + 1] = 240;
      lowerTrafficRgba[p + 2] = 240;
    }
  }
  const trafficFrame = analyzeCvFrameOptics(lowerTrafficRgba, bgW, bgH, initOptics.gray, 6);
  assert.ok(
    trafficFrame.optics.motionScore > 65,
    `Expected high global motionScore during rush-hour traffic, got ${trafficFrame.optics.motionScore}`
  );
  assert.equal(
    trafficFrame.optics.isCameraShaking,
    false,
    'Static upper background must NOT trigger camera shake lock during heavy traffic'
  );

  // Real camera shake shifting upper 34% background band
  const shakeRgba = new Uint8ClampedArray(baseRgba);
  for (let row = 0; row < Math.ceil(bgH * 0.4); row++) {
    for (let col = 0; col < bgW; col++) {
      const p = (row * bgW + col) * 4;
      shakeRgba[p] = 230;
      shakeRgba[p + 1] = 230;
      shakeRgba[p + 2] = 230;
    }
  }
  const shakeFrame = analyzeCvFrameOptics(shakeRgba, bgW, bgH, initOptics.gray, 2);
  assert.equal(
    shakeFrame.optics.isCameraShaking,
    true,
    'Large upper-background shift must trigger camera shake lock'
  );

  // 30. Frame-stall gap (> 800 ms) clears stale speed samples & zone entry cleanly
  const stallTracker = new CvObjectTracker(0.2, 0.8, 2500);
  stallTracker.setSpeedConfig({ enabled: true, autoCalibrate: false, farYNorm: 0.4, nearYNorm: 0.75, zoneMeters: 10, frameAspect: lAspect });
  let stallRes: ReturnType<CvObjectTracker['update']> = [];
  for (let i = 0; i < 4; i++) {
    stallRes = stallTracker.update(
      [{ label: 'car', score: 0.92, box: { x: 0.3 + i * 0.015, y: 0.38, w: lBoxW, h: lBoxH } }],
      1000 + i * 100
    );
  }
  // Simulate a 1200ms frame stall while car jumps slightly
  stallRes = stallTracker.update(
    [{ label: 'car', score: 0.92, box: { x: 0.38, y: 0.38, w: lBoxW, h: lBoxH } }],
    2500
  );
  assert.equal(stallRes[0].speedSamples.length, 1, 'Samples older than 800ms gap must be cleared');
  assert.equal(stallRes[0].zoneEnterMs, null, 'Zone entry across a stall gap must be reset');

  // 31. Occlusion / ID-swap residual gate rejects sudden box jump without spiking speed
  const occTracker = new CvObjectTracker(0.1, 0.65, 2000);
  occTracker.setSpeedConfig({ enabled: true, autoCalibrate: true, frameAspect: lAspect });
  let occRes: ReturnType<CvObjectTracker['update']> = [];
  for (let i = 0; i < 5; i++) {
    const dcx = (i * 0.1 * (36 / 3.6)) / (20 * lFov * lAspect);
    occRes = occTracker.update(
      [{ label: 'car', score: 0.92, box: { x: 0.1 + dcx, y: 0.45, w: lBoxW, h: lBoxH } }],
      1000 + i * 100
    );
  }
  const steadySpeed = occRes[0].speedKmh;
  assert.ok(steadySpeed !== null && steadySpeed > 25 && steadySpeed < 50, `Expected steady ~36 km/h, got ${steadySpeed}`);
  // Inject a sudden lateral box jump (overlapping enough to match IoU >= 0.1, >1.35m innovation)
  occRes = occTracker.update(
    [{ label: 'car', score: 0.92, box: { x: 0.36, y: 0.45, w: lBoxW, h: lBoxH } }],
    1500
  );
  assert.ok(
    occRes[0].speedSamples.length <= 2,
    `Expected OLS residual/innovation gate to trim corrupted window, got ${occRes[0].speedSamples.length} samples`
  );
  assert.equal(occRes[0].speedKmh, steadySpeed, 'Corrupted jump frame must not overwrite steady speed with a spike');

  // 32. Auto-calibrate cross-validated fusion rejects extreme dual-line outlier vs steady flow & verifies confidence
  const fuseTracker = new CvObjectTracker(0.1, 0.7, 2000);
  fuseTracker.setSpeedConfig({
    enabled: true,
    autoCalibrate: true,
    farYNorm: 0.42,
    nearYNorm: 0.62,
    zoneMeters: 18,
    frameAspect: pAspect,
  });
  let fRes: ReturnType<CvObjectTracker['update']> = [];
  // Build steady slow flow (~10 m/s) while crossing near line; force farY crossing artificially fast
  for (let i = 0; i < 6; i++) {
    const tMs = 1000 + i * 100;
    const dcx = (i * 0.1 * (36 / 3.6)) / (20 * pFov * pAspect);
    fRes = fuseTracker.update(
      [{ label: 'car', score: 0.92, box: { x: 0.25 + dcx, y: 0.33, w: 0.12, h: 0.14 } }],
      tMs
    );
  }
  const flowBeforeCross = fRes[0].speedKmh;
  assert.ok(flowBeforeCross !== null && fRes[0].speedConfidence >= 40);
  // Enter farY at t=1600, then jump instantaneously across nearY at t=1700 (implies impossibly high dual-line speed > 2.6× flow)
  fRes = fuseTracker.update(
    [{ label: 'car', score: 0.92, box: { x: 0.38, y: 0.40, w: 0.12, h: 0.14 } }],
    1600
  );
  fRes = fuseTracker.update(
    [{ label: 'car', score: 0.92, box: { x: 0.42, y: 0.56, w: 0.12, h: 0.14 } }],
    1700
  );
  assert.equal(
    fRes[0].speedLocked,
    false,
    'Extreme dual-line outlier vs steady flow must be rejected in auto-calibrate mode'
  );

  // 33. Geometric sanity filter rejects micro-noise, flat pancake traffic lights & full-frame hallucinations
  assert.equal(
    isPlausibleCvDetection({ label: 'car', score: 0.6, box: { x: 0.1, y: 0.1, w: 0.01, h: 0.01 } }),
    false
  );
  assert.equal(
    isPlausibleCvDetection({ label: 'traffic light', score: 0.7, box: { x: 0.2, y: 0.2, w: 0.5, h: 0.08 } }),
    false
  );
  assert.equal(
    isPlausibleCvDetection({ label: 'bus', score: 0.45, box: { x: 0.02, y: 0.02, w: 0.96, h: 0.96 } }),
    false
  );
  assert.equal(
    isPlausibleCvDetection({ label: 'motorcycle', score: 0.78, box: { x: 0.3, y: 0.4, w: 0.18, h: 0.26 } }),
    true
  );
  assert.equal(
    isPlausibleCvDetection(
      { label: 'bicycle', score: 0.29, box: { x: 0.3, y: 0.4, w: 0.18, h: 0.26 } },
      { secondBestLabel: 'motorcycle', secondBestScore: 0.27 }
    ),
    false
  );

  // 34. Cross-category suppression removes traffic-light clock/phone false positives & prefers motorcycle in traffic mode
  const refined = refineRawDetectionsContext(
    [
      { label: 'traffic light', score: 0.62, box: { x: 0.4, y: 0.1, w: 0.08, h: 0.16 } },
      { label: 'clock', score: 0.68, box: { x: 0.4, y: 0.1, w: 0.08, h: 0.16 } },
      { label: 'bicycle', score: 0.61, box: { x: 0.2, y: 0.5, w: 0.18, h: 0.24 } },
      { label: 'motorcycle', score: 0.54, box: { x: 0.2, y: 0.5, w: 0.18, h: 0.24 } },
    ],
    { filterMode: 'traffic', frameAspect: 1 }
  );
  assert.equal(refined.some((d) => d.label === 'clock'), false);
  const nmsAfterRefine = applyClassAwareNms(refined, 0.48, 16);
  assert.equal(
    nmsAfterRefine.find((d) => d.label === 'motorcycle')?.score,
    0.54,
    'Motorcycle must survive over lower-priority overlapping bicycle in traffic mode'
  );
  assert.equal(nmsAfterRefine.some((d) => d.label === 'bicycle'), false);

  // 35. License plate ROI, hit-test tap-to-lock, VN plate normalization & sharpness scoring
  const motoBox = { x: 0.3, y: 0.4, w: 0.2, h: 0.3 };
  const motoRoi = estimateVehiclePlateRoi('motorcycle', motoBox);
  assert.ok(motoRoi.x > motoBox.x && motoRoi.y > motoBox.y + motoBox.h * 0.45);
  assert.ok(motoRoi.w < motoBox.w && motoRoi.h < motoBox.h);

  const lockTracker = new CvObjectTracker(0.28, 0.5, 600);
  lockTracker.update([{ label: 'car', score: 0.9, box: { x: 0.2, y: 0.3, w: 0.35, h: 0.3 } }], 100);
  const lockTracks = lockTracker.update(
    [{ label: 'car', score: 0.91, box: { x: 0.2, y: 0.3, w: 0.35, h: 0.3 } }],
    200
  );
  assert.equal(isLockableVehicleTrack(lockTracks[0]), true);
  const hit = hitTestTrackAtPoint(
    { xPct: 0.38, yPct: 0.45 },
    lockTracks,
    { sx: 0, sy: 0, sw: 1, sh: 1 },
    { mirrorX: false }
  );
  assert.equal(hit?.id, lockTracks[0].id);
  const miss = hitTestTrackAtPoint(
    { xPct: 0.9, yPct: 0.9 },
    lockTracks,
    { sx: 0, sy: 0, sw: 1, sh: 1 },
    { mirrorX: false }
  );
  assert.equal(miss, null);

  assert.equal(normalizeVietnamesePlateText('59A1 12345'), '59-A1 123.45');
  assert.equal(normalizeVietnamesePlateText('30h-123.45'), '30H-123.45');
  assert.equal(normalizeVietnamesePlateText('51K99988'), '51K-999.88');
  assert.equal(normalizeVietnamesePlateText('???'), '');
  assert.equal(normalizeVietnamesePlateText('ABCDEF'), '');

  assert.ok(computeRgbaSharpness(sharpChecker, w, h) > computeRgbaSharpness(flatGray, w, h));

  // 36. Digital zoom compensation, pinhole distance, Theil-Sen robustness & rearmTrackSpeed
  const baseFov = estimateTwoTanHalfVFov(9 / 16, 1);
  const zoomedFov = estimateTwoTanHalfVFov(9 / 16, 2);
  assert.ok(Math.abs(zoomedFov - baseFov / 2) < 1e-6);

  const carBox = { x: 0.3, y: 0.4, w: 0.2, h: 0.12 };
  const dist1x = estimateVehicleDistanceMeters('car', carBox, 9 / 16, 1);
  const dist2x = estimateVehicleDistanceMeters('car', carBox, 9 / 16, 2);
  assert.ok(dist1x !== null && dist2x !== null && Math.abs(dist2x - dist1x * 2) < 0.2);

  const rearmTracker = new CvObjectTracker(0.1, 0.7, 2000);
  rearmTracker.setSpeedConfig({
    enabled: true,
    autoCalibrate: false,
    zoneMeters: 15,
    farYNorm: 0.4,
    nearYNorm: 0.7,
    speedLimitKmh: 50,
    frameAspect: 9 / 16,
    digitalZoom: 1,
  });
  rearmTracker.update([{ label: 'car', score: 0.9, box: { x: 0.35, y: 0.22, w: 0.18, h: 0.14 } }], 0);
  rearmTracker.update([{ label: 'car', score: 0.9, box: { x: 0.35, y: 0.28, w: 0.18, h: 0.14 } }], 400); // anchorY crosses 0.4
  rearmTracker.update([{ label: 'car', score: 0.9, box: { x: 0.35, y: 0.38, w: 0.18, h: 0.14 } }], 900);
  rearmTracker.update([{ label: 'car', score: 0.9, box: { x: 0.35, y: 0.48, w: 0.18, h: 0.14 } }], 1400);
  const afterCross = rearmTracker.update(
    [{ label: 'car', score: 0.9, box: { x: 0.35, y: 0.62, w: 0.18, h: 0.14 } }],
    1900
  ); // anchorY crosses 0.7
  assert.equal(afterCross[0].speedLocked, true);
  assert.ok(afterCross[0].speedErrorMarginKmh !== null && afterCross[0].speedErrorMarginKmh <= 3);
  assert.ok(afterCross[0].distanceMeters !== null && afterCross[0].distanceMeters > 0);
  assert.equal(rearmTracker.rearmTrackSpeed(afterCross[0].id), true);
  assert.equal(afterCross[0].speedLocked, false);
  assert.equal(afterCross[0].speedKmh, null);

  // 37. Locked-vehicle occlusion coasting, adaptive detection interval & smart re-acquisition
  const coastTracker = new CvObjectTracker(0.25, 0.5, 550);
  const ct1 = coastTracker.update(
    [
      { label: 'car', score: 0.92, box: { x: 0.2, y: 0.4, w: 0.2, h: 0.16 } },
      { label: 'motorcycle', score: 0.88, box: { x: 0.65, y: 0.45, w: 0.14, h: 0.2 } },
    ],
    100
  );
  const lockedCarId = ct1.find((t) => t.rawLabel === 'car')!.id;
  coastTracker.update(
    [
      { label: 'car', score: 0.92, box: { x: 0.22, y: 0.4, w: 0.2, h: 0.16 } },
      { label: 'motorcycle', score: 0.88, box: { x: 0.66, y: 0.45, w: 0.14, h: 0.2 } },
    ],
    200,
    false,
    0.34,
    { lockedTrackId: lockedCarId }
  );
  // At 900ms (700ms after last seen > 550ms regular TTL, <= 1150ms locked grace), locked car stays alive coasting while unlocked moto is pruned
  const ctCoast = coastTracker.update([], 900, false, 0.34, { lockedTrackId: lockedCarId });
  assert.equal(ctCoast.length, 1);
  assert.equal(ctCoast[0].id, lockedCarId);
  assert.equal(ctCoast[0].coasting, true);
  // After exceeding 1150ms grace, locked car is cleanly pruned
  const ctDropped = coastTracker.update([], 1500, false, 0.34, { lockedTrackId: lockedCarId });
  assert.equal(ctDropped.length, 0);

  // Adaptive detect interval backs off on slow devices and tightens on fast ones
  const slowerMs = computeAdaptiveDetectIntervalMs(80, 95, 'ultra', true);
  const fasterMs = computeAdaptiveDetectIntervalMs(150, 20, 'ultra', false);
  assert.ok(slowerMs > 80 && slowerMs <= 220, `Expected backoff > 80ms, got ${slowerMs}`);
  assert.ok(fasterMs < 150 && fasterMs >= 42, `Expected ramp-up < 150ms, got ${fasterMs}`);

  // Smart re-acquisition picks nearby matching vehicle & rejects stale or distant ones
  const reAcqTracker = new CvObjectTracker(0.25, 0.5, 600);
  reAcqTracker.update([{ label: 'car', score: 0.9, box: { x: 0.25, y: 0.4, w: 0.2, h: 0.16 } }], 2000);
  const reAcqTracks = reAcqTracker.update(
    [
      { label: 'car', score: 0.91, box: { x: 0.26, y: 0.41, w: 0.2, h: 0.16 } },
      { label: 'car', score: 0.91, box: { x: 0.72, y: 0.41, w: 0.2, h: 0.16 } },
    ],
    2100
  );
  const recovered = findReacquisitionCandidate(
    reAcqTracks,
    { category: 'vehicle', rawLabel: 'car', cx: 0.34, cy: 0.48, w: 0.2, h: 0.16, lastSeenMs: 1500 },
    2100
  );
  assert.ok(recovered !== null && recovered.box.x < 0.4);
  const tooOld = findReacquisitionCandidate(
    reAcqTracks,
    { category: 'vehicle', rawLabel: 'car', cx: 0.34, cy: 0.48, w: 0.2, h: 0.16, lastSeenMs: 100 },
    2100
  );
  assert.equal(tooOld, null);

  console.log('✅ Real-Time Computer Vision Engine tests passed!');
}
