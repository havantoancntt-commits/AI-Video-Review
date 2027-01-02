import assert from 'node:assert/strict';
import {
  analyzeFrameLuminanceFromRgba,
  analyzeLiveFrameMotionAndComposition,
  buildAutoDirectorShotTimeline,
  buildCanvasFilterCss,
  buildLensSwitchConstraintPlan,
  buildRecordedClipFilename,
  buildSmartShootingChecklist,
  CINEMA_LOOK_PRESETS,
  classifyCameraDevices,
  computeAspectCropRect,
  computeAutoExposureCorrection,
  computeGuideShotCountdown,
  computeHorizonLevelStatus,
  computeTeleprompterScrollRatePxPerSec,
  describeMediaPermissionError,
  describeSmartZoomZone,
  easeInOutCubicZoom,
  estimateSpeechDurationSec,
  evaluateCameraAngleGuidance,
  evaluateSilenceAutoStopFrame,
  evaluateVoiceTriggerFrame,
  extractCompactLumaGrid,
  formatRecordingClock,
  getCameraVectorLabelVi,
  getCinemaLookPreset,
  getReviewModeGuideTitleVi,
  getSmartCameraDirections,
  inspectHardwareCameraCapabilities,
  parseCameraMovementGuide,
  pickBestDeviceForLens,
  resolveActiveAutoDirectorShot,
  resolveCanvasCaptureResolution,
  selectCameraRecorderMimeType,
} from '../src/liveCameraEngine';
import { validateBase64FileSignature } from '../server/securityAndModeUtils';

function buildSolidRgba(width: number, height: number, r: number, g: number, b: number): Uint8Array {
  const buf = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const o = i * 4;
    buf[o] = r;
    buf[o + 1] = g;
    buf[o + 2] = b;
    buf[o + 3] = 255;
  }
  return buf;
}

