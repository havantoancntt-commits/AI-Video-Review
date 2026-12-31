import assert from 'node:assert/strict';
import type { CvTrackedObject } from '../src/computerVisionEngine';
import {
  buildHighlightCopyText,
  buildHighlightFilename,
  shouldAutoEnableSmartHighlight,
  SmartHighlightDetector,
} from '../src/smartHighlightEngine';

function makeTrack(overrides: Partial<CvTrackedObject> & { id: number }): CvTrackedObject {
  return {
    rawLabel: 'car',
    labelVi: 'Ô tô',
    category: 'vehicle',
    colorHex: '#38bdf8',
    score: 0.9,
    box: { x: 0.2, y: 0.4, w: 0.14, h: 0.16 },
    vx: 0,
    vy: 0,
    directionArrow: '',
    lastSeenMs: 1000,
    hits: 6,
    counted: true,
    labelVotes: { car: 5 },
    trail: [],
    prevAnchorY: 0.56,
    crossedTripwire: false,
    speedKmh: 35,
    speedPeakKmh: 35,
    speedSource: 'flow',
    speedSamples: [],
    zoneEnterY: null,
    zoneEnterMs: null,
    isSpeeding: false,
    speedLocked: false,
    speedConfidence: 82,
    ...overrides,
  };
}

