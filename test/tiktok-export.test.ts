import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  checkFfmpegCapabilities,
  verifyMp4FastStart,
  probeMediaFile,
  validateTikTokMp4,
  transcodeAndValidateToTikTokMp4,
  buildTikTokFfmpegArgs,
  probeVideoStreamTrueDurationSec,
  TIKTOK_QUALITY_PRESETS,
  normalizeQualityTier,
  normalizeExportSpeedMode,
  resolveFfmpegPresetForSpeedMode,
  isInputEligibleForFastRemux,
  type FfprobeResult,
} from '../server/tiktokTranscoder';
import {
  selectOptimalRecorderCodec,
  getTikTokExportBitrateBps,
  getRecommendedCaptureBitrateBps,
  computeTikTokCanvasDimensions,
  computeUploadChunkPlan,
  verifyMp4BinaryBuffer,
  sanitizeMp4FileName,
  SINGLE_UPLOAD_SAFE_MAX_BYTES,
  DEFAULT_UPLOAD_CHUNK_BYTES,
  DEFAULT_DOWNLOAD_CHUNK_BYTES,
  DEFAULT_UPLOAD_CONCURRENCY,
  isWarmupOrHtmlPayload,
  safeParseXhrError,
  computeMonotonicExportClock,
  computeSafeVideoSyncDecision,
  resolveTimelineSegment,
} from '../src/tiktokExportEngine';

function runFfmpegSync(args: string[]): void {
  execFileSync('ffmpeg', ['-y', '-v', 'error', ...args], {
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 120000,
  });
}

