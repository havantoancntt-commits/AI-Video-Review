import assert from 'node:assert/strict';
import {
  analyzeAudioBufferSilence,
  alignSubtitlesWithSpeechIntervals,
} from '../src/audioSilenceDetector';
import { parseMarkdown } from '../src/utils';
import {
  BoundedLruMap,
  getModePromptGuidance,
  isValidUuid,
  normalizeReviewAnalysisMode,
  pruneRateLimitMap,
  safeParseGeminiJson,
  validateBase64FileSignature,
} from '../server/securityAndModeUtils';

function createMockAudioBuffer(length: number, sampleRate = 24000, amplitude = 0.0): AudioBuffer {
  const channel = new Float32Array(length);
  if (amplitude !== 0) {
    for (let i = 0; i < length; i++) {
      channel[i] = Math.sin(i * 0.05) * amplitude;
    }
  }
  return {
    sampleRate,
    length,
    duration: length / sampleRate,
    numberOfChannels: 1,
    getChannelData: () => channel,
    copyFromChannel: () => {},
    copyToChannel: () => {},
  } as unknown as AudioBuffer;
}

export function runAuditRegressionTests() {
  console.log('🧪 [TEST SUITE 10] Audit Logic, Memory Bounds, Mode Isolation & VAD Edge-Case Tests...');

  // 1. Short-buffer VAD crash regression (< 20ms audio)
  const tinyBuffer = createMockAudioBuffer(120, 24000, 0.25); // 5ms < 20ms window
  const tinyRes = analyzeAudioBufferSilence(tinyBuffer);
  assert.equal(tinyRes.speechIntervals.length, 0, 'Short <20ms audio should gracefully return 0 speech intervals');
  assert.deepEqual(tinyRes.waveformData, [], 'Short <20ms audio should return empty waveform cleanly');

  const zeroBuffer = createMockAudioBuffer(0, 24000, 0);
  const zeroRes = analyzeAudioBufferSilence(zeroBuffer);
  assert.equal(zeroRes.totalDuration, 0, 'Empty buffer should safely return 0 duration without RangeError');

  // 2. Subtitle-to-speech 1-to-1 and unequal alignment sanity
  const speechIntervals = [
    { start: 0.2, end: 1.8, duration: 1.6, peakRms: 0.5, averageRms: 0.2 },
    { start: 2.1, end: 4.0, duration: 1.9, peakRms: 0.6, averageRms: 0.25 },
  ];
  const subsEqual = [
    { start: 0, end: 2.0, text: 'Câu mở đầu' },
    { start: 2.0, end: 4.2, text: 'Câu kết luận' },
  ];
  const alignedEqual = alignSubtitlesWithSpeechIntervals(subsEqual, speechIntervals, 4.5);
  assert.equal(alignedEqual.alignedSubtitles[0].start, 0.2);
  assert.equal(alignedEqual.alignedSubtitles[1].end, 4.0);

  // 3. Server-enforced MIME detection & anti-spoofing signature check
  const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  const spoofedPngAsMp4 = 'data:video/mp4;base64,' + pngHeader.toString('base64');
  const rejectedVideoSig = validateBase64FileSignature(spoofedPngAsMp4, ['video/mp4', 'video/webm']);
  assert.equal(rejectedVideoSig.valid, false, 'PNG disguised with data:video/mp4 prefix must be rejected for video route');

  const acceptedPngSig = validateBase64FileSignature(spoofedPngAsMp4, ['image/jpeg', 'image/png', 'image/webp']);
  assert.equal(acceptedPngSig.valid, true, 'PNG bytes should pass image validation regardless of data URL label');
  assert.equal(acceptedPngSig.detected, 'image/png', 'Server must enforce detected MIME image/png');

  const webpHeader = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x24, 0, 0, 0]), Buffer.from('WEBP'), Buffer.from([0x56, 0x50, 0x38, 0x20])]);
  const webpSig = validateBase64FileSignature(webpHeader.toString('base64'), ['image/jpeg', 'image/png', 'image/webp']);
  assert.equal(webpSig.valid, true);
  assert.equal(webpSig.detected, 'image/webp');

  const fakeScriptPayload = Buffer.from('<script>alert(1)</script>').toString('base64');
  assert.equal(validateBase64FileSignature(fakeScriptPayload, ['image/jpeg', 'image/png']).valid, false);

  // 4. BoundedLruMap eviction and recency promotion
  const lru = new BoundedLruMap<string, number>(3);
  lru.set('a', 1);
  lru.set('b', 2);
  lru.set('c', 3);
  assert.equal(lru.get('a'), 1, 'Reading key "a" must return value and mark it recently used');
  lru.set('d', 4);
  assert.equal(lru.has('b'), false, 'Oldest untouched key "b" must be evicted first');
  assert.equal(lru.has('a'), true, 'Recently read key "a" must remain cached');
  assert.equal(lru.size, 3, 'LRU size must stay capped at 3');

  // 5. Rate-limit map pruning
  const rlMap = new Map<string, { timestamps: number[] }>();
  const now = 1_000_000;
  rlMap.set('/api/test:old', { timestamps: [now - 120_000] });
  rlMap.set('/api/test:active', { timestamps: [now - 5_000] });
  pruneRateLimitMap(rlMap, now, 60_000, 100);
  assert.equal(rlMap.has('/api/test:old'), false, 'Expired rate limit bucket must be pruned');
  assert.equal(rlMap.has('/api/test:active'), true, 'Active rate limit bucket must be preserved');

  // 6. Mode isolation: non-product modes must not inject shopping cart / "mua ngay" directives
  assert.equal(normalizeReviewAnalysisMode('realestate'), 'realestate');
  assert.equal(normalizeReviewAnalysisMode('unknown_mode'), 'product');

  for (const nonProductMode of ['normal', 'crypto', 'civic', 'realestate'] as const) {
    const guidance = getModePromptGuidance(nonProductMode);
    assert.ok(guidance.personaRoleVi.length > 5);
    assert.ok(!/(giỏ hàng|mua ngay)/i.test(guidance.closingDirectiveVi), `Mode ${nonProductMode} closing directive must not leak shopping cart CTA`);
    assert.ok(guidance.hookExamplesVi.length === 3);
    assert.ok(guidance.hookExamplesEn.length === 3);
  }

  // 7. Resilient Gemini JSON recovery (Markdown fences + surrounding prose + braces inside strings)
  const fencedJson = '```json\n{"ok": true, "note": "sample {braces} inside string"}\n```';
  const parsedFenced = safeParseGeminiJson<{ ok: boolean; note: string }>(fencedJson);
  assert.equal(parsedFenced.ok, true);
  assert.equal(parsedFenced.note, 'sample {braces} inside string');

  const wrappedJson = 'Here is your JSON result:\n{"items": ["a", "b"], "count": 2}\nHope this helps!';
  const parsedWrapped = safeParseGeminiJson<{ items: string[]; count: number }>(wrappedJson);
  assert.equal(parsedWrapped.count, 2);
  assert.deepEqual(parsedWrapped.items, ['a', 'b']);

  assert.deepEqual(safeParseGeminiJson('', { fallback: 1 }), { fallback: 1 });
  assert.throws(() => safeParseGeminiJson('not valid json anywhere'));

  // 8. Strict UUID validation for transcode upload/session IDs
  assert.equal(isValidUuid('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isValidUuid('../../etc/passwd'), false);
  assert.equal(isValidUuid('invalid-id'), false);

  // 9. Safe Markdown rendering (escapes HTML + quotes + normalizes CRLF)
  const mdHtml = parseMarkdown('### Test "Quote" & \'Single\'\r\n<script>alert(1)</script>');
  assert.ok(!mdHtml.includes('<script>'), 'Script tag must be escaped');
  assert.ok(mdHtml.includes('&quot;Quote&quot;'), 'Double quotes must be escaped');
  assert.ok(mdHtml.includes('&#39;Single&#39;'), 'Single quotes must be escaped');
  assert.ok(!mdHtml.includes('\r'), 'CRLF must be normalized');

  console.log('✅ [PASSED] 10/10 Audit Logic, Memory Bounds, Mode Isolation & VAD Edge-Case Tests passed!\n');
}
