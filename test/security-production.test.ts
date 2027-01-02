import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  assertNoSymlinkPath,
  checkAvailableDiskBytes,
  DiskReservationLedger,
  isValidUuid,
  resolveAndValidateSafeExternalHttpsUrl,
  sanitizeAllowedVideoExt,
  sanitizeAndResolveChildPath,
  validateSafeExternalHttpsUrl,
} from '../server/securityAndModeUtils';
import {
  transcodeJobManager,
  TranscodeJobManager,
  TRANSCODE_TMP_ROOT,
} from '../server/tiktokTranscoder';
import {
  binanceVideoPublishJobManager,
  BinanceVideoPublishJobManager,
  callBinanceSquareOpenApiJson,
  sweepOrphanCoverTempDirs,
  uploadBinaryToPresignedS3Url,
} from '../server/binanceVideoPublisher';
import { ensureWavBuffer, inspectWavAudioMetrics } from '../server/saigonTtsEngine';
import { parseMarkdown } from '../src/utils';

export async function runSecurityProductionTests(): Promise<void> {
  console.log('🧪 [TEST SUITE 19] Security Hardening, DNS SSRF, Streaming S3, Resource Ledger & Queue Governance Tests...');

  // 1. Outbound URL guard blocks unsafe schemes, loopback, RFC1918, metadata, reserved, multicast, ports, hex IPv6-mapped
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
    'https://192.0.2.1/testnet',
    'https://198.18.0.1/bench',
    'https://198.51.100.5/testnet2',
    'https://203.0.113.9/testnet3',
    'https://224.0.0.1/multicast',
    'https://100.64.0.1/cgnat',
    'https://[::1]/loopback',
    'https://[ff02::1]/multicast',
    'https://[::ffff:127.0.0.1]/mapped',
    'https://[::ffff:7f00:0001]/mapped-hex',
    'https://service.internal/secret',
    'https://printer.home.arpa/secret',
    'https://user:pass@storage.example.com/file',
    'https://storage.example.com:8443/non-standard-port',
  ];
  for (const url of blockedUrls) {
    const res = validateSafeExternalHttpsUrl(url, { requireHttps: true });
    assert.equal(res.valid, false, `Expected URL to be blocked: ${url}`);
  }

  assert.equal(
    validateSafeExternalHttpsUrl('https://s3.amazonaws.com/bucket/video.mp4', { requireHttps: true }).valid,
    true
  );
  assert.equal(
    validateSafeExternalHttpsUrl('https://s3.amazonaws.com:443/bucket/video.mp4', { requireHttps: true }).valid,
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

  // 2. DNS-resolved outbound check blocks internal A/AAAA records, mixed answers, and timeouts
  const dnsPublic = await resolveAndValidateSafeExternalHttpsUrl('https://storage.example.com/a.mp4', {
    lookupFn: async () => [{ address: '52.216.10.20', family: 4 }],
  });
  assert.equal(dnsPublic.valid, true);
  assert.equal(dnsPublic.addresses?.[0]?.address, '52.216.10.20');

  const dnsLoopback = await resolveAndValidateSafeExternalHttpsUrl('https://rebind.example.com/a.mp4', {
    lookupFn: async () => [{ address: '127.0.0.1', family: 4 }],
  });
  assert.equal(dnsLoopback.valid, false);

  const dnsMixed = await resolveAndValidateSafeExternalHttpsUrl('https://mixed.example.com/a.mp4', {
    lookupFn: async () => [
      { address: '52.216.10.20', family: 4 },
      { address: '169.254.169.254', family: 4 },
    ],
  });
  assert.equal(dnsMixed.valid, false);

  const dnsHexMapped = await resolveAndValidateSafeExternalHttpsUrl('https://hex.example.com/a.mp4', {
    lookupFn: async () => [{ address: '::ffff:7f00:1', family: 6 }],
  });
  assert.equal(dnsHexMapped.valid, false);

  const dnsTimeout = await resolveAndValidateSafeExternalHttpsUrl('https://slow.example.com/a.mp4', {
    dnsTimeoutMs: 200,
    lookupFn: () => new Promise(() => {}),
  });
  assert.equal(dnsTimeout.valid, false);

  // 3. Child path confinement & symlink rejection
  const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-video-review-sec-test-'));
  try {
    const validResolved = sanitizeAndResolveChildPath(baseDir, 'part_000001');
    assert.equal(validResolved, path.resolve(baseDir, 'part_000001'));

    for (const bad of ['../etc/passwd', '../../secret', 'sub/file', 'sub\\file', 'foo\0bar', '']) {
      assert.throws(
        () => sanitizeAndResolveChildPath(baseDir, bad),
        `Expected path traversal input to throw: ${JSON.stringify(bad)}`
      );
    }

    const realTarget = path.join(baseDir, 'real.bin');
    fs.writeFileSync(realTarget, Buffer.from('ok'));
    assertNoSymlinkPath(realTarget);

    const linkPath = path.join(baseDir, 'link.bin');
    fs.symlinkSync(realTarget, linkPath);
    assert.throws(() => assertNoSymlinkPath(linkPath), /symlink/i);
  } finally {
    fs.rmSync(baseDir, { recursive: true, force: true });
  }

  // 4. Allowed video extension sanitizer rejects dangerous upload extensions
  assert.equal(sanitizeAllowedVideoExt('clip.mp4'), '.mp4');
  assert.equal(sanitizeAllowedVideoExt('CLIP.MOV'), '.mov');
  assert.equal(sanitizeAllowedVideoExt('recording.webm'), '.webm');
  assert.equal(sanitizeAllowedVideoExt('exploit.html'), '.webm');
  assert.equal(sanitizeAllowedVideoExt('xss.svg'), '.webm');
  assert.equal(sanitizeAllowedVideoExt('shell.sh'), '.webm');
  assert.equal(sanitizeAllowedVideoExt('noext'), '.webm');

  // 5. UUID guard rejects path-like or malformed job IDs
  assert.equal(isValidUuid('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isValidUuid('../../etc/passwd'), false);
  assert.equal(isValidUuid('not-a-uuid'), false);

  // 6. DiskReservationLedger prevents concurrent oversubscription and fails closed on null free disk
  const ledger = new DiskReservationLedger({
    maxTotalReservedBytes: 300 * 1024 * 1024,
    minFreeHeadroomBytes: 100 * 1024 * 1024,
  });
  assert.equal(ledger.tryReserve('r1', 100 * 1024 * 1024, null).ok, false, 'Must fail closed when free disk is unknown');
  assert.equal(ledger.tryReserve('r1', 150 * 1024 * 1024, 350 * 1024 * 1024).ok, true);
  assert.equal(ledger.tryReserve('r2', 120 * 1024 * 1024, 350 * 1024 * 1024).ok, false, 'Must block oversubscribing free disk');
  assert.equal(ledger.tryReserve('r3', 160 * 1024 * 1024, 10 * 1024 * 1024 * 1024).ok, false, 'Must enforce global max reserved cap');
  ledger.release('r1');
  assert.equal(ledger.getTotalReservedBytes(), 0);

  // 7. Disk-free check returns positive bytes or null gracefully
  const freeBytes = checkAvailableDiskBytes(TRANSCODE_TMP_ROOT);
  assert.ok(freeBytes === null || (Number.isFinite(freeBytes) && freeBytes > 0));

  // 8. Global job manager stats expose bounded worker & queue limits
  const tcStats = transcodeJobManager.getStats();
  assert.ok(tcStats.maxConcurrentWorkers >= 1 && tcStats.maxConcurrentWorkers <= 8);
  assert.ok(tcStats.maxQueuedJobs >= 1 && tcStats.maxQueuedInputBytes >= 1024 * 1024);

  const bsqStats = binanceVideoPublishJobManager.getStats();
  assert.ok(bsqStats.maxConcurrentWorkers >= 1 && bsqStats.maxQueuedJobs >= 1);

  // 9. Isolated TranscodeJobManager: worker limit, queue overflow (429), byte overflow (503), double-run guard, shutdown
  let peakActive = 0;
  let currentActive = 0;
  let totalRuns = 0;
  const resolvers: Array<() => void> = [];
  const fakeInput = path.join(os.tmpdir(), `sec-tc-in-${Date.now()}.mp4`);
  fs.writeFileSync(fakeInput, Buffer.alloc(4096, 2));

  const isolatedTc = new TranscodeJobManager({
    maxConcurrentWorkers: 1,
    maxQueuedJobs: 1,
    maxQueuedInputBytes: 8192,
    maxQueueWaitMs: 5000,
    runner: async () => {
      currentActive += 1;
      totalRuns += 1;
      peakActive = Math.max(peakActive, currentActive);
      await new Promise<void>((r) => resolvers.push(r));
      currentActive -= 1;
      return {
        valid: true,
        container: 'mp4',
        videoCodec: 'h264',
        audioCodec: 'aac',
        hasAudio: true,
        pixelFormat: 'yuv420p',
        width: 1080,
        height: 1920,
        fps: 30,
        durationSec: 1,
        bitrateBps: 8_000_000,
        fileSizeBytes: 2048,
        fastStart: true,
        audioVideoSyncDeltaSec: 0,
        decodeIntegrityPassed: true,
        errors: [],
      };
    },
  });

  try {
    const j1 = isolatedTc.createJob({ inputPath: fakeInput, inputSizeBytes: 4096, qualityTier: 'high', baseFileName: 'j1' });
    const j2 = isolatedTc.createJob({ inputPath: fakeInput, inputSizeBytes: 4096, qualityTier: 'high', baseFileName: 'j2' });
    assert.equal(j1.status, 'transcoding');
    assert.equal(j2.status, 'queued');
    assert.throws(
      () => isolatedTc.createJob({ inputPath: fakeInput, inputSizeBytes: 4096, qualityTier: 'high', baseFileName: 'j3' }),
      (err: any) => err?.status === 429 && err?.code === 'TRANSCODE_QUEUE_FULL'
    );
    isolatedTc.deleteJob(j2.jobId);
    assert.throws(
      () => isolatedTc.createJob({ inputPath: fakeInput, inputSizeBytes: 99999, qualityTier: 'high', baseFileName: 'big' }),
      (err: any) => err?.status === 503 && err?.code === 'TRANSCODE_QUEUE_BYTES_EXCEEDED'
    );
    assert.equal(peakActive, 1, 'Transcode manager must never exceed maxConcurrentWorkers=1');
    isolatedTc.shutdownAllJobs();
    while (resolvers.length > 0) resolvers.shift()?.();
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(totalRuns, 1);
    assert.throws(
      () => isolatedTc.createJob({ inputPath: fakeInput, inputSizeBytes: 1024, qualityTier: 'high', baseFileName: 'after' }),
      (err: any) => err?.status === 503 && err?.code === 'TRANSCODE_SHUTTING_DOWN'
    );
  } finally {
    if (fs.existsSync(fakeInput)) fs.unlinkSync(fakeInput);
  }

  // 10. uploadBinaryToPresignedS3Url blocks SSRF target, blocks redirect to metadata IP, and streams ReadableStream (not Buffer)
  const tmpFile = path.join(os.tmpdir(), `sec-upload-${Date.now()}.mp4`);
  fs.writeFileSync(tmpFile, Buffer.alloc(64, 1));
  try {
    let fetchCalled = false;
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

    // Redirect hop to private/metadata IP must be rejected before following
    let redirectCalls = 0;
    await assert.rejects(
      () =>
        uploadBinaryToPresignedS3Url(
          'https://storage.example.com/start.mp4',
          tmpFile,
          'video/mp4',
          async (_url, init) => {
            redirectCalls += 1;
            assert.equal(Buffer.isBuffer(init?.body), false, 'Upload body must be streamed, not full Buffer');
            assert.equal(init?.redirect, 'manual');
            return new Response(null, {
              status: 302,
              headers: { location: 'https://169.254.169.254/latest/meta-data/' },
            });
          },
          { lookupFn: async () => [{ address: '52.216.10.20', family: 4 }] }
        ),
      /chuyển hướng Binance S3 không an toàn/
    );
    assert.equal(redirectCalls, 1, 'Redirect to unsafe target must NOT trigger second fetch');
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }

  // 11. BinanceVideoPublishJobManager: idempotency dedup, queue cap (429), cancel, retry backoff on 429
  const bsqVideo = path.join(os.tmpdir(), `sec-bsq-${Date.now()}.mp4`);
  fs.writeFileSync(bsqVideo, Buffer.alloc(1024, 3));
  let bsqRetryCalls = 0;
  try {
    const retryData = await callBinanceSquareOpenApiJson(
      'https://www.binance.com/test',
      'mock-key',
      { ping: 1 },
      {
        retryTransient: true,
        maxAttempts: 2,
        fetchImpl: async () => {
          bsqRetryCalls += 1;
          if (bsqRetryCalls === 1) {
            return new Response('rate limit', { status: 429, headers: { 'retry-after': '1' } });
          }
          return new Response(JSON.stringify({ code: '000000', data: { ok: true } }), { status: 200 });
        },
      }
    );
    assert.equal(retryData.ok, true);
    assert.equal(bsqRetryCalls, 2);

    const bsqMgr = new BinanceVideoPublishJobManager({
      maxConcurrentWorkers: 1,
      maxQueuedJobs: 1,
      lookupFn: async () => [{ address: '52.216.10.20', family: 4 }],
      fetchImpl: () => new Promise<Response>(() => {}),
      probeDurationImpl: async () => 5,
    });
    const b1 = bsqMgr.createJob({
      apiKey: 'mock',
      videoPath: bsqVideo,
      videoFileName: 'a.mp4',
      cleanupVideoPath: false,
      cleanCaption: 'Bitcoin market update #BTC',
      publishTrigger: 'manual',
      idempotencyKey: 'idem-key-12345',
      onPublishedQuotaIncrement: () => ({ postsToday: 1, remainingToday: 99 }),
      onQuotaLimitReached: () => {},
    });
    const b1Dup = bsqMgr.createJob({
      apiKey: 'mock',
      videoPath: bsqVideo,
      videoFileName: 'a.mp4',
      cleanupVideoPath: false,
      cleanCaption: 'Bitcoin market update #BTC',
      publishTrigger: 'manual',
      idempotencyKey: 'idem-key-12345',
      onPublishedQuotaIncrement: () => ({ postsToday: 1, remainingToday: 99 }),
      onQuotaLimitReached: () => {},
    });
    assert.equal(b1Dup.jobId, b1.jobId, 'Idempotency key must return existing active job');

    const b2 = bsqMgr.createJob({
      apiKey: 'mock',
      videoPath: bsqVideo,
      videoFileName: 'b.mp4',
      cleanupVideoPath: false,
      cleanCaption: 'Ethereum market update #ETH',
      publishTrigger: 'manual',
      onPublishedQuotaIncrement: () => ({ postsToday: 2, remainingToday: 98 }),
      onQuotaLimitReached: () => {},
    });
    assert.equal(b2.status, 'queued');
    assert.throws(
      () =>
        bsqMgr.createJob({
          apiKey: 'mock',
          videoPath: bsqVideo,
          videoFileName: 'c.mp4',
          cleanupVideoPath: false,
          cleanCaption: 'Solana market update #SOL',
          publishTrigger: 'manual',
          onPublishedQuotaIncrement: () => ({ postsToday: 3, remainingToday: 97 }),
          onQuotaLimitReached: () => {},
        }),
      (err: any) => err?.status === 429 && err?.code === 'BINANCE_QUEUE_FULL'
    );
    assert.equal(bsqMgr.cancelJob(b2.jobId), true);
    bsqMgr.shutdownAllJobs();
  } finally {
    if (fs.existsSync(bsqVideo)) fs.unlinkSync(bsqVideo);
  }

  // 12. TTS clipping detection metric
  const clippedPcm = Buffer.alloc(4800 * 2);
  for (let i = 0; i < 4800; i++) {
    clippedPcm.writeInt16LE(i % 2 === 0 ? 32767 : -32768, i * 2);
  }
  const clippedMetrics = inspectWavAudioMetrics(ensureWavBuffer(clippedPcm, 24000));
  assert.equal(clippedMetrics.isClipped, true);
  assert.equal(clippedMetrics.isSilent, false);

  // 13. Markdown renderer escapes raw HTML tags safely
  const rendered = parseMarkdown('### Test\n<img src=x onerror=alert(1)> **bold**');
  assert.equal(rendered.includes('<img'), false);
  assert.equal(rendered.includes('&lt;img'), true);
  assert.equal(rendered.includes('<strong'), true);

  // 14. DiskReservationLedger: negative bytes, progressive tryExtend, atomic transfer, clear
  const extLedger = new DiskReservationLedger({
    maxTotalReservedBytes: 256 * 1024 * 1024,
    minFreeHeadroomBytes: 64 * 1024 * 1024,
  });
  const negRes = extLedger.tryReserve('neg', -100, 1024 * 1024 * 1024);
  assert.equal(negRes.ok, false);
  assert.equal(negRes.code, 'INVALID_RESERVATION_SIZE');

  const initRes = extLedger.tryReserve('mp-1', 64 * 1024 * 1024, 512 * 1024 * 1024);
  assert.equal(initRes.ok, true);
  assert.equal(extLedger.getReservedBytes('mp-1'), 64 * 1024 * 1024);

  const growOk = extLedger.tryExtend('mp-1', 128 * 1024 * 1024, 512 * 1024 * 1024);
  assert.equal(growOk.ok, true);
  assert.equal(extLedger.getReservedBytes('mp-1'), 128 * 1024 * 1024);

  const growFail = extLedger.tryExtend('mp-1', 300 * 1024 * 1024, 512 * 1024 * 1024);
  assert.equal(growFail.ok, false);
  assert.equal(growFail.code, 'STORAGE_RESERVATION_FULL');
  assert.equal(extLedger.getReservedBytes('mp-1'), 128 * 1024 * 1024);

  const growNull = extLedger.tryExtend('mp-1', 160 * 1024 * 1024, null);
  assert.equal(growNull.ok, false);
  assert.equal(growNull.code, 'STORAGE_CHECK_UNAVAILABLE');

  extLedger.transfer('mp-1', 'job-1', 96 * 1024 * 1024);
  assert.equal(extLedger.getReservedBytes('mp-1'), 0);
  assert.equal(extLedger.getReservedBytes('job-1'), 96 * 1024 * 1024);
  assert.equal(extLedger.getTotalReservedBytes(), 96 * 1024 * 1024);
  extLedger.clear();
  assert.equal(extLedger.getTotalReservedBytes(), 0);

  // 15. Orphan cover temp dir sweep safely deletes stale directories & symlinks without following targets
  const staleCoverDir = path.join(os.tmpdir(), `binance-video-cover-stale-${Date.now()}`);
  fs.mkdirSync(staleCoverDir, { recursive: true });
  fs.writeFileSync(path.join(staleCoverDir, 'cover.png'), Buffer.from('png'));
  const pastTime = new Date(Date.now() - 60 * 60 * 1000);
  fs.utimesSync(staleCoverDir, pastTime, pastTime);
  const sweptCount = sweepOrphanCoverTempDirs(10 * 60 * 1000);
  assert.ok(sweptCount >= 1);
  assert.equal(fs.existsSync(staleCoverDir), false);

  // 16. TranscodeJobManager onJobCleanup fires on job deletion/shutdown to guarantee reservation release
  const cleanedJobIds: string[] = [];
  const cbInput = path.join(os.tmpdir(), `sec-tc-cb-${Date.now()}.mp4`);
  fs.writeFileSync(cbInput, Buffer.alloc(2048, 7));
  try {
    const cbMgr = new TranscodeJobManager({
      maxConcurrentWorkers: 1,
      maxQueuedJobs: 2,
      runner: () => new Promise(() => {}),
      onJobCleanup: (id) => cleanedJobIds.push(id),
    });
    const cbJob = cbMgr.createJob({
      inputPath: cbInput,
      qualityTier: 'standard',
      baseFileName: 'cb_test',
      inputSizeBytes: 2048,
    });
    assert.equal(cbMgr.deleteJob(cbJob.jobId), true);
    assert.ok(cleanedJobIds.includes(cbJob.jobId), 'onJobCleanup must fire on deleteJob');
    cbMgr.shutdownAllJobs();
  } finally {
    if (fs.existsSync(cbInput)) fs.unlinkSync(cbInput);
  }

  // 17. Binance Square UNKNOWN_REMOTE_RESULT state machine (never fake postId or auto-retry content/add)
  const unkVideo = path.join(os.tmpdir(), `sec-bsq-unk-${Date.now()}.mp4`);
  fs.writeFileSync(unkVideo, Buffer.alloc(1024, 5));
  try {
    for (const mode of ['http504', 'missing_id'] as const) {
      let contentAddAttempts = 0;
      let quotaHits = 0;
      const unkMgr = new BinanceVideoPublishJobManager({
        lookupFn: async () => [{ address: '52.216.10.20', family: 4 }],
        probeDurationImpl: async () => 4,
        extractCoverFrameImpl: async (_vp, cp) => {
          fs.writeFileSync(cp, Buffer.from('cover'));
        },
        videoPollMaxAttempts: 2,
        videoPollIntervalMs: 5,
        coverPollMaxAttempts: 2,
        coverPollIntervalMs: 5,
        fetchImpl: async (input) => {
          const url = String(input);
          if (url.endsWith('/video/preSign')) {
            return new Response(
              JSON.stringify({ code: '000000', data: { presignedUrl: 'https://s3.mock.binance.test/v', fileTicket: 'vt1' } }),
              { status: 200 }
            );
          }
          if (url.startsWith('https://s3.mock.binance.test/')) {
            return new Response('', { status: 200 });
          }
          if (url.endsWith('/image/presignedUrl')) {
            return new Response(
              JSON.stringify({ code: '000000', data: { presignedUrl: 'https://s3.mock.binance.test/c', fileTicket: 'ct1' } }),
              { status: 200 }
            );
          }
          if (url.endsWith('/image/imageStatus')) {
            return new Response(
              JSON.stringify({ code: '000000', data: { status: 1, imageUrl: 'https://cdn.binance.test/c.png' } }),
              { status: 200 }
            );
          }
          if (url.endsWith('/content/add')) {
            contentAddAttempts += 1;
            if (mode === 'http504') {
              return new Response('Gateway Timeout', { status: 504 });
            }
            return new Response(JSON.stringify({ code: '000000', data: {} }), { status: 200 });
          }
          return new Response(JSON.stringify({ code: '999999' }), { status: 500 });
        },
      });

      const created = unkMgr.createJob({
        apiKey: 'mock',
        videoPath: unkVideo,
        videoFileName: 'u.mp4',
        cleanupVideoPath: false,
        cleanCaption: 'Bitcoin H4 market note #Bitcoin #CryptoAnalysis #BTC #BinanceSquare',
        publishTrigger: 'manual',
        onPublishedQuotaIncrement: () => {
          quotaHits += 1;
          return { postsToday: quotaHits, remainingToday: 100 - quotaHits };
        },
        onQuotaLimitReached: () => {},
      });

      let latest = created;
      const deadline = Date.now() + 5000;
      while (
        latest.status !== 'completed' &&
        latest.status !== 'failed' &&
        latest.status !== 'unknown_remote_result' &&
        Date.now() < deadline
      ) {
        const next = await unkMgr.waitForJobChange(created.jobId, latest.updatedAt, 1000);
        if (next) latest = next;
      }

      assert.equal(latest.status, 'unknown_remote_result', `Expected unknown_remote_result for ${mode}`);
      assert.equal(latest.remoteState, 'UNKNOWN_REMOTE_RESULT');
      assert.equal(latest.retryable, false);
      assert.equal(latest.result, undefined, 'Must never fabricate a publish result without confirmed postId');
      assert.equal(contentAddAttempts, 1, 'Must never retry ambiguous content/add automatically');
      assert.equal(quotaHits, 0, 'Must never increment quota on unconfirmed remote publish');

      // cancelJob must preserve unknown_remote_result terminal state
      unkMgr.cancelJob(created.jobId);
      assert.equal(unkMgr.getJobStatus(created.jobId)?.status, 'unknown_remote_result');
      unkMgr.shutdownAllJobs();
    }
  } finally {
    if (fs.existsSync(unkVideo)) fs.unlinkSync(unkVideo);
  }

  // 18. package.json and package-lock.json must stay strictly in sync (protects npm ci)
  const pkgPath = path.resolve(process.cwd(), 'package.json');
  const lockPath = path.resolve(process.cwd(), 'package-lock.json');
  if (fs.existsSync(pkgPath) && fs.existsSync(lockPath)) {
    const pkgJson = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const lockJson = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    const rootDeps = lockJson.packages?.['']?.dependencies || {};
    const rootDevDeps = lockJson.packages?.['']?.devDependencies || {};
    for (const [dep, ver] of Object.entries(pkgJson.dependencies || {})) {
      assert.equal(rootDeps[dep], ver, `Lockfile dependency drift/missing: ${dep}`);
    }
    for (const [dep, ver] of Object.entries(pkgJson.devDependencies || {})) {
      assert.equal(rootDevDeps[dep], ver, `Lockfile devDependency drift/missing: ${dep}`);
    }
  }

  console.log('✅ [PASSED] Security Hardening, DNS SSRF, Streaming S3, Resource Ledger, UNKNOWN_REMOTE_RESULT & Lockfile tests passed!');
}