export function runSmartHighlightTests() {
  console.log('--- Running Smart Highlight Buffer Engine Tests ---');

  // 1. Auto-enable policy
  assert.equal(shouldAutoEnableSmartHighlight('civic'), true);
  assert.equal(shouldAutoEnableSmartHighlight('product'), false);

  // 2. Confidence-gated speeding event & camera shake lock
  const det = new SmartHighlightDetector({
    enabled: true,
    speedLimitKmh: 50,
    globalCooldownMs: 5000,
    trackCooldownMs: 12000,
    frameAspect: 9 / 16,
  });

  // Low-confidence speeding must NOT trigger
  const lowConf = makeTrack({ id: 1, isSpeeding: true, speedKmh: 72, speedConfidence: 48 });
  assert.equal(det.evaluate([lowConf], 1000, false), null);

  // Camera shake must block trigger
  const highConf = makeTrack({ id: 1, isSpeeding: true, speedKmh: 72, speedConfidence: 88 });
  assert.equal(det.evaluate([highConf], 1200, true), null);

  // High-confidence speeding triggers cleanly
  const evSpeed = det.evaluate([highConf], 1500, false);
  assert.ok(evSpeed !== null && evSpeed.type === 'speeding');
  assert.equal(evSpeed.speedKmh, 72);
  assert.ok(evSpeed.detailVi.includes('72/50'));

  // 3. Global & per-track cooldown prevents duplicate spam
  assert.equal(det.evaluate([makeTrack({ id: 2, isSpeeding: true, speedKmh: 80, speedConfidence: 90 })], 3000, false), null);
  assert.equal(det.evaluate([highConf], 8000, false), null); // still within track cooldown (12s)
  const evAfter = det.evaluate([makeTrack({ id: 2, isSpeeding: true, speedKmh: 80, speedConfidence: 90 })], 8000, false);
  assert.ok(evAfter !== null && evAfter.type === 'speeding' && evAfter.trackIds[0] === 2);

  // 4. Near-miss closing conflict detection (and ignoring parked/diverging pairs)
  const nmDet = new SmartHighlightDetector({
    enabled: true,
    globalCooldownMs: 5000,
    trackCooldownMs: 12000,
    frameAspect: 16 / 9,
  });
  // Stationary parked cars side-by-side -> NO alert
  const parkedA = makeTrack({ id: 10, box: { x: 0.3, y: 0.5, w: 0.12, h: 0.12 }, vx: 0, vy: 0, speedKmh: 0 });
  const parkedB = makeTrack({ id: 11, box: { x: 0.42, y: 0.5, w: 0.12, h: 0.12 }, vx: 0, vy: 0, speedKmh: 0 });
  assert.equal(nmDet.evaluate([parkedA, parkedB], 1000, false), null);

  // Fast moving vehicle closing directly onto a pedestrian -> high-priority near_miss
  const fastCar = makeTrack({
    id: 12,
    box: { x: 0.35, y: 0.48, w: 0.14, h: 0.16 },
    vx: 0.03,
    vy: 0,
    speedKmh: 42,
    isSpeeding: true,
    speedConfidence: 88,
  });
  const crossingPerson = makeTrack({
    id: 13,
    rawLabel: 'person',
    labelVi: 'Người',
    category: 'person',
    box: { x: 0.48, y: 0.5, w: 0.06, h: 0.14 },
    vx: -0.008,
    vy: 0,
    speedKmh: null,
  });
  const evNm = nmDet.evaluate([fastCar, crossingPerson], 2000, false);
  assert.ok(evNm !== null && evNm.type === 'near_miss', 'Expected near_miss to outrank speeding');
  assert.equal(evNm.severity, 'high');

  // 5. Diverging cars close together -> NO alert
  nmDet.reset();
  const divA = makeTrack({ id: 14, box: { x: 0.35, y: 0.5, w: 0.12, h: 0.12 }, vx: -0.025, vy: 0, speedKmh: 30 });
  const divB = makeTrack({ id: 15, box: { x: 0.46, y: 0.5, w: 0.12, h: 0.12 }, vx: 0.025, vy: 0, speedKmh: 30 });
  assert.equal(nmDet.evaluate([divA, divB], 3000, false), null);

  // 6. Wrong-way detection learns left/right sides independently (two-way road safe!)
  const wwDet = new SmartHighlightDetector({
    enabled: true,
    globalCooldownMs: 5000,
    trackCooldownMs: 12000,
    frameAspect: 9 / 16,
  });
  // Train left lane (< 0.5) moving DOWN (+vy) with 6 vehicles
  const leftFlow = Array.from({ length: 6 }, (_, i) =>
    makeTrack({ id: 100 + i, box: { x: 0.14 + (i % 2) * 0.16, y: 0.12 + i * 0.12, w: 0.1, h: 0.1 }, vy: 0.025, speedKmh: 32 })
  );
  // Train right lane (>= 0.5) moving UP (-vy) with 6 vehicles
  const rightFlow = Array.from({ length: 6 }, (_, i) =>
    makeTrack({ id: 200 + i, box: { x: 0.58 + (i % 2) * 0.16, y: 0.12 + i * 0.12, w: 0.1, h: 0.1 }, vy: -0.025, speedKmh: 34 })
  );
  assert.equal(wwDet.evaluate([...leftFlow, ...rightFlow], 1000, false), null);

  // A normal car going UP on right lane must NOT trigger wrong-way
  const normalRight = makeTrack({ id: 299, box: { x: 0.68, y: 0.45, w: 0.1, h: 0.12 }, vy: -0.028, speedKmh: 35 });
  assert.equal(wwDet.evaluate([normalRight], 2000, false), null);
  assert.equal(wwDet.evaluate([normalRight], 2200, false), null);

  // A wrong-way motorbike going UP on LEFT lane triggers after 2 consecutive frames
  const rogueLeft = makeTrack({
    id: 300,
    rawLabel: 'motorcycle',
    labelVi: 'Xe máy',
    box: { x: 0.22, y: 0.55, w: 0.08, h: 0.12 },
    vy: -0.026,
    speedKmh: 28,
  });
  assert.equal(wwDet.evaluate([rogueLeft], 3000, false), null); // 1st frame builds streak
  const evWw = wwDet.evaluate([rogueLeft], 3200, false); // 2nd consecutive frame confirms
  assert.ok(evWw !== null && evWw.type === 'wrong_way');
  assert.equal(evWw.objectLabelVi, 'Xe máy');

  // 7. Filename & copy-text builders
  const fn = buildHighlightFilename('speeding', 3, 'mp4', Date.UTC(2026, 11, 30, 8, 15, 20));
  assert.ok(fn.startsWith('khoanh-khac-vuot-toc-do-') && fn.endsWith('-03.mp4'));
  const txt = buildHighlightCopyText(
    {
      eventType: 'speeding',
      labelVi: 'Vượt tốc độ',
      detailVi: 'Xe máy · 72/50 km/h',
      severity: 'high',
      speedKmh: 72,
      speedLimitKmh: 50,
      trackIds: [1],
      preRollSec: 5,
      postRollSec: 3.5,
      capturedAtMs: Date.now(),
    },
    { address: 'Nguyễn Huệ, Q.1, TP.HCM', lat: 10.7745, lng: 106.7034 }
  );
  assert.ok(txt.includes('KHOẢNH KHẮC AI') && txt.includes('72 km/h') && txt.includes('Nguyễn Huệ'));

  console.log('✅ Smart Highlight Buffer Engine tests passed!');
}