export async function runTikTokExportTests() {
  console.log('🧪 [TEST SUITE 8] TikTok Export Engine & FFmpeg MP4 Validation Tests (12 Scenarios)...');

  const caps = checkFfmpegCapabilities();
  assert.equal(caps.ffmpegAvailable, true, 'System FFmpeg binary must be available');
  assert.equal(caps.ffprobeAvailable, true, 'System FFprobe binary must be available');
  assert.equal(caps.encoders.h264, true, 'FFmpeg must have libx264 encoder enabled');
  assert.equal(caps.encoders.aac, true, 'FFmpeg must have aac encoder enabled');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tiktok-export-test-'));

  try {
    // Use ultrafast x264 preset in automated test execution so full multi-scenario suite runs in seconds
    // while exercising exact same libx264 High profile, yuv420p, 1080x1920, 30fps CFR, AAC 48kHz, +faststart pipeline.
    const fastTestPreset = 'ultrafast';

    // ------------------------------------------------------------------------
    // TEST 1: WebM VP8 + Opus -> Transcode to TikTok MP4 (H.264/AAC faststart)
    // ------------------------------------------------------------------------
    const vp8Input = path.join(tmpDir, 'input_vp8_opus.webm');
    const vp8Output = path.join(tmpDir, 'output_vp8.mp4');
    runFfmpegSync([
      '-f', 'lavfi', '-i', 'testsrc2=size=720x1280:rate=30:duration=2',
      '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=2',
      '-c:v', 'libvpx', '-b:v', '1M', '-c:a', 'libopus', '-b:a', '96k',
      vp8Input,
    ]);
    const vp8Report = await transcodeAndValidateToTikTokMp4({
      inputPath: vp8Input,
      outputPath: vp8Output,
      qualityTier: 'high',
      presetOverride: fastTestPreset,
    });
    assert.equal(vp8Report.valid, true, `VP8+Opus MP4 validation failed: ${vp8Report.errors.join('; ')}`);
    assert.equal(vp8Report.videoCodec, 'h264');
    assert.equal(vp8Report.audioCodec, 'aac');
    assert.equal(vp8Report.pixelFormat, 'yuv420p');
    assert.equal(vp8Report.width, 1080);
    assert.equal(vp8Report.height, 1920);
    assert.ok(vp8Report.fps >= 29.5 && vp8Report.fps <= 30.5, `Expected ~30fps, got ${vp8Report.fps}`);
    assert.equal(vp8Report.fastStart, true);
    assert.equal(vp8Report.decodeIntegrityPassed, true);

    // ------------------------------------------------------------------------
    // TEST 2: WebM VP9 + Opus -> Transcode to TikTok MP4
    // ------------------------------------------------------------------------
    const vp9Input = path.join(tmpDir, 'input_vp9_opus.webm');
    const vp9Output = path.join(tmpDir, 'output_vp9.mp4');
    runFfmpegSync([
      '-f', 'lavfi', '-i', 'testsrc2=size=720x1280:rate=30:duration=1.5',
      '-f', 'lavfi', '-i', 'sine=frequency=523:sample_rate=48000:duration=1.5',
      '-c:v', 'libvpx-vp9', '-b:v', '800k', '-deadline', 'realtime', '-cpu-used', '8',
      '-c:a', 'libopus', '-b:a', '96k',
      vp9Input,
    ]);
    const vp9Report = await transcodeAndValidateToTikTokMp4({
      inputPath: vp9Input,
      outputPath: vp9Output,
      qualityTier: 'standard',
      presetOverride: fastTestPreset,
    });
    assert.equal(vp9Report.valid, true, `VP9+Opus MP4 validation failed: ${vp9Report.errors.join('; ')}`);
    assert.equal(vp9Report.fastStart, true);
    assert.equal(vp9Report.decodeIntegrityPassed, true);

    // ------------------------------------------------------------------------
    // TEST 3: MP4 H.264 + AAC landscape & non-faststart -> Normalized 1080x1920 faststart MP4
    // ------------------------------------------------------------------------
    const nonFastMp4 = path.join(tmpDir, 'input_nonfast_landscape.mp4');
    const normalizedMp4 = path.join(tmpDir, 'output_normalized.mp4');
    runFfmpegSync([
      '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=24:duration=2',
      '-f', 'lavfi', '-i', 'sine=frequency=330:sample_rate=44100:duration=2',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-ar', '44100',
      nonFastMp4, // default FFmpeg muxer places moov after mdat unless -movflags +faststart
    ]);
    const preCheck = verifyMp4FastStart(nonFastMp4);
    assert.equal(preCheck.fastStart, false, 'Baseline MP4 without +faststart should have moov after mdat');

    const normalizedReport = await transcodeAndValidateToTikTokMp4({
      inputPath: nonFastMp4,
      outputPath: normalizedMp4,
      qualityTier: 'high',
      presetOverride: fastTestPreset,
    });
    assert.equal(normalizedReport.valid, true);
    assert.equal(normalizedReport.width, 1080);
    assert.equal(normalizedReport.height, 1920);
    assert.equal(normalizedReport.fastStart, true, 'Normalized MP4 must place moov atom before mdat');

    // ------------------------------------------------------------------------
    // TEST 4: Silent video (no audio track)
    // ------------------------------------------------------------------------
    const silentInput = path.join(tmpDir, 'input_silent.webm');
    const silentOutput = path.join(tmpDir, 'output_silent.mp4');
    runFfmpegSync([
      '-f', 'lavfi', '-i', 'color=c=navy:size=1080x1920:rate=30:duration=1.5',
      '-c:v', 'libvpx', '-b:v', '500k', '-an',
      silentInput,
    ]);
    const silentReport = await transcodeAndValidateToTikTokMp4({
      inputPath: silentInput,
      outputPath: silentOutput,
      qualityTier: 'standard',
      presetOverride: fastTestPreset,
    });
    assert.equal(silentReport.valid, true, `Silent video failed: ${silentReport.errors.join('; ')}`);
    assert.equal(silentReport.hasAudio, false);
    assert.equal(silentReport.audioCodec, null);
    assert.equal(silentReport.decodeIntegrityPassed, true);

    // ------------------------------------------------------------------------
    // TEST 5: Exact 1080x1920 portrait 9:16 preservation
    // ------------------------------------------------------------------------
    const portraitInput = path.join(tmpDir, 'input_1080x1920.webm');
    const portraitOutput = path.join(tmpDir, 'output_1080x1920.mp4');
    runFfmpegSync([
      '-f', 'lavfi', '-i', 'testsrc2=size=1080x1920:rate=30:duration=1.5',
      '-f', 'lavfi', '-i', 'sine=frequency=660:sample_rate=48000:duration=1.5',
      '-c:v', 'libvpx', '-b:v', '1500k', '-c:a', 'libopus',
      portraitInput,
    ]);
    const portraitReport = await transcodeAndValidateToTikTokMp4({
      inputPath: portraitInput,
      outputPath: portraitOutput,
      qualityTier: 'premium',
      presetOverride: fastTestPreset,
    });
    assert.equal(portraitReport.valid, true);
    assert.equal(portraitReport.width, 1080);
    assert.equal(portraitReport.height, 1920);

    // ------------------------------------------------------------------------
    // TEST 6: Short video (< 30s, e.g. 4s) & tight A/V sync delta
    // ------------------------------------------------------------------------
    const shortInput = path.join(tmpDir, 'input_short_4s.webm');
    const shortOutput = path.join(tmpDir, 'output_short_4s.mp4');
    runFfmpegSync([
      '-f', 'lavfi', '-i', 'testsrc2=size=720x1280:rate=30:duration=4',
      '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=4',
      '-c:v', 'libvpx', '-b:v', '800k', '-c:a', 'libopus',
      shortInput,
    ]);
    const shortReport = await transcodeAndValidateToTikTokMp4({
      inputPath: shortInput,
      outputPath: shortOutput,
      qualityTier: 'high',
      presetOverride: fastTestPreset,
    });
    assert.equal(shortReport.valid, true);
    assert.ok(shortReport.durationSec >= 3.8 && shortReport.durationSec <= 4.3, `Unexpected duration ${shortReport.durationSec}`);
    assert.ok(shortReport.audioVideoSyncDeltaSec !== null && shortReport.audioVideoSyncDeltaSec <= 0.3, `A/V drift too high: ${shortReport.audioVideoSyncDeltaSec}`);

    // ------------------------------------------------------------------------
    // TEST 7: Long video (1–3 min simulation: 65s CFR stream)
    // ------------------------------------------------------------------------
    const longInput = path.join(tmpDir, 'input_long_65s.mp4');
    const longOutput = path.join(tmpDir, 'output_long_65s.mp4');
    runFfmpegSync([
      '-f', 'lavfi', '-i', 'color=c=black:size=360x640:rate=30:duration=65',
      '-f', 'lavfi', '-i', 'sine=frequency=220:sample_rate=48000:duration=65',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-b:v', '150k',
      '-c:a', 'aac', '-b:a', '64k',
      longInput,
    ]);
    const longReport = await transcodeAndValidateToTikTokMp4({
      inputPath: longInput,
      outputPath: longOutput,
      qualityTier: 'standard',
      presetOverride: fastTestPreset,
    });
    assert.equal(longReport.valid, true, `Long 65s MP4 failed: ${longReport.errors.join('; ')}`);
    assert.ok(longReport.durationSec >= 64.0 && longReport.durationSec <= 66.0);
    assert.equal(longReport.fastStart, true);
    assert.equal(longReport.decodeIntegrityPassed, true);

    // ------------------------------------------------------------------------
    // TEST 8: Multi-segment video concatenation -> Single TikTok MP4
    // ------------------------------------------------------------------------
    const segA = path.join(tmpDir, 'segA.mp4');
    const segB = path.join(tmpDir, 'segB.mp4');
    const mergedSegInput = path.join(tmpDir, 'merged_seg.webm');
    const mergedSegOutput = path.join(tmpDir, 'output_multi_seg.mp4');
    runFfmpegSync([
      '-f', 'lavfi', '-i', 'testsrc2=size=720x1280:rate=25:duration=1.2',
      '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100:duration=1.2',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-ar', '44100', '-ac', '2',
      segA,
    ]);
    runFfmpegSync([
      '-f', 'lavfi', '-i', 'color=c=red:size=1280x720:rate=30:duration=1.2',
      '-f', 'lavfi', '-i', 'sine=frequency=550:sample_rate=48000:duration=1.2',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-ar', '48000', '-ac', '2',
      segB,
    ]);
    runFfmpegSync([
      '-i', segA, '-i', segB,
      '-filter_complex',
      '[0:v]scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30[v0];' +
      '[1:v]scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30[v1];' +
      '[0:a]aresample=48000[a0];[1:a]aresample=48000[a1];' +
      '[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]',
      '-map', '[v]', '-map', '[a]',
      '-c:v', 'libvpx', '-b:v', '900k', '-c:a', 'libopus',
      mergedSegInput,
    ]);
    const multiSegReport = await transcodeAndValidateToTikTokMp4({
      inputPath: mergedSegInput,
      outputPath: mergedSegOutput,
      qualityTier: 'high',
      presetOverride: fastTestPreset,
    });
    assert.equal(multiSegReport.valid, true);
    assert.ok(multiSegReport.durationSec >= 2.1 && multiSegReport.durationSec <= 2.8);

    // ------------------------------------------------------------------------
    // TEST 9: Burned-in Subtitle Overlay Bar Simulation
    // ------------------------------------------------------------------------
    const subInput = path.join(tmpDir, 'input_subtitle_overlay.webm');
    const subOutput = path.join(tmpDir, 'output_subtitle_overlay.mp4');
    runFfmpegSync([
      '-f', 'lavfi', '-i', 'testsrc2=size=1080x1920:rate=30:duration=1.5',
      '-f', 'lavfi', '-i', 'sine=frequency=480:sample_rate=48000:duration=1.5',
      '-vf', 'drawbox=x=80:y=1420:w=920:h=160:color=black@0.75:t=fill,drawbox=x=80:y=1420:w=920:h=160:color=yellow:t=4',
      '-c:v', 'libvpx', '-b:v', '1200k', '-c:a', 'libopus',
      subInput,
    ]);
    const subReport = await transcodeAndValidateToTikTokMp4({
      inputPath: subInput,
      outputPath: subOutput,
      qualityTier: 'high',
      presetOverride: fastTestPreset,
    });
    assert.equal(subReport.valid, true);
    assert.equal(subReport.decodeIntegrityPassed, true);

    // ------------------------------------------------------------------------
    // TEST 10: Mixed Voice + Background Music Audio -> AAC-LC 48kHz Stereo
    // ------------------------------------------------------------------------
    const mixedInput = path.join(tmpDir, 'input_mixed_audio.webm');
    const mixedOutput = path.join(tmpDir, 'output_mixed_audio.mp4');
    runFfmpegSync([
      '-f', 'lavfi', '-i', 'testsrc2=size=720x1280:rate=30:duration=2',
      '-f', 'lavfi', '-i', 'sine=frequency=300:sample_rate=24000:duration=2',
      '-f', 'lavfi', '-i', 'sine=frequency=120:sample_rate=44100:duration=2',
      '-filter_complex', '[1:a]volume=0.8[voice];[2:a]volume=0.25[bgm];[voice][bgm]amix=inputs=2:duration=shortest[a]',
      '-map', '0:v', '-map', '[a]',
      '-c:v', 'libvpx', '-b:v', '800k', '-c:a', 'libopus',
      mixedInput,
    ]);
    const mixedReport = await transcodeAndValidateToTikTokMp4({
      inputPath: mixedInput,
      outputPath: mixedOutput,
      qualityTier: 'high',
      presetOverride: fastTestPreset,
    });
    assert.equal(mixedReport.valid, true);
    assert.equal(mixedReport.audioCodec, 'aac');
    const mixedProbe = await probeMediaFile(mixedOutput);
    const mixedAudioStream = mixedProbe.streams.find((s) => s.codec_type === 'audio');
    assert.equal(mixedAudioStream?.sample_rate, '48000');
    assert.equal(mixedAudioStream?.channels, 2);

    // ------------------------------------------------------------------------
    // TEST 11: Bitrate Tiers (8/10/12 Mbps) & High-Bitrate Source Control
    // ------------------------------------------------------------------------
    assert.equal(TIKTOK_QUALITY_PRESETS.standard.bitrateBps, 8_000_000);
    assert.equal(TIKTOK_QUALITY_PRESETS.high.bitrateBps, 10_000_000);
    assert.equal(TIKTOK_QUALITY_PRESETS.premium.bitrateBps, 12_000_000);
    assert.equal(getTikTokExportBitrateBps('standard'), 8_000_000);
    assert.equal(getTikTokExportBitrateBps('high'), 10_000_000);
    assert.equal(getTikTokExportBitrateBps('premium'), 12_000_000);
    assert.equal(normalizeQualityTier('master'), 'premium');
    assert.deepEqual(computeTikTokCanvasDimensions('1080p'), { width: 1080, height: 1920 });
    assert.deepEqual(computeTikTokCanvasDimensions('4k'), { width: 1080, height: 1920 });
    assert.deepEqual(computeTikTokCanvasDimensions('720p'), { width: 720, height: 1280 });

    // Chunked streaming upload plan must guarantee every HTTP request stays well under Cloud Run's 32MB ceiling
    assert.ok(SINGLE_UPLOAD_SAFE_MAX_BYTES < 32 * 1024 * 1024);
    assert.ok(DEFAULT_UPLOAD_CHUNK_BYTES <= 8 * 1024 * 1024);
    const plan50mb = computeUploadChunkPlan(50 * 1024 * 1024 + 12345);
    assert.ok(plan50mb.length >= 7, '50MB+ export must split into safe multi-chunk streaming slices');
    assert.equal(plan50mb[0].start, 0);
    assert.equal(plan50mb[plan50mb.length - 1].end, 50 * 1024 * 1024 + 12345);
    for (const s of plan50mb) {
      assert.ok(s.size > 0 && s.size <= DEFAULT_UPLOAD_CHUNK_BYTES, 'Every chunk must respect max chunk size');
    }

    // Large / high-bitrate source (>20Mbps bursts) cleanly encoded within tier ceiling
    const highBrInput = path.join(tmpDir, 'input_high_bitrate.mp4');
    const highBrOutput = path.join(tmpDir, 'output_capped_standard.mp4');
    runFfmpegSync([
      '-f', 'lavfi', '-i', 'testsrc2=size=1080x1920:rate=30:duration=2',
      '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=2',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-b:v', '25M', '-minrate', '20M', '-maxrate', '30M', '-bufsize', '30M',
      '-c:a', 'aac', '-ar', '48000',
      highBrInput,
    ]);
    const cappedReport = await transcodeAndValidateToTikTokMp4({
      inputPath: highBrInput,
      outputPath: highBrOutput,
      qualityTier: 'standard',
      presetOverride: fastTestPreset,
    });
    assert.equal(cappedReport.valid, true);
    assert.ok(cappedReport.bitrateBps <= 11_000_000, `Standard 8M tier output bitrate (${cappedReport.bitrateBps}) should remain safely bounded`);

    // ------------------------------------------------------------------------
    // TEST 12: Android Codec Selection Strategy + Negative Validator Guards
    // ------------------------------------------------------------------------
    const androidProfile = selectOptimalRecorderCodec(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36',
      (mime) => mime.includes('webm') || mime.includes('mp4')
    );
    assert.equal(androidProfile.isAndroid, true);
    assert.equal(androidProfile.isNativeMp4, false, 'Android Chrome must capture reliable WebM VP8/Opus temp stream, not flaky MediaRecorder MP4');
    assert.equal(androidProfile.needsServerTranscode, true, 'Android capture MUST require server FFmpeg MP4 transcode');
    assert.ok(androidProfile.mimeType.startsWith('video/webm'));

    const desktopMp4Profile = selectOptimalRecorderCodec(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
      (mime) => mime.startsWith('video/mp4') || mime.startsWith('video/webm')
    );
    assert.equal(desktopMp4Profile.isAndroid, false);
    assert.equal(desktopMp4Profile.isNativeMp4, true, 'Priority 1 selects native H.264/AAC MP4 when browser supports it');
    assert.equal(desktopMp4Profile.needsServerTranscode, true, 'Even native MP4 goes through FFmpeg faststart/CFR verification');

    // Negative test A: Validate rejects non-faststart landscape file
    const badReport = await validateTikTokMp4(nonFastMp4, { requireExact1080x1920: true, requireFastStart: true });
    assert.equal(badReport.valid, false, 'Validator must reject non-faststart non-1080x1920 MP4');
    assert.equal(badReport.fastStart, false);
    assert.ok(badReport.errors.length >= 2);

    // Negative test B: Validate rejects corrupted truncated MP4 file
    const corruptMp4 = path.join(tmpDir, 'corrupt.mp4');
    const validBytes = fs.readFileSync(vp8Output);
    fs.writeFileSync(corruptMp4, validBytes.subarray(0, Math.floor(validBytes.length / 2)));
    let corruptRejected = false;
    try {
      const corruptReport = await validateTikTokMp4(corruptMp4);
      if (!corruptReport.valid) corruptRejected = true;
    } catch {
      corruptRejected = true;
    }
    assert.equal(corruptRejected, true, 'Validator must reject corrupted/truncated MP4');

    // ------------------------------------------------------------------------
    // TEST 13: Export Speed Optimizations (No-op scale on 1080x1920, superfast High-profile default, expectedDurationSec progress)
    // ------------------------------------------------------------------------
    const exactArgs = buildTikTokFfmpegArgs({
      inputPath: '/tmp/in.webm',
      outputPath: '/tmp/out.mp4',
      qualityTier: 'high',
      hasAudio: true,
      inputWidth: 1080,
      inputHeight: 1920,
      inputPixFmt: 'yuv420p',
    });
    const vfIdx = exactArgs.indexOf('-vf');
    assert.ok(vfIdx !== -1);
    assert.ok(!exactArgs[vfIdx + 1].includes('scale='), '1080x1920 input must skip redundant scale/pad filter');
    assert.equal(exactArgs[exactArgs.indexOf('-preset') + 1], 'superfast', 'Default production preset must be superfast');
    assert.equal(exactArgs[exactArgs.indexOf('-profile:v') + 1], 'high', 'H.264 encode must explicitly target High profile');
    assert.equal(exactArgs[exactArgs.indexOf('-threads') + 1], '0', 'FFmpeg must enable multi-threading (-threads 0)');
    const afIdx = exactArgs.indexOf('-af');
    assert.ok(afIdx !== -1 && exactArgs[afIdx + 1].includes('loudnorm=I=-14'), 'TikTok export must apply -14 LUFS broadcast audio mastering');

    const fallbackArgs = buildTikTokFfmpegArgs({
      inputPath: '/tmp/in.webm',
      outputPath: '/tmp/out.mp4',
      qualityTier: 'high',
      hasAudio: true,
      simpleAudioFilter: true,
    });
    assert.equal(fallbackArgs[fallbackArgs.indexOf('-af') + 1], 'asetpts=PTS-STARTPTS,aresample=async=1:first_pts=0');

    const scaledArgs = buildTikTokFfmpegArgs({
      inputPath: '/tmp/in720.webm',
      outputPath: '/tmp/out720.mp4',
      qualityTier: 'standard',
      hasAudio: false,
      inputWidth: 720,
      inputHeight: 1280,
    });
    const scaledVf = scaledArgs[scaledArgs.indexOf('-vf') + 1];
    assert.ok(scaledVf.includes('flags=bicubic'), 'Resizing must use fast bicubic scaler instead of heavy lanczos');

    assert.equal(getRecommendedCaptureBitrateBps('premium', false), 6_500_000, 'Intermediate WebM capture is capped at 6.5 Mbps for fast upload');
    assert.equal(getRecommendedCaptureBitrateBps('premium', true), 12_000_000, 'Native MP4 capture keeps full 12 Mbps target');
    assert.ok(DEFAULT_UPLOAD_CONCURRENCY >= 2 && DEFAULT_UPLOAD_CONCURRENCY <= 4);

    // Production preset ('superfast') benchmark + progress verification on exact 1080x1920 2s clip
    const seenProgressPcts: number[] = [];
    const prodStart = Date.now();
    const prodFastOutput = path.join(tmpDir, 'output_prod_superfast.mp4');
    const prodReport = await transcodeAndValidateToTikTokMp4({
      inputPath: portraitInput,
      outputPath: prodFastOutput,
      qualityTier: 'high',
      expectedDurationSec: 2,
      onProgress: (pct) => seenProgressPcts.push(pct),
    });
    const prodMs = Date.now() - prodStart;
    assert.equal(prodReport.valid, true);
    assert.equal(prodReport.videoCodec, 'h264');
    assert.equal(prodReport.pixelFormat, 'yuv420p');
    assert.equal(prodReport.fastStart, true);
    assert.equal(prodReport.decodeIntegrityPassed, true);
    assert.ok(seenProgressPcts.some((p) => p >= 85), 'FFmpeg progress callback must advance smoothly through encode & faststart');
    console.log(`⚡ [BENCHMARK] 1080x1920 H.264/AAC superfast transcode + full validation: ${prodMs}ms`);

    // ------------------------------------------------------------------------
    // TEST 14: Mobile MP4 Container Signature & Binary Downloader Safety Guards
    // ------------------------------------------------------------------------
    assert.equal(exactArgs[exactArgs.indexOf('-f') + 1], 'mp4', 'FFmpeg must enforce explicit mp4 muxer');
    assert.equal(exactArgs[exactArgs.indexOf('-brand') + 1], 'mp42', 'FFmpeg must write universal mp42 brand for iOS/Android');
    assert.ok(DEFAULT_DOWNLOAD_CHUNK_BYTES > 0 && DEFAULT_DOWNLOAD_CHUNK_BYTES <= 8 * 1024 * 1024, 'Download slice size must stay safely under Cloud Run 32MB ceiling');

    assert.equal(sanitizeMp4FileName('Kem chống nắng Anessa!'), 'Kem_ch_ng_n_ng_Anessa_tiktok.mp4');
    assert.equal(sanitizeMp4FileName('my_review_tiktok.mp4'), 'my_review_tiktok.mp4');
    assert.equal(sanitizeMp4FileName(''), 'tiktok_review_tiktok.mp4');

    const prodMp4Bytes = new Uint8Array(fs.readFileSync(prodFastOutput));
    const binCheckValid = verifyMp4BinaryBuffer(prodMp4Bytes);
    assert.equal(binCheckValid.valid, true, `Binary verifier must accept valid FFmpeg MP4: ${binCheckValid.reason}`);
    assert.equal(binCheckValid.majorBrand, 'mp42', 'Transcoded output major brand must be mp42');
    assert.equal(binCheckValid.hasMoov, true);
    assert.equal(binCheckValid.fastStart, true);

    const htmlFake = Buffer.alloc(2048);
    Buffer.from('<!DOCTYPE html><html><body>Login</body></html>').copy(htmlFake);
    const binCheckHtml = verifyMp4BinaryBuffer(new Uint8Array(htmlFake));
    assert.equal(binCheckHtml.valid, false, 'Binary verifier must reject HTML disguised as .mp4');

    const jsonFake = Buffer.alloc(2048);
    Buffer.from('{"error":"Not found"}').copy(jsonFake);
    const binCheckJson = verifyMp4BinaryBuffer(new Uint8Array(jsonFake));
    assert.equal(binCheckJson.valid, false, 'Binary verifier must reject JSON error disguised as .mp4');

    const webmFake = fs.readFileSync(portraitInput);
    const binCheckWebm = verifyMp4BinaryBuffer(new Uint8Array(webmFake));
    assert.equal(binCheckWebm.valid, false, 'Binary verifier must reject raw WebM bytes');

    // ------------------------------------------------------------------------
    // TEST 15: HTTP 200 Warmup / Proxy HTML Detection & XHR Failover Guards
    // ------------------------------------------------------------------------
    assert.equal(isWarmupOrHtmlPayload('text/html; charset=utf-8', 'OK'), true);
    assert.equal(isWarmupOrHtmlPayload('', '  <!DOCTYPE html><html><body>Wait</body></html>'), true);
    assert.equal(isWarmupOrHtmlPayload('text/plain', 'Please wait while your application starts...'), true);
    assert.equal(isWarmupOrHtmlPayload('application/json', '{"jobId":"abc"}'), false);

    const warmup200Err = safeParseXhrError(
      {
        status: 200,
        responseText: '<!DOCTYPE html><html><title>Please wait</title></html>',
        getResponseHeader: (h: string) => (h.toLowerCase() === 'content-type' ? 'text/html' : null),
      },
      'Upload chuyển mã thất bại'
    );
    assert.equal(warmup200Err.isWarmupHtml, true);
    assert.equal(warmup200Err.isRetryable, true);

    const payload413Err = safeParseXhrError(
      {
        status: 413,
        responseText: '',
        getResponseHeader: () => 'text/plain',
      },
      'Upload chuyển mã thất bại'
    );
    assert.equal(payload413Err.isPayloadTooLarge, true);

    // ------------------------------------------------------------------------
    // TEST 16: MediaRecorder Headerless WebM & 1.5s+ A/V Duration/PTS Sync Drift Guard
    // ------------------------------------------------------------------------
    const pipeLongerAudioWebm = path.join(tmpDir, 'mediarecorder_longer_audio.webm');
    const pipeShorterAudioWebm = path.join(tmpDir, 'mediarecorder_shorter_audio.webm');
    const pipeOffsetWebm = path.join(tmpDir, 'mediarecorder_pts_offset.webm');

    // Piped WebM omits EBML duration tag, just like Chrome/Android MediaRecorder
    fs.writeFileSync(
      pipeLongerAudioWebm,
      execFileSync('ffmpeg', [
        '-y', '-v', 'error',
        '-f', 'lavfi', '-i', 'testsrc2=size=720x1280:rate=30:duration=2.0',
        '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=3.7',
        '-c:v', 'libvpx', '-b:v', '400k', '-c:a', 'libopus',
        '-f', 'webm', 'pipe:1',
      ], { maxBuffer: 25 * 1024 * 1024 })
    );
    const probedPipeDur = await probeVideoStreamTrueDurationSec(pipeLongerAudioWebm);
    assert.ok(probedPipeDur >= 1.8 && probedPipeDur <= 2.2, `Expected ~2.0s probed packet duration, got ${probedPipeDur}`);

    const longAudioFixedMp4 = path.join(tmpDir, 'out_long_audio_fixed.mp4');
    const longAudioReport = await transcodeAndValidateToTikTokMp4({
      inputPath: pipeLongerAudioWebm,
      outputPath: longAudioFixedMp4,
      qualityTier: 'high',
      presetOverride: fastTestPreset,
    });
    assert.equal(longAudioReport.valid, true, `Headerless WebM (audio +1.7s longer) must pass: ${longAudioReport.errors.join('; ')}`);
    assert.ok(
      longAudioReport.audioVideoSyncDeltaSec !== null && longAudioReport.audioVideoSyncDeltaSec <= 0.15,
      `Expected A/V delta <= 0.15s, got ${longAudioReport.audioVideoSyncDeltaSec}`
    );

    fs.writeFileSync(
      pipeShorterAudioWebm,
      execFileSync('ffmpeg', [
        '-y', '-v', 'error',
        '-f', 'lavfi', '-i', 'testsrc2=size=720x1280:rate=30:duration=3.5',
        '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=1.8',
        '-c:v', 'libvpx', '-b:v', '400k', '-c:a', 'libopus',
        '-f', 'webm', 'pipe:1',
      ], { maxBuffer: 25 * 1024 * 1024 })
    );
    const shortAudioFixedMp4 = path.join(tmpDir, 'out_short_audio_fixed.mp4');
    const shortAudioReport = await transcodeAndValidateToTikTokMp4({
      inputPath: pipeShorterAudioWebm,
      outputPath: shortAudioFixedMp4,
      qualityTier: 'high',
      presetOverride: fastTestPreset,
    });
    assert.equal(shortAudioReport.valid, true, `Headerless WebM (audio -1.7s shorter) must pass: ${shortAudioReport.errors.join('; ')}`);
    assert.ok(
      shortAudioReport.audioVideoSyncDeltaSec !== null && shortAudioReport.audioVideoSyncDeltaSec <= 0.15,
      `Expected A/V delta <= 0.15s, got ${shortAudioReport.audioVideoSyncDeltaSec}`
    );

    fs.writeFileSync(
      pipeOffsetWebm,
      execFileSync('ffmpeg', [
        '-y', '-v', 'error',
        '-f', 'lavfi', '-itsoffset', '1.55', '-i', 'testsrc2=size=720x1280:rate=30:duration=2.0',
        '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=2.0',
        '-c:v', 'libvpx', '-b:v', '400k', '-c:a', 'libopus',
        '-f', 'webm', 'pipe:1',
      ], { maxBuffer: 25 * 1024 * 1024 })
    );
    const offsetFixedMp4 = path.join(tmpDir, 'out_pts_offset_fixed.mp4');
    const offsetReport = await transcodeAndValidateToTikTokMp4({
      inputPath: pipeOffsetWebm,
      outputPath: offsetFixedMp4,
      qualityTier: 'high',
      presetOverride: fastTestPreset,
    });
    assert.equal(offsetReport.valid, true, `1.55s PTS offset WebM must pass: ${offsetReport.errors.join('; ')}`);
    assert.ok(
      offsetReport.audioVideoSyncDeltaSec !== null && offsetReport.audioVideoSyncDeltaSec <= 0.15,
      `Expected PTS offset A/V delta <= 0.15s, got ${offsetReport.audioVideoSyncDeltaSec}`
    );

    // ------------------------------------------------------------------------
    // TEST 17: Export Monotonic Clock Handoff & Tail Stutter/Loop Guard
    // ------------------------------------------------------------------------
    // 17a: Audio finishes early (14s) while video continues to 20s at 1.2x speed -> clock never freezes or jumps backwards
    const earlyAudioEndClock = computeMonotonicExportClock({
      prevMasterTimeSec: 14.0,
      deltaWallSec: 0.033,
      effPlaybackSpeed: 1.2,
      totalDurationSec: 20.0,
      hasAudio: true,
      audioCurrentTimeSec: 14.0,
      audioDurationSec: 14.0,
      audioEnded: true,
      audioPaused: true,
      audioSeeking: false,
      wallClockElapsedSec: 11.7,
    });
    assert.equal(earlyAudioEndClock.isAudioFinished, true);
    assert.equal(earlyAudioEndClock.clockSource, 'wall_handoff');
    assert.ok(
      earlyAudioEndClock.masterTimeSec > 14.0 && earlyAudioEndClock.masterTimeSec < 14.1,
      `Clock must advance smoothly from 14.0s at 1.2x without freeze/jump, got ${earlyAudioEndClock.masterTimeSec}`
    );

    // 17b: Audio clock jitters backwards slightly -> monotonic master clock never decreases
    const jitterClock = computeMonotonicExportClock({
      prevMasterTimeSec: 9.5,
      deltaWallSec: 0.033,
      effPlaybackSpeed: 1.0,
      totalDurationSec: 18.0,
      hasAudio: true,
      audioCurrentTimeSec: 9.42,
      audioDurationSec: 18.0,
      audioEnded: false,
      audioPaused: false,
      audioSeeking: false,
      wallClockElapsedSec: 9.5,
    });
    assert.equal(jitterClock.masterTimeSec, 9.5, 'Monotonic master clock must never step backwards');

    // 17c: Ended video element MUST NEVER receive shouldPlay=true (prevents HTML5 rewind-to-0 loop)
    const endedSyncDecision = computeSafeVideoSyncDecision({
      currentTimeSec: 11.98,
      targetTimeSec: 11.90,
      clipDurationSec: 12.0,
      effPlaybackSpeed: 1.0,
      isEnded: true,
      isPaused: true,
      isSeeking: false,
      readyState: 4,
      lastSeekTimestampMs: 0,
      nowMs: 10000,
    });
    assert.equal(endedSyncDecision.atClipEnd, true);
    assert.equal(endedSyncDecision.shouldPlay, false, 'Ended video element must never trigger .play() rewind');
    assert.equal(endedSyncDecision.seekToTimeSec, null);

    // 17d: Clip tail zone (< 0.38s left) suppresses rate wobble and backward seeks
    const tailSyncDecision = computeSafeVideoSyncDecision({
      currentTimeSec: 14.82,
      targetTimeSec: 14.64,
      clipDurationSec: 15.0,
      effPlaybackSpeed: 1.1,
      isEnded: false,
      isPaused: false,
      isSeeking: false,
      readyState: 4,
      lastSeekTimestampMs: 0,
      nowMs: 10000,
    });
    assert.equal(tailSyncDecision.atClipEnd, false);
    assert.equal(tailSyncDecision.targetPlaybackRate, 1.1, 'Tail zone must lock exact effPlaybackSpeed without wobble');
    assert.equal(tailSyncDecision.seekToTimeSec, null, 'Tail zone must suppress hard seeks');

    // 17e: Multi-segment timeline resolution clamps cleanly at end without wrap-around
    const segMid = resolveTimelineSegment([6.0, 5.5, 4.5], 8.2);
    assert.equal(segMid.index, 1);
    assert.ok(Math.abs(segMid.relativeTimeSec - 2.2) < 0.001);
    assert.equal(segMid.pastEnd, false);
    const segPast = resolveTimelineSegment([6.0, 5.5, 4.5], 17.5);
    assert.equal(segPast.index, 2);
    assert.equal(segPast.relativeTimeSec, 4.5);
    assert.equal(segPast.pastEnd, true);

    // =========================================================================
    // TEST 18: Export Velocity — Turbo Preset, Fast-Remux Eligibility & Zero-Reencode Pipeline
    // =========================================================================
    assert.equal(normalizeExportSpeedMode(undefined), 'turbo');
    assert.equal(normalizeExportSpeedMode('balanced'), 'balanced');
    assert.equal(resolveFfmpegPresetForSpeedMode('turbo'), 'ultrafast');
    assert.equal(resolveFfmpegPresetForSpeedMode('balanced'), 'superfast');

    const mockEligibleProbe: FfprobeResult = {
      format: { format_name: 'mov,mp4,m4a,3gp,3g2,mj2', duration: '3.0' },
      streams: [{
        index: 0,
        codec_type: 'video',
        codec_name: 'h264',
        pix_fmt: 'yuv420p',
        width: 1080,
        height: 1920,
        avg_frame_rate: '30/1',
        r_frame_rate: '30/1',
      }],
    };
    assert.equal(isInputEligibleForFastRemux(mockEligibleProbe, 3.0), true);

    const mockVp8Probe: FfprobeResult = {
      ...mockEligibleProbe,
      streams: [{ ...mockEligibleProbe.streams[0], codec_name: 'vp8' }],
    };
    assert.equal(isInputEligibleForFastRemux(mockVp8Probe, 3.0), false);

    const mock720pProbe: FfprobeResult = {
      ...mockEligibleProbe,
      streams: [{ ...mockEligibleProbe.streams[0], width: 720, height: 1280 }],
    };
    assert.equal(isInputEligibleForFastRemux(mock720pProbe, 3.0), false);

    const mockVfrProbe: FfprobeResult = {
      ...mockEligibleProbe,
      streams: [{ ...mockEligibleProbe.streams[0], avg_frame_rate: '30/1', r_frame_rate: '90/1' }],
    };
    assert.equal(isInputEligibleForFastRemux(mockVfrProbe, 3.0), false);

    const mockBloatedBitrateProbe: FfprobeResult = {
      ...mockEligibleProbe,
      streams: [{ ...mockEligibleProbe.streams[0], bit_rate: '25000000' }],
    };
    assert.equal(isInputEligibleForFastRemux(mockBloatedBitrateProbe, 3.0, 'standard'), false);

    const copyArgs = buildTikTokFfmpegArgs({
      inputPath: '/tmp/in.mp4',
      outputPath: '/tmp/out.mp4',
      qualityTier: 'high',
      hasAudio: true,
      isFastRemuxEligible: true,
    });
    assert.ok(copyArgs.includes('-c:v') && copyArgs[copyArgs.indexOf('-c:v') + 1] === 'copy');
    assert.ok(!copyArgs.includes('libx264'), 'Fast-remux must skip software H.264 re-encoding');
    assert.ok(!copyArgs.includes('-vf'), 'Fast-remux must skip redundant video filtergraph');
    assert.ok(copyArgs.includes('+faststart') && copyArgs.includes('mp42'));

    // Real FFmpeg fast-remux E2E on a compliant 2s 1080x1920 H.264 + AAC source
    const remuxInput = path.join(tmpDir, 'remux_source_1080x1920.mp4');
    const remuxOutput = path.join(tmpDir, 'remux_output_tiktok.mp4');
    runFfmpegSync([
      '-f', 'lavfi', '-i', 'color=c=#112233:s=1080x1920:r=30:d=2',
      '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=2',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-r', '30',
      '-c:a', 'aac', '-b:a', '128k',
      remuxInput,
    ]);
    const remuxStartMs = Date.now();
    const remuxReport = await transcodeAndValidateToTikTokMp4({
      inputPath: remuxInput,
      outputPath: remuxOutput,
      qualityTier: 'high',
      presetOverride: 'ultrafast',
    });
    const remuxElapsedMs = Date.now() - remuxStartMs;
    assert.equal(remuxReport.valid, true, `Fast-remux output must pass strict TikTok validation: ${remuxReport.errors.join('; ')}`);
    assert.equal(remuxReport.videoCodec, 'h264');
    assert.equal(remuxReport.width, 1080);
    assert.equal(remuxReport.height, 1920);
    assert.equal(remuxReport.fastStart, true);
    assert.equal(remuxReport.decodeIntegrityPassed, true);
    console.log(`⚡ Fast-remux E2E (2s 1080x1920 + audio loudnorm + parallel validation) completed in ${remuxElapsedMs}ms`);

    console.log('✅ [PASSED] 18/18 TikTok Export Engine, Speed Optimization & Mobile MP4 Integrity Tests passed!\n');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