export function runLiveCameraTests() {
  console.log('🧪 [TEST SUITE 11] Live Camera Studio Engine (Codec, Luminance, 9:16 Crop, Front/Back Lens Switcher & Security)...');

  // 1. Recorder Codec Priority
  const mp4Pref = selectCameraRecorderMimeType((m) => m.includes('mp4'));
  assert.equal(mp4Pref.ext, 'mp4');
  assert.ok(mp4Pref.mimeType.includes('mp4'));

  const vp9Pref = selectCameraRecorderMimeType((m) => m === 'video/webm;codecs=vp9,opus');
  assert.equal(vp9Pref.ext, 'webm');
  assert.equal(vp9Pref.mimeType, 'video/webm;codecs=vp9,opus');

  const defaultPref = selectCameraRecorderMimeType(() => false);
  assert.equal(defaultPref.ext, 'webm');

  // 2. Real RGBA Luminance Telemetry
  const optimalFrame = buildSolidRgba(16, 16, 130, 130, 130);
  const optimal = analyzeFrameLuminanceFromRgba(optimalFrame, 16, 16);
  assert.equal(optimal.status, 'OPTIMAL');
  assert.ok(optimal.avgLuma >= 120 && optimal.avgLuma <= 140);

  const darkFrame = buildSolidRgba(16, 16, 18, 18, 18);
  const lowLight = analyzeFrameLuminanceFromRgba(darkFrame, 16, 16);
  assert.equal(lowLight.status, 'LOW_LIGHT');

  const brightFrame = buildSolidRgba(16, 16, 248, 248, 248);
  const clipped = analyzeFrameLuminanceFromRgba(brightFrame, 16, 16);
  assert.equal(clipped.status, 'HARSH_HIGHLIGHT');

  const backlitFrame = buildSolidRgba(20, 20, 220, 220, 220);
  for (let y = 5; y <= 15; y++) {
    for (let x = 6; x <= 14; x++) {
      const o = (y * 20 + x) * 4;
      backlitFrame[o] = 35;
      backlitFrame[o + 1] = 35;
      backlitFrame[o + 2] = 35;
    }
  }
  const backlit = analyzeFrameLuminanceFromRgba(backlitFrame, 20, 20);
  assert.equal(backlit.status, 'BACKLIT');
  assert.ok(backlit.centerDelta <= -42);

  // 3. Aspect Crop Rect (16:9 webcam -> 9:16 TikTok vertical output + digital zoom)
  const crop9x16 = computeAspectCropRect(1280, 720, 720, 1280, 1);
  assert.equal(crop9x16.sy, 0);
  assert.equal(crop9x16.sh, 720);
  assert.equal(crop9x16.sw, 405);
  assert.ok(crop9x16.sx > 0);

  const crop9x16Zoom2x = computeAspectCropRect(1280, 720, 720, 1280, 2);
  assert.equal(crop9x16Zoom2x.sh, 360);
  assert.equal(crop9x16Zoom2x.sw, 203);
  assert.ok(crop9x16Zoom2x.sx > crop9x16.sx);
  assert.ok(crop9x16Zoom2x.sy > 0);

  const crop16x9 = computeAspectCropRect(720, 1280, 1280, 720);
  assert.equal(crop16x9.sx, 0);
  assert.equal(crop16x9.sw, 720);
  assert.equal(crop16x9.sh, 405);
  assert.ok(crop16x9.sy > 0);

  // 4. Adaptive Full HD / Mobile Smooth 720p Capture Resolution + Shader Fast-Path
  assert.deepEqual(resolveCanvasCaptureResolution(1920, 1080, '9:16', false), {
    width: 1080,
    height: 1920,
  });
  assert.deepEqual(resolveCanvasCaptureResolution(1920, 1080, '9:16', true), {
    width: 720,
    height: 1280,
  });
  assert.deepEqual(resolveCanvasCaptureResolution(1280, 720, '9:16'), {
    width: 720,
    height: 1280,
  });
  assert.equal(buildCanvasFilterCss(100, 100, 0), 'none');
  assert.ok(buildCanvasFilterCss(110, 105, 8).includes('brightness(110%)'));

  // 5. Front / Back Camera Classification & Primary Wide Lens Priority
  const mockDevices = [
    { deviceId: 'cam-front', label: 'camera2 1, facing front', kind: 'videoinput' },
    { deviceId: 'cam-back-macro', label: 'camera2 3, facing back macro', kind: 'videoinput' },
    { deviceId: 'cam-back-main', label: 'camera2 0, facing back wide', kind: 'videoinput' },
  ];
  const classified = classifyCameraDevices(mockDevices);
  assert.equal(classified.length, 3);
  assert.equal(classified[0].position, 'front');
  assert.equal(classified[1].position, 'back');
  assert.equal(classified[1].isAuxiliaryLens, true);
  assert.equal(classified[2].position, 'back');
  assert.equal(classified[2].isAuxiliaryLens, false);

  const bestBack = pickBestDeviceForLens(classified, 'back', 'cam-front');
  assert.equal(bestBack?.deviceId, 'cam-back-main');

  const bestFront = pickBestDeviceForLens(classified, 'front', 'cam-back-main');
  assert.equal(bestFront?.deviceId, 'cam-front');

  // Verify Android multi-rear sensor ranking prefers camera2 0 / main over ultra 0.5x
  const multiRearAndroid = classifyCameraDevices([
    { deviceId: 'rear-ultra', label: 'camera2 2, facing back ultra', kind: 'videoinput' },
    { deviceId: 'rear-main', label: 'camera2 0, facing back', kind: 'videoinput' },
    { deviceId: 'front-main', label: 'camera2 1, facing front', kind: 'videoinput' },
  ]);
  const rankedBack = pickBestDeviceForLens(multiRearAndroid, 'back', 'front-main');
  assert.equal(rankedBack?.deviceId, 'rear-main');

  // Verify OS-first exact-facing constraint plan & fallback sequence
  const flipToBackPlan = buildLensSwitchConstraintPlan({
    targetLens: 'back',
    preferFhd: false,
    fallbackDeviceId: 'rear-main',
  });
  assert.equal(flipToBackPlan[0].label, 'exact-facing');
  assert.deepEqual(flipToBackPlan[0].constraints.facingMode, { exact: 'environment' });
  assert.equal(flipToBackPlan[1].label, 'ranked-device');
  assert.deepEqual(flipToBackPlan[1].constraints.deviceId, { exact: 'rear-main' });
  assert.equal(flipToBackPlan[2].label, 'ideal-facing-720p');

  // 6. Teleprompter Timing & Clock Formatting
  const est = estimateSpeechDurationSec(
    'Chào mọi người hôm nay mình quay trực tiếp trên studio để xem sản phẩm thực tế có đẹp như hình không nha',
    150
  );
  assert.ok(est.wordCount >= 20);
  assert.ok(est.durationSec >= 7);

  const scrollRate = computeTeleprompterScrollRatePxPerSec({
    wordCount: 155,
    wordsPerMinute: 155,
    scrollHeightPx: 720,
    viewportHeightPx: 120,
  });
  assert.ok(scrollRate > 9 && scrollRate < 12);

  assert.equal(formatRecordingClock(0), '00:00');
  assert.equal(formatRecordingClock(65), '01:05');

  // 7. Filename & Permission Recovery Text
  assert.equal(
    buildRecordedClipFilename('realestate', 2, 'mp4'),
    'reviewstudio-live-realestate-take2.mp4'
  );
  const deniedMsg = describeMediaPermissionError({ name: 'NotAllowedError' });
  assert.ok(deniedMsg.title.includes('Camera'));

  // 8. Snapshot signature safety check (JPEG magic bytes ok, text spoofing rejected)
  const fakeJpeg =
    'data:image/jpeg;base64,' +
    Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]).toString(
      'base64'
    );
  assert.equal(validateBase64FileSignature(fakeJpeg, ['image/jpeg', 'image/png']).valid, true);

  const badSpoof =
    'data:image/jpeg;base64,' + Buffer.from('<html>alert(1)</html>').toString('base64');
  assert.equal(validateBase64FileSignature(badSpoof, ['image/jpeg', 'image/png']).valid, false);

  // 9. Smart Auto Exposure, Hardware Capability Inspection & Voice Trigger Hysteresis
  const autoOpt = computeAutoExposureCorrection(optimal);
  assert.equal(autoOpt.brightnessPct, 100);
  assert.equal(buildCanvasFilterCss(autoOpt.brightnessPct, autoOpt.contrastPct, autoOpt.warmthPct), 'none');

  const autoDark = computeAutoExposureCorrection(lowLight);
  assert.ok(autoDark.brightnessPct >= 115);

  const autoBacklit = computeAutoExposureCorrection(backlit);
  assert.equal(autoBacklit.brightnessPct, 118);

  const autoBright = computeAutoExposureCorrection(clipped);
  assert.equal(autoBright.brightnessPct, 90);

  const caps = inspectHardwareCameraCapabilities({
    focusMode: ['continuous', 'single-shot'],
    exposureMode: ['continuous'],
    whiteBalanceMode: ['continuous'],
    torch: true,
    zoom: { min: 1, max: 6, step: 0.1 },
  });
  assert.equal(caps.supportsContinuousFocus, true);
  assert.equal(caps.supportsContinuousExposure, true);
  assert.equal(caps.supportsContinuousWhiteBalance, true);
  assert.equal(caps.supportsTorch, true);
  assert.deepEqual(caps.zoomRange, { min: 1, max: 6, step: 0.1 });

  let streak = 0;
  let step = evaluateVoiceTriggerFrame({ db: -24, consecutiveActiveFrames: streak, requiredFrames: 3 });
  assert.equal(step.shouldStartRecording, false);
  streak = step.nextActiveFrames;
  step = evaluateVoiceTriggerFrame({ db: -22, consecutiveActiveFrames: streak, requiredFrames: 3 });
  assert.equal(step.shouldStartRecording, false);
  streak = step.nextActiveFrames;
  step = evaluateVoiceTriggerFrame({ db: -20, consecutiveActiveFrames: streak, requiredFrames: 3 });
  assert.equal(step.shouldStartRecording, true);

  // 10. Cinema Color Look LUTs, Silence Auto-Stop & Gyro Horizon Level
  assert.equal(CINEMA_LOOK_PRESETS.length, 5);
  const naturalLut = getCinemaLookPreset('natural');
  assert.equal(
    buildCanvasFilterCss(naturalLut.brightnessPct, naturalLut.contrastPct, naturalLut.warmthPct),
    'none'
  );
  const cinemaLut = getCinemaLookPreset('cinema');
  assert.ok(cinemaLut.contrastPct >= 110);

  let hadSpeech = false;
  let silentFrames = 0;
  const sp = evaluateSilenceAutoStopFrame({
    db: -18,
    elapsedSec: 1.5,
    hadSpeech,
    consecutiveSilentFrames: silentFrames,
    requiredSilentFrames: 5,
  });
  hadSpeech = sp.nextHadSpeech;
  silentFrames = sp.nextSilentFrames;
  assert.equal(hadSpeech, true);
  assert.equal(sp.shouldStopRecording, false);

  let autoStopTriggered = false;
  for (let i = 0; i < 5; i++) {
    const sil = evaluateSilenceAutoStopFrame({
      db: -55,
      elapsedSec: 3.5,
      hadSpeech,
      consecutiveSilentFrames: silentFrames,
      requiredSilentFrames: 5,
    });
    hadSpeech = sil.nextHadSpeech;
    silentFrames = sil.nextSilentFrames;
    autoStopTriggered = sil.shouldStopRecording;
  }
  assert.equal(autoStopTriggered, true);

  assert.equal(computeHorizonLevelStatus(0.9).isLevel, true);
  assert.equal(computeHorizonLevelStatus(6.4).isLevel, false);

  // 11. Smart In-Frame Camera Direction Vectors, Zoom Distance Zones, Rack Zoom Easing & Angle Coach
  const prodDirs = getSmartCameraDirections('product');
  assert.ok(prodDirs.length >= 4);
  assert.ok(prodDirs.some((d) => d.vector === 'push-in' && d.recommendedZoom >= 1.5));

  const aiPush = parseCameraMovementGuide('Đẩy máy vào cận cảnh tem sản phẩm', 'Cận chi tiết');
  assert.equal(aiPush.vector, 'push-in');
  assert.ok(aiPush.recommendedZoom >= 1.8);

  const aiPanLeft = parseCameraMovementGuide('Lia ngang từ phải sang trái theo sản phẩm');
  assert.equal(aiPanLeft.vector, 'pan-left');

  const aiPull = parseCameraMovementGuide('Lùi máy ra toàn cảnh không gian phòng');
  assert.equal(aiPull.vector, 'pull-out');
  assert.equal(aiPull.recommendedZoom, 1.0);

  assert.equal(describeSmartZoomZone(1.0).zone, 'wide');
  assert.equal(describeSmartZoomZone(1.5).zone, 'medium');
  assert.equal(describeSmartZoomZone(2.0).zone, 'closeup');
  assert.equal(describeSmartZoomZone(2.6).zone, 'macro');

  assert.equal(easeInOutCubicZoom(1.0, 2.0, 0), 1.0);
  assert.equal(easeInOutCubicZoom(1.0, 2.0, 0.5), 1.5);
  assert.equal(easeInOutCubicZoom(1.0, 2.0, 1), 2.0);

  assert.equal(evaluateCameraAngleGuidance({ gammaDeg: 0.5, betaDeg: 88 }).status, 'level');
  assert.equal(evaluateCameraAngleGuidance({ gammaDeg: -6.2, betaDeg: 88 }).status, 'tilt-left');
  assert.equal(evaluateCameraAngleGuidance({ gammaDeg: 5.5, betaDeg: 88 }).status, 'tilt-right');
  assert.equal(evaluateCameraAngleGuidance({ gammaDeg: 0, betaDeg: 30 }).status, 'pitch-down');

  // 12. Real-Time 32x32 Frame Motion CV & Autonomous Auto-Director Shot Timeline
  const staticGridA = extractCompactLumaGrid(buildSolidRgba(16, 16, 120, 120, 120), 16, 16);
  const staticGridB = extractCompactLumaGrid(buildSolidRgba(16, 16, 121, 121, 121), 16, 16);
  const steadyCv = analyzeLiveFrameMotionAndComposition({
    prevLuma: staticGridA,
    currLuma: staticGridB,
    width: 16,
    height: 16,
    expectedVector: 'hold',
  });
  assert.equal(steadyCv.stabilityStatus, 'steady');

  const shakeGrid = extractCompactLumaGrid(buildSolidRgba(16, 16, 200, 200, 200), 16, 16);
  const shakyCv = analyzeLiveFrameMotionAndComposition({
    prevLuma: staticGridA,
    currLuma: shakeGrid,
    width: 16,
    height: 16,
    expectedVector: 'hold',
  });
  assert.equal(shakyCv.stabilityStatus, 'too-fast');

  const autoTimeline = buildAutoDirectorShotTimeline('product', 30);
  assert.equal(autoTimeline.length, 4);
  assert.equal(autoTimeline[0].startSec, 0);
  assert.equal(autoTimeline[3].endSec, 30);
  const earlyShot = resolveActiveAutoDirectorShot(autoTimeline, 2);
  assert.equal(earlyShot?.shot.index, 1);
  const midShot = resolveActiveAutoDirectorShot(autoTimeline, 11);
  assert.ok((midShot?.shot.index || 0) >= 2);
  assert.ok((midShot?.shot.guide.recommendedZoom || 1) >= 1.5);

  // 13. Smart Shooting Guide Countdown, 2s Next-Shot Advance Cue & Pre-Flight Checklist
  const idleCount = computeGuideShotCountdown({
    startSec: 0,
    endSec: 8,
    elapsedSec: 0,
    isRecording: false,
    nextLabelVi: 'Đẩy máy vào cận chi tiết',
    nextRecommendedZoom: 1.8,
  });
  assert.equal(idleCount.remainingSec, 8);
  assert.equal(idleCount.isTransitionSoon, false);

  const soonCount = computeGuideShotCountdown({
    startSec: 0,
    endSec: 8,
    elapsedSec: 6.2,
    isRecording: true,
    nextLabelVi: 'Đẩy máy vào cận chi tiết',
    nextRecommendedZoom: 1.8,
  });
  assert.equal(soonCount.remainingSec, 2);
  assert.equal(soonCount.isTransitionSoon, true);
  assert.equal(soonCount.nextRecommendedZoom, 1.8);

  const checksWarn = buildSmartShootingChecklist({
    mode: 'product',
    luminanceStatus: 'LOW_LIGHT',
    currentZoom: 1.0,
    recommendedZoom: 1.8,
    micMuted: true,
    isLevel: false,
  });
  assert.equal(checksWarn.filter((c) => c.status === 'warn').length, 4);

  const checksOk = buildSmartShootingChecklist({
    mode: 'civic',
    luminanceStatus: 'OPTIMAL',
    currentZoom: 1.0,
    recommendedZoom: 1.0,
    micMuted: true,
    isLevel: true,
  });
  assert.equal(checksOk.every((c) => c.status === 'ok'), true);
  assert.equal(getCameraVectorLabelVi('push-in'), 'Đẩy vào');
  assert.equal(getReviewModeGuideTitleVi('realestate'), 'Bất động sản');

  console.log('✅ All Live Camera Studio assertions passed!\n');
}
