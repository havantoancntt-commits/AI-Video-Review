import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  auditBinanceSquarePostSafety,
  auditBinanceSquareVideoSafety,
  BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
  buildBinanceSquareSeoPackage,
  buildBinanceSquareVideoSeoPackage,
  buildInternationalVideoSeoTitle,
  buildSeoBinanceSquareTitle,
  enforceExact4BinanceHashtags,
  enforceUnder500InternationalVideoCaption,
  extractCashtagsAndHashtags,
  formatCryptoReportForBinanceSquare,
  isBinanceSquareHashtagLimitError,
  mapBinanceSquareErrorCode,
  repackCaptionForBinanceHashtagLimit,
  sanitizeBinanceSquareCashtagSymbols,
  selectTop4CryptoHashtags,
  stripInlineHashtagsFromBody,
  stripMarkdownForBinanceSquare,
} from '../src/binanceSquareEngine';
import { isTransientWarmupOrProxyResponse } from '../src/apiClient';
import {
  BINANCE_VIDEO_CHUNK_BYTES,
  BINANCE_VIDEO_DIRECT_MULTIPART_MAX_BYTES,
} from '../src/binanceVideoClient';
import {
  BinanceVideoPublishJobManager,
  extractVideoCoverFrameAsync,
} from '../server/binanceVideoPublisher';
import { getFfmpegBinary } from '../server/tiktokTranscoder';
import type { ReviewReport } from '../src/types';

