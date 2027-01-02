import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  checkAvailableDiskBytes,
  isValidUuid,
  sanitizeAllowedVideoExt,
  sanitizeAndResolveChildPath,
  validateSafeExternalHttpsUrl,
} from '../server/securityAndModeUtils';
import { transcodeJobManager, TRANSCODE_TMP_ROOT } from '../server/tiktokTranscoder';
import { uploadBinaryToPresignedS3Url, binanceVideoPublishJobManager } from '../server/binanceVideoPublisher';
import { parseMarkdown } from '../src/utils';

export async function runSecurityProductionTests(): Promise<void> {
  console.log('🧪 [TEST SUITE 19] Security Hardening, SSRF Defense, Path Confinement & Worker Queue Tests...');

  // 1. SSRF URL guard blocks unsafe schemes, loopback, RFC1918, metadata, credentials, IPv6 private
  const blockedUrls = [
    '',
    'not-a-url',
    'file:///etc/passwd',
    'http://s3.binance.com/upload',
    'https://localhost/upload',
    'https://127.0.0.1/upload',
    'https://169.254.169.254/latest/meta-data/',
    'https://10.0.0.1/internal',
    'https://172.16.5.4/internal',
    'https://192.168.1.10/router',
    'https://100.64.0.1/cgnat',
    'https://[::1]/loopback',
    'https://[::ffff:127.0.0.1]/mapped',
    'https://service.internal/secret',
    'https://user:pass@storage.example.com/file',
  ];
  for (const url of blockedUrls) {
    const res = validateSafeExternalHttpsUrl(url, { requireHttps: true });
    assert.equal(res.valid, false, `Expected URL to be blocked: ${url}`);
  }

  // Allowed HTTPS external URL + allowlist matching
  assert.equal(
    validateSafeExternalHttpsUrl('https://s3.amazonaws.com/bucket/video.mp4', { requireHttps: true }).valid,
    true
  );
  assert.equal(
    validateSafeExternalHttpsUrl('https://upload.binance.com/object', {
      requireHttps: true,
      allowedHostSuffixes: ['binance.com'],
    }).valid,
    true
  );
  assert.equal(
    validateSafeExternalHttpsUrl('https://evil-binance.com/object', {
      requireHttps: true,
      allowedHostSuffixes: ['binance.com'],
    }).valid,
    false
  );

  // 2. Child path confinement blocks traversal, backslashes, null bytes
  const baseDir = path.join(os.tmpdir(), 'ai-video-review-sec-test');
  const validResolved = sanitizeAndResolveChildPath(baseDir, 'part_000001');
  assert.equal(validResolved, path.resolve(baseDir, 'part_000001'));

  for (const bad of ['../etc/passwd', '../../secret', 'sub/file', 'sub\\file', 'foo\0bar', '']) {
    assert.throws(
      () => sanitizeAndResolveChildPath(baseDir, bad),
      `Expected path traversal input to throw: ${JSON.stringify(bad)}`
    );
  }

  // 3. Allowed video extension sanitizer rejects dangerous upload extensions
  assert.equal(sanitizeAllowedVideoExt('clip.mp4'), '.mp4');
  assert.equal(sanitizeAllowedVideoExt('CLIP.MOV'), '.mov');
  assert.equal(sanitizeAllowedVideoExt('recording.webm'), '.webm');
  assert.equal(sanitizeAllowedVideoExt('exploit.html'), '.webm');
  assert.equal(sanitizeAllowedVideoExt('xss.svg'), '.webm');
  assert.equal(sanitizeAllowedVideoExt('shell.sh'), '.webm');
  assert.equal(sanitizeAllowedVideoExt('noext'), '.webm');

  // 4. UUID guard rejects path-like or malformed job IDs
  assert.equal(isValidUuid('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isValidUuid('../../etc/passwd'), false);
  assert.equal(isValidUuid('not-a-uuid'), false);

  // 5. Disk-free check returns positive bytes or null gracefully
  const freeBytes = checkAvailableDiskBytes(TRANSCODE_TMP_ROOT);
  assert.ok(freeBytes === null || (Number.isFinite(freeBytes) && freeBytes > 0));

  // 6. TranscodeJobManager & BinanceVideoPublishJobManager stats expose bounded worker config
  const tcStats = transcodeJobManager.getStats();
  assert.ok(tcStats.maxConcurrentWorkers >= 1 && tcStats.maxConcurrentWorkers <= 8);
  assert.ok(tcStats.activeWorkers >= 0 && tcStats.queuedJobs >= 0);

  const bsqStats = binanceVideoPublishJobManager.getStats();
  assert.ok(bsqStats.activeJobs >= 0 && bsqStats.totalJobs >= 0);

  // 7. uploadBinaryToPresignedS3Url blocks SSRF target before calling fetchImpl
  const tmpFile = path.join(os.tmpdir(), `sec-upload-${Date.now()}.mp4`);
  fs.writeFileSync(tmpFile, Buffer.alloc(16, 1));
  let fetchCalled = false;
  try {
    await assert.rejects(
      () =>
        uploadBinaryToPresignedS3Url(
          'http://169.254.169.254/latest/meta-data/',
          tmpFile,
          'video/mp4',
          async () => {
            fetchCalled = true;
            return new Response('ok', { status: 200 });
          }
        ),
      /không hợp lệ hoặc không an toàn/
    );
    assert.equal(fetchCalled, false, 'fetchImpl must NEVER be invoked for blocked SSRF URL');
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }

  // 8. Markdown renderer escapes raw HTML tags safely (XSS protection)
  const rendered = parseMarkdown('### Test\n<img src=x onerror=alert(1)> **bold**');
  assert.equal(rendered.includes('<img'), false);
  assert.equal(rendered.includes('&lt;img'), true);
  assert.equal(rendered.includes('<strong'), true);

  console.log('✅ [PASSED] Security Hardening, SSRF Defense, Path Confinement & Queue Stats tests passed!');
}
