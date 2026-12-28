import assert from 'node:assert/strict';
import {
  analyzeCvFrameOptics,
  applyClassAwareNms,
  buildLabelBreakdown,
  classifyCvLabel,
  classifyTrafficLightColor,
  computeBoxIoU,
  CV_MODEL_SPECS,
  CvObjectTracker,
  formatMotionArrow,
  mapVideoBoxToCoverViewport,
  matchesCvFilter,
  MEDIAPIPE_LOCAL_WASM_URL,
  MEDIAPIPE_WASM_CDN,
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

  console.log('✅ Real-Time Computer Vision Engine tests passed!');
}