export async function runBinanceSquareTests(): Promise<void> {
  console.log('🧪 [TEST SUITE 14] Binance Square Auto-Publisher, Async Video Job & 4-Hashtag Engine Tests...');

  const sampleCryptoReview: ReviewReport = {
    id: 'test-crypto-btc-eth',
    reviewMode: 'crypto',
    productName: 'Cấu Trúc Breakout $BTC Khung H4 & Động Lực Dòng Tiền $ETH',
    category: 'Phân tích thị trường Crypto',
    rating: 4.8,
    summary: 'Bitcoin giữ vững hỗ trợ $67,450.25 (+3.42%), lực cầu tổ chức tiếp tục nâng đỡ vùng $66,800.00.',
    pros: ['Động lượng H4 tích cực trên EMA200'],
    cons: ['Áp lực chốt lời ngắn hạn quanh $69,200.00'],
    detailedReview: 'Khung H4 cho thấy $BTC duy trì cấu trúc đáy sau cao hơn đáy trước.',
    marketingScript: '$BTC đang giữ mốc $67,450.25 tăng +3.42%, tỷ lệ R:R 1:2.5 rõ nét trên khung H4.',
    ctaText: 'Theo dõi sát phản ứng giá tại $67,450.25.',
    targetedAudience: 'Crypto Traders',
    cryptoAnalysis: {
      marketType: 'CRYPTO',
      assetTickers: ['BTCUSDT', 'ETHUSDT'],
      marketSentiment: 'BULLISH',
      sentimentLabelVi: 'Tăng giá (Bullish)',
      timeframe: 'H4',
      keyLevelsSummary: {
        support: '$66,800.00 - $67,450.25',
        resistance: '$69,200.00',
        volatilityRange: '+3.42% / -1.85%',
      },
      observedPriceLevels: [
        { asset: 'BTC', metricLabel: 'Hỗ trợ động EMA200', value: '$67,450.25', context: 'Giữ cấu trúc tăng H4' },
        { asset: 'ETH', metricLabel: 'Vùng cân bằng', value: '$3,420.50', context: 'Chờ xác nhận dòng tiền' },
      ],
      keyIndicators: ['EMA 200', 'RSI 64.5'],
      bullishCatalysts: ['Dòng vốn spot ETF duy trì tích cực'],
      riskFactors: ['Rủi ro quét thanh khoản nếu thủng $66,800.00'],
      tradingScenarios: ['Kịch bản chính: Giữ trên $67,450.25 hướng tới $69,200.00 với R:R 1:2.5'],
      nfaDisclaimer: 'Lưu ý (NFA / DYOR): Phân tích dữ liệu biểu đồ thực tế, không phải lời khuyên đầu tư.',
    },
  };

  // 1. Strictly 4 optimized hashtags under diverse inputs
  const tagsBtcEth = selectTop4CryptoHashtags({
    assetTickers: ['BTCUSDT', 'ETHUSDT'],
    marketType: 'CRYPTO',
    marketSentiment: 'BULLISH',
  });
  assert.equal(tagsBtcEth.length, 4, `Must return strictly 4 hashtags, got ${tagsBtcEth.length}: ${tagsBtcEth.join(' ')}`);
  assert.ok(tagsBtcEth.includes('#Bitcoin'), 'Primary BTC ticker must map to #Bitcoin SEO hashtag');
  assert.ok(tagsBtcEth.includes('#Ethereum'), 'Secondary ETH ticker must map to #Ethereum SEO hashtag');
  assert.ok(tagsBtcEth.includes('#CryptoAnalysis'), 'Must include high-discoverability #CryptoAnalysis');

  const tagsMinimal = selectTop4CryptoHashtags({ assetTickers: [] });
  assert.equal(tagsMinimal.length, 4, 'Even with empty tickers, must guarantee strictly 4 hashtags');

  const tagsForexGold = selectTop4CryptoHashtags({
    assetTickers: ['XAU/USD', 'EUR/USD'],
    marketType: 'FOREX',
    marketSentiment: 'NEUTRAL',
  });
  assert.equal(tagsForexGold.length, 4, 'Forex assets must return strictly 4 hashtags');
  assert.ok(tagsForexGold.includes('#XAUUSD') && tagsForexGold.includes('#ForexAnalysis'));

  // 2. SEO Title builder: plain text, ticker + timeframe included, <= 112 chars
  const seoTitleVi = buildSeoBinanceSquareTitle({ review: sampleCryptoReview, language: 'vi' });
  assert.ok(seoTitleVi.length >= 20 && seoTitleVi.length <= 112, `SEO title length out of bounds: ${seoTitleVi.length}`);
  assert.ok(!seoTitleVi.includes('**') && !seoTitleVi.includes('###'), 'SEO title must never contain raw Markdown');
  assert.ok(seoTitleVi.toUpperCase().includes('BTC') && seoTitleVi.toUpperCase().includes('H4'), 'SEO title must index primary ticker and timeframe');

  // 3. Full SEO package preserves verbatim metrics, NFA, SEO headline, and exact 4 hashtags
  const seoPkg = buildBinanceSquareSeoPackage({
    review: sampleCryptoReview,
    style: 'brief',
    language: 'vi',
  });
  assert.equal(seoPkg.hashtags.length, 4);
  assert.equal(seoPkg.safety.exact4Hashtags, true, 'Safety report must confirm exact4Hashtags=true');
  assert.equal(seoPkg.safety.safe, true, 'Verified SEO post must pass Binance Square safety audit');
  assert.ok(seoPkg.content.startsWith(seoPkg.seoTitle), 'Post must start cleanly with SEO title');
  assert.ok(seoPkg.content.includes('$67,450.25'), 'Must preserve $67,450.25 decimal precision verbatim');
  assert.ok(seoPkg.content.includes('+3.42%'), 'Must preserve +3.42% verbatim');
  assert.ok(seoPkg.content.includes('R:R 1:2.5'), 'Must preserve R:R 1:2.5 ratio verbatim');
  assert.ok(!seoPkg.content.includes('**'), 'Post content must have zero Markdown artifacts');

  // 4. Enforce exactly 4 hashtags trims >4 tags and removes duplicate footer tag cluster while preserving numbers
  const messyDraft =
    '**Tiêu đề $BTC H4 tăng +3.42% đạt $67,450.25**\n\nGiữ vùng hỗ trợ R:R 1:2.5.\n\n#BTC #Bitcoin #Eth #CryptoAnalysis #Altcoins #Moon #DYOR';
  const enforced = enforceExact4BinanceHashtags(messyDraft, {
    assetTickers: ['BTCUSDT', 'ETHUSDT'],
    marketType: 'CRYPTO',
    marketSentiment: 'BULLISH',
  });
  assert.equal(enforced.hashtags.length, 4, 'Enforcer must trim 7 noisy hashtags down to exact 4');
  assert.ok(!enforced.content.includes('**'), 'Enforcer must strip Markdown');
  assert.ok(enforced.content.includes('+3.42%') && enforced.content.includes('$67,450.25') && enforced.content.includes('R:R 1:2.5'));
  assert.equal(auditBinanceSquarePostSafety(enforced.content).hashtags.length, 4);

  // 5. Blocked hype claims must still fail safety audit
  const unsafeAudit = auditBinanceSquarePostSafety(
    stripMarkdownForBinanceSquare('Kèo bao win 100% chắc chắn x100 vào nhóm VIP telegram ngay #BTC #Crypto #Alpha #Test')
  );
  assert.equal(unsafeAudit.safe, false, 'Guaranteed win & VIP solicitation must be blocked pre-publish');

  // 6. formatCryptoReportForBinanceSquare alias returns exact 4 hashtags
  const formattedText = formatCryptoReportForBinanceSquare({ review: sampleCryptoReview, style: 'deep_dive' });
  assert.equal(auditBinanceSquarePostSafety(formattedText).hashtags.length, 4);

  // 7. International Video SEO Headline & Strict <= 500-char Video Caption Engine
  const intlHeadline = buildInternationalVideoSeoTitle({ review: sampleCryptoReview, language: 'en' });
  assert.ok(intlHeadline.includes('Bitcoin ($BTC)') && intlHeadline.includes('[H4]'), `Unexpected international headline: ${intlHeadline}`);
  assert.ok(intlHeadline.length <= 130);

  const videoPkg = buildBinanceSquareVideoSeoPackage({
    review: sampleCryptoReview,
    language: 'vi',
  });
  assert.ok(videoPkg.content.length > 80 && videoPkg.content.length <= BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS, `Video SEO caption exceeded 500 chars: ${videoPkg.content.length}`);
  assert.equal(videoPkg.hashtags.length, 4);
  assert.equal(videoPkg.safety.safe, true);
  assert.ok(videoPkg.content.includes('$67,450.25') || videoPkg.content.includes('$66,800.00'), 'Must retain real observed support/price telemetry');
  assert.ok(!videoPkg.content.includes('**'), 'Video caption must contain zero Markdown');

  // 8. Overlong input > 500 chars must compress cleanly at word boundary to <= 500 while preserving all 4 hashtags
  const bloatedVideoDraft = [
    'Bitcoin ($BTC) [H4] Bullish Breakout Structure & Key Liquidity Levels | $67,450.25',
    '$BTC $ETH · TF: H4 · Bias: BULLISH · Support: $66,800.00 - $67,450.25 · Resistance: $69,200.00',
    'Long analytical paragraph discussing institutional ETF spot inflows, open interest expansion across major perpetual venues, liquidity sweeps below local lows, moving average confluence around exponential baselines, macro dollar index consolidation effects, and risk-adjusted continuation triggers across multiple intraday sessions without losing structure. '.repeat(2),
    'NFA / DYOR.',
    '#Bitcoin #Ethereum #CryptoAnalysis #BinanceSquare',
  ].join('\n');
  assert.ok(bloatedVideoDraft.length > 500);
  const compacted = enforceUnder500InternationalVideoCaption(bloatedVideoDraft, {
    assetTickers: ['BTCUSDT', 'ETHUSDT'],
    marketType: 'CRYPTO',
    marketSentiment: 'BULLISH',
  });
  assert.ok(compacted.content.length <= 500, `Compacted caption must be <= 500 chars, got ${compacted.content.length}`);
  assert.equal(compacted.hashtags.length, 4, 'Compression must preserve all 4 hashtags');
  assert.equal(auditBinanceSquareVideoSafety(compacted.content).under500Chars, true);
  assert.equal(auditBinanceSquareVideoSafety(compacted.content).safe, true);

  // 9. Video safety audit blocks captions over 500 chars and maps upload limit code 220014
  const over500Audit = auditBinanceSquareVideoSafety(`${'Bitcoin $BTC market analysis update. '.repeat(20)}#Bitcoin #Ethereum #CryptoAnalysis #BinanceSquare`);
  assert.equal(over500Audit.under500Chars, false);
  assert.equal(over500Audit.safe, false);
  assert.ok(over500Audit.issues.some((i) => i.code === 'VIDEO_SEO_OVER_500_CHARS'));

  const err220014 = mapBinanceSquareErrorCode('220014');
  assert.equal(err220014.status, 429);
  assert.equal(err220014.errorCode, 'BINANCE_SQUARE_UPLOAD_LIMIT');

  const err220094 = mapBinanceSquareErrorCode('220094', 'Hashtag count exceeds the allowed limit');
  assert.equal(err220094.status, 400);
  assert.equal(err220094.errorCode, 'BINANCE_SQUARE_HASHTAG_LIMIT');
  assert.equal(isBinanceSquareHashtagLimitError('220094'), true);
  assert.equal(isBinanceSquareHashtagLimitError('999', 'Hashtag count exceeds the allowed limit'), true);

  // Inline #hashtags in body prose MUST be stripped so total hashtags never leak past footer cap
  const leakyBodyDraft = [
    'Bitcoin ($BTC) [H4] Breakout Watch | $67,450.25',
    'Watching #Bitcoin and #Ethereum momentum while ranked #1 on volume. See https://binance.com#chart',
    'NFA / DYOR.',
    '#Bitcoin #Ethereum #CryptoAnalysis #BinanceSquare',
  ].join('\n');
  const strippedProse = stripInlineHashtagsFromBody(leakyBodyDraft);
  assert.ok(strippedProse.includes('Watching Bitcoin and Ethereum'));
  assert.ok(strippedProse.includes('#1'), 'Pure numeric markers (#1) must remain intact');
  assert.ok(strippedProse.includes('https://binance.com#chart'), 'URL anchor must remain intact');

  const enforcedNoInlineLeak = enforceExact4BinanceHashtags(leakyBodyDraft, {
    assetTickers: ['BTCUSDT', 'ETHUSDT'],
    marketType: 'CRYPTO',
    marketSentiment: 'BULLISH',
  });
  assert.equal(
    extractCashtagsAndHashtags(enforcedNoInlineLeak.content).hashtags.length,
    4,
    'Inline #hashtags must not stack with footer hashtags'
  );

  // Cashtag neutralization turns $BTC -> BTC while leaving observed price $67,450.25 100% verbatim
  const neutralizedText = sanitizeBinanceSquareCashtagSymbols('$BTC/$ETH holding $67,450.25 (+3.42%) above $3,420.50');
  assert.equal(neutralizedText, 'BTC/ETH holding $67,450.25 (+3.42%) above $3,420.50');

  // repackCaptionForBinanceHashtagLimit compacts clean tiers (3, 2, 1, 0) while preserving <= 500 chars
  const packed3 = repackCaptionForBinanceHashtagLimit(videoPkg.content, 3, {
    preferredHashtags: videoPkg.hashtags,
    maxChars: BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
  });
  assert.equal(packed3.hashtags.length, 3);
  assert.equal(extractCashtagsAndHashtags(packed3.content).hashtags.length, 3);
  assert.ok(packed3.content.length <= BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS);

  const packed0 = repackCaptionForBinanceHashtagLimit(videoPkg.content, 0, {
    stripCashtagSymbols: true,
    maxChars: BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS,
  });
  assert.equal(packed0.hashtags.length, 0);
  assert.equal(extractCashtagsAndHashtags(packed0.content).hashtags.length, 0);
  assert.ok(packed0.content.includes('$67,450.25') || packed0.content.includes('$66,800.00'));

  // 10. Proxy 413 HTML response must NOT be retried as warmup HTML, and chunk size < Cloud Run 32MB ceiling
  assert.ok(BINANCE_VIDEO_DIRECT_MULTIPART_MAX_BYTES <= 16 * 1024 * 1024);
  assert.ok(BINANCE_VIDEO_CHUNK_BYTES < 12 * 1024 * 1024);
  const html413 = new Response('<html>413 Request Entity Too Large</html>', {
    status: 413,
    headers: { 'content-type': 'text/html' },
  });
  assert.equal(await isTransientWarmupOrProxyResponse(html413), false);

  // 11. Async BinanceVideoPublishJobManager + Real FFmpeg Cover Extraction + contentType=3 Payload Test
  const tmpTestDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bsq-video-test-'));
  try {
    const sampleMp4 = path.join(tmpTestDir, 'sample_crypto_clip.mp4');
    const sampleCover = path.join(tmpTestDir, 'sample_cover.png');
    execFileSync(
      getFfmpegBinary(),
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'color=c=0x0b1220:s=360x640:d=1.6',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        sampleMp4,
      ],
      { stdio: 'ignore', timeout: 20000 }
    );
    assert.ok(fs.existsSync(sampleMp4) && fs.statSync(sampleMp4).size > 500);

    // Verify async cover extraction works cleanly on real generated MP4
    await extractVideoCoverFrameAsync(sampleMp4, sampleCover, 1.6);
    assert.ok(fs.existsSync(sampleCover) && fs.statSync(sampleCover).size > 200);

    const capturedPayloads: Array<{ url: string; method: string; body?: any }> = [];
    let quotaCount = 0;

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = init?.method || 'GET';
      const parsedBody =
        typeof init?.body === 'string'
          ? (() => {
              try {
                return JSON.parse(init.body);
              } catch {
                return init.body;
              }
            })()
          : undefined;
      capturedPayloads.push({ url, method, body: parsedBody });

      if (url.endsWith('/video/preSign')) {
        return new Response(
          JSON.stringify({
            code: '000000',
            data: { presignedUrl: 'https://s3.mock.binance.test/video-upload', fileTicket: 'vid_ticket_999' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.startsWith('https://s3.mock.binance.test/')) {
        return new Response('', { status: 200 });
      }
      if (url.endsWith('/image/imageStatus')) {
        const ticket = parsedBody?.fileTicket;
        if (ticket === 'img_ticket_888') {
          return new Response(
            JSON.stringify({
              code: '000000',
              data: { status: 1, imageUrl: 'https://cdn.binance.test/cover_888.png' },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({ code: '000000', data: { status: 1 } }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.endsWith('/image/presignedUrl')) {
        return new Response(
          JSON.stringify({
            code: '000000',
            data: { presignedUrl: 'https://s3.mock.binance.test/cover-upload', fileTicket: 'img_ticket_888' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.endsWith('/content/add')) {
        return new Response(
          JSON.stringify({ code: '000000', data: { id: '3344556677' } }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ code: '999999', message: 'Unexpected URL' }), { status: 500 });
    };

    const manager = new BinanceVideoPublishJobManager({
      fetchImpl: mockFetch,
      lookupFn: async () => [{ address: '52.216.10.20', family: 4 }],
      videoPollMaxAttempts: 3,
      videoPollIntervalMs: 10,
      coverPollMaxAttempts: 3,
      coverPollIntervalMs: 10,
    });

    const initialJob = manager.createJob({
      apiKey: 'mock-test-key',
      videoPath: sampleMp4,
      videoFileName: 'sample_crypto_clip.mp4',
      cleanupVideoPath: false,
      cleanCaption: videoPkg.content,
      seoTitle: videoPkg.seoTitle,
      preferredHashtags: videoPkg.hashtags,
      publishTrigger: 'auto_export',
      onPublishedQuotaIncrement: () => {
        quotaCount += 1;
        return { postsToday: quotaCount, remainingToday: 100 - quotaCount };
      },
      onQuotaLimitReached: () => {},
    });

    assert.ok(initialJob.jobId);
    assert.equal(initialJob.status, 'queued');

    // Wait via long-poll until completion
    let latest = initialJob;
    const deadline = Date.now() + 10000;
    while (latest.status !== 'completed' && latest.status !== 'failed' && Date.now() < deadline) {
      const next = await manager.waitForJobChange(initialJob.jobId, latest.updatedAt, 1500);
      assert.ok(next);
      latest = next;
    }

    assert.equal(latest.status, 'completed', `Expected completed job, got ${latest.status}: ${latest.error}`);
    assert.equal(latest.progress, 100);
    assert.equal(latest.result?.postId, '3344556677');
    assert.equal(latest.result?.publishType, 'video');
    assert.equal(latest.result?.coverUploaded, true);
    assert.equal(latest.result?.hashtags.length, 4);
    assert.equal(quotaCount, 1);

    // Verify exact content/add payload had contentType=3, fileTicket, cover, videoTimeSeconds, bodyTextOnly
    const contentAddCall = capturedPayloads.find((c) => c.url.endsWith('/content/add'));
    assert.ok(contentAddCall?.body);
    assert.equal(contentAddCall.body.contentType, 3);
    assert.equal(contentAddCall.body.fileTicket, 'vid_ticket_999');
    assert.equal(contentAddCall.body.cover, 'https://cdn.binance.test/cover_888.png');
    assert.equal(contentAddCall.body.isPublish, true);
    assert.ok(contentAddCall.body.videoTimeSeconds >= 1);
    assert.ok(contentAddCall.body.bodyTextOnly.length <= BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS);
    assert.equal(fs.existsSync(sampleMp4), true, 'cleanupVideoPath=false must preserve transcoder MP4 file');

    // Verify quota-limit 220009 error mapping marks job failed cleanly without crashing
    let quotaHitTriggered = false;
    const failManager = new BinanceVideoPublishJobManager({
      lookupFn: async () => [{ address: '52.216.10.20', family: 4 }],
      fetchImpl: async () =>
        new Response(JSON.stringify({ code: '220009', message: 'Daily quota exceeded' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    });
    const failJob = failManager.createJob({
      apiKey: 'mock-test-key',
      videoPath: sampleMp4,
      videoFileName: 'sample_crypto_clip.mp4',
      cleanupVideoPath: false,
      cleanCaption: videoPkg.content,
      publishTrigger: 'manual',
      onPublishedQuotaIncrement: () => ({ postsToday: 1, remainingToday: 99 }),
      onQuotaLimitReached: () => {
        quotaHitTriggered = true;
      },
    });
    let failLatest = failJob;
    const failDeadline = Date.now() + 5000;
    while (failLatest.status !== 'completed' && failLatest.status !== 'failed' && Date.now() < failDeadline) {
      const next = await failManager.waitForJobChange(failJob.jobId, failLatest.updatedAt, 1000);
      if (next) failLatest = next;
    }
    assert.equal(failLatest.status, 'failed');
    assert.equal(failLatest.errorCode, 'BINANCE_SQUARE_DAILY_LIMIT');
    assert.equal(quotaHitTriggered, true);

    // 12. Verify automatic 220094 self-healing retry in BinanceVideoPublishJobManager:
    // Reject 4 hashtags with 220094 ("Hashtag count exceeds the allowed limit"), accept <= 3 hashtags,
    // and confirm video & cover are ONLY uploaded ONCE (no re-upload on retry).
    let videoUploadCount220094 = 0;
    let coverUploadCount220094 = 0;
    const contentAddPayloads220094: any[] = [];
    let quota220094 = 0;

    const mock220094Fetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const body =
        typeof init?.body === 'string'
          ? (() => {
              try {
                return JSON.parse(init.body);
              } catch {
                return init.body;
              }
            })()
          : undefined;

      if (url.endsWith('/video/preSign')) {
        videoUploadCount220094 += 1;
        return new Response(
          JSON.stringify({
            code: '000000',
            data: { presignedUrl: 'https://s3.mock.binance.test/video-220094', fileTicket: 'vid_ticket_220094' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.startsWith('https://s3.mock.binance.test/')) {
        return new Response('', { status: 200 });
      }
      if (url.endsWith('/image/presignedUrl')) {
        coverUploadCount220094 += 1;
        return new Response(
          JSON.stringify({
            code: '000000',
            data: { presignedUrl: 'https://s3.mock.binance.test/cover-220094', fileTicket: 'img_ticket_220094' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.endsWith('/image/imageStatus')) {
        return new Response(
          JSON.stringify({
            code: '000000',
            data: { status: 1, imageUrl: 'https://cdn.binance.test/cover_220094.png' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.endsWith('/content/add')) {
        contentAddPayloads220094.push(body);
        const sentTags = extractCashtagsAndHashtags(String(body?.bodyTextOnly || '')).hashtags;
        if (sentTags.length > 3) {
          return new Response(
            JSON.stringify({ code: '220094', message: 'Hashtag count exceeds the allowed limit' }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({ code: '000000', data: { id: '9988776655' } }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ code: '999999', message: 'Unexpected URL' }), { status: 500 });
    };

    const healManager = new BinanceVideoPublishJobManager({
      fetchImpl: mock220094Fetch,
      lookupFn: async () => [{ address: '52.216.10.20', family: 4 }],
      videoPollMaxAttempts: 2,
      videoPollIntervalMs: 10,
      coverPollMaxAttempts: 2,
      coverPollIntervalMs: 10,
    });
    const healJob = healManager.createJob({
      apiKey: 'mock-test-key',
      videoPath: sampleMp4,
      videoFileName: 'sample_crypto_clip.mp4',
      cleanupVideoPath: false,
      cleanCaption: videoPkg.content,
      seoTitle: videoPkg.seoTitle,
      preferredHashtags: videoPkg.hashtags,
      publishTrigger: 'auto_export',
      onPublishedQuotaIncrement: () => {
        quota220094 += 1;
        return { postsToday: quota220094, remainingToday: 100 - quota220094 };
      },
      onQuotaLimitReached: () => {},
    });

    let healLatest = healJob;
    const healDeadline = Date.now() + 8000;
    while (healLatest.status !== 'completed' && healLatest.status !== 'failed' && Date.now() < healDeadline) {
      const next = await healManager.waitForJobChange(healJob.jobId, healLatest.updatedAt, 1000);
      if (next) healLatest = next;
    }

    assert.equal(healLatest.status, 'completed', `Expected 220094 self-heal to complete, got ${healLatest.status}: ${healLatest.error}`);
    assert.equal(healLatest.result?.postId, '9988776655');
    assert.equal(healLatest.result?.hashtags.length, 3, 'Self-healed result must report actual accepted 3 hashtags');
    assert.ok(healLatest.result?.charCount && healLatest.result.charCount <= BINANCE_SQUARE_VIDEO_SEO_MAX_CHARS);
    assert.ok(healLatest.result?.publishStatusNote?.includes('220094'));
    assert.equal(videoUploadCount220094, 1, 'Video MP4 must be uploaded only once');
    assert.equal(coverUploadCount220094, 1, 'Cover image must be uploaded only once');
    assert.equal(contentAddPayloads220094.length, 2, 'content/add should retry once with 3 hashtags');
    assert.equal(quota220094, 1);
  } finally {
    fs.rmSync(tmpTestDir, { recursive: true, force: true });
  }

  console.log('✅ [PASSED] Binance Square Video Auto-Publisher, Async Job Queue & 4-Hashtag Tests passed!\n');
}

