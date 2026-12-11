import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ThinkingLevel } from '@google/genai';
import {
  fetchWithWarmupRetry,
  safeParseJSON,
  waitForBackendReady,
  isWarmupOrHtmlPayload,
  isTransientConnectionMessage,
  ApiParseError,
} from '../src/apiClient';
import {
  buildSafeModelConfig,
  classifyAiErrorResponse,
  pickOrderedFailoverModels,
  sanitizeMonotonicSubtitles,
  stripBase64DataUriPrefix,
  validateBase64FileSignature,
} from '../server/securityAndModeUtils';
import {
  buildModeAwareQuickHooks,
  computeReviewReadinessReport,
  getModeCtaActionMeta,
  parseHighlightTimestampSec,
} from '../src/reviewIntelligenceEngine';
import {
  auditBinanceSquarePostSafety,
  formatCryptoReportForBinanceSquare,
  mapBinanceSquareErrorCode,
  normalizeBinanceSquareCashtag,
  stripMarkdownForBinanceSquare,
} from '../src/binanceSquareEngine';

function mockResponse(body: string, status = 200, contentType = 'application/json'): Response {
  return new Response(body, {
    status,
    headers: { 'content-type': contentType },
  });
}

export async function runApiResilienceTests(): Promise<void> {
  console.log('--- Running API Warmup Resilience & UI Guard Tests ---');

  // 1. Warmup HTML detection & false-positive prevention on valid JSON
  assert.equal(
    isWarmupOrHtmlPayload('text/html; charset=utf-8', '<!DOCTYPE html><html>Please wait while your application starts</html>'),
    true
  );
  assert.equal(
    isWarmupOrHtmlPayload('text/plain', 'Please wait while your application starts...'),
    true
  );
  assert.equal(
    isWarmupOrHtmlPayload('application/json', '{"status":"ok","message":"application starts fast"}'),
    false,
    'Valid JSON payload containing "application starts" text must NOT be misclassified as warmup HTML'
  );
  assert.equal(
    isWarmupOrHtmlPayload('', '{"ok":true}'),
    false,
    'JSON body without explicit content-type header must NOT be misclassified as HTML warmup'
  );

  // 2. waitForBackendReady ignores HTML warmup on /api/health until JSON {status:"ok"} arrives
  let healthHits = 0;
  const readyResult = await waitForBackendReady({
    maxAttempts: 4,
    delaysMs: [10, 10, 10],
    fetchImpl: async () => {
      healthHits += 1;
      if (healthHits < 3) {
        return mockResponse('<html><body>Please wait while your application starts</body></html>', 200, 'text/html');
      }
      return mockResponse(JSON.stringify({ status: 'ok', time: Date.now() }), 200, 'application/json');
    },
  });
  assert.equal(readyResult, true);
  assert.equal(healthHits, 3, 'Should wait until /api/health actually returns JSON {status:"ok"}');

  // 3. fetchWithWarmupRetry waits for /api/health readiness before replaying main API call
  let apiCalls = 0;
  let healthCalls = 0;
  const mockFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.startsWith('/api/health')) {
      healthCalls += 1;
      if (healthCalls === 1) {
        return mockResponse('<html>Please wait while your application starts</html>', 200, 'text/html');
      }
      return mockResponse('{"status":"ok"}', 200, 'application/json');
    }
    apiCalls += 1;
    if (apiCalls === 1) {
      return mockResponse('<!DOCTYPE html><html>Please wait while your application starts</html>', 200, 'text/html');
    }
    return mockResponse(JSON.stringify({ success: true, audioBase64: 'AAA=' }), 200, 'application/json');
  };

  const finalRes = await fetchWithWarmupRetry(
    '/api/generate-tts',
    { method: 'POST', body: '{}' },
    {
      maxWarmupRetries: 3,
      retryDelaysMs: [5, 5, 5],
      healthPollAttempts: 3,
      healthPollDelaysMs: [5, 5],
      fetchImpl: mockFetch,
    }
  );
  const parsedOk = await safeParseJSON(finalRes, 'Fallback error');
  assert.equal(apiCalls, 2);
  assert.equal(healthCalls, 2);
  assert.equal(parsedOk.success, true);
  assert.equal(parsedOk.audioBase64, 'AAA=');

  // 4. Real 400/500 JSON errors must NOT trigger warmup retries
  let badReqCalls = 0;
  const jsonErrRes = await fetchWithWarmupRetry(
    '/api/analyze-video',
    { method: 'POST' },
    {
      maxWarmupRetries: 3,
      retryDelaysMs: [5, 5],
      fetchImpl: async () => {
        badReqCalls += 1;
        return mockResponse(JSON.stringify({ error: 'Thiếu dữ liệu video đầu vào' }), 400, 'application/json');
      },
    }
  );
  assert.equal(badReqCalls, 1, '400 application/json response must return immediately without warmup retry');
  const errPayload = await safeParseJSON(jsonErrRes, 'Default error');
  assert.equal(errPayload.error, 'Thiếu dữ liệu video đầu vào');

  // 4b. Structured JSON 502/503/504 API responses (e.g. Binance Square key missing or gateway error) must NOT masquerade as HTML warmup
  let json503Calls = 0;
  const json503Res = await fetchWithWarmupRetry(
    '/api/crypto/binance-square/publish',
    { method: 'POST' },
    {
      maxWarmupRetries: 3,
      retryDelaysMs: [5, 5],
      fetchImpl: async () => {
        json503Calls += 1;
        return mockResponse(
          JSON.stringify({
            success: false,
            error: 'Chưa cấu hình khóa BINANCE_SQUARE_API_KEY trong Settings > Secrets.',
            code: 'MISCONFIGURED_BINANCE_SQUARE_KEY',
            retryable: false,
          }),
          503,
          'application/json'
        );
      },
    }
  );
  assert.equal(json503Calls, 1, 'Structured 503 application/json must return immediately instead of waiting for warmup');
  const parsed503 = await safeParseJSON(json503Res, 'Default error');
  assert.equal(parsed503.code, 'MISCONFIGURED_BINANCE_SQUARE_KEY');

  // 5. Fallback safeParseJSON throws structured transient error if proxy stays HTML
  const htmlOnlyRes = mockResponse('<!doctype html><html>Please wait while your application starts</html>', 200, 'text/html');
  await assert.rejects(
    async () => {
      await safeParseJSON(htmlOnlyRes, 'Fallback');
    },
    (err: any) => {
      assert.ok(err instanceof ApiParseError);
      assert.equal(err.isTransientWarmup, true);
      assert.equal(isTransientConnectionMessage(err.message), true);
      return true;
    }
  );

  // 6. Verify no leaked platform branding remains in UI source files
  const srcRoot = path.resolve(process.cwd(), 'src');
  const walkTs = (dir: string): string[] => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    return entries.flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return walkTs(full);
      if (/\.(ts|tsx)$/.test(entry.name)) return [full];
      return [];
    });
  };
  for (const filePath of walkTs(srcRoot)) {
    const content = fs.readFileSync(filePath, 'utf8');
    assert.equal(
      /AI Studio|Google AI/i.test(content),
      false,
      `Found leaked platform branding string in ${path.relative(process.cwd(), filePath)}`
    );
  }

  // 7. Ordered multi-model failover skips cooling-down primary & fallback models
  const ordered = pickOrderedFailoverModels(
    ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'],
    'gemini-4-hydrogen',
    (m) => m === 'gemini-4-hydrogen' || m === 'gemini-3.8-flash'
  );
  assert.deepEqual(ordered, [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-2.5-flash',
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
  ]);

  // 8. QuickTime MOV (moov atom) mobile upload passes video signature verification
  const movHeaderBuf = Buffer.from([0x00, 0x00, 0x00, 0x20, 0x6d, 0x6f, 0x6f, 0x76, 0x00, 0x00, 0x00, 0x10]);
  const movSig = validateBase64FileSignature(movHeaderBuf.toString('base64'), ['video/mp4', 'video/webm', 'video/quicktime']);
  assert.equal(movSig.valid, true);
  assert.equal(movSig.detected, 'video/quicktime');

  // 9. gemini-4-* sets ThinkingLevel.LOW (stripping legacy sampling/budget) & gemini-2.5-* disables thinkingBudget
  const cfg4 = buildSafeModelConfig('gemini-4-hydrogen', {
    responseMimeType: 'application/json',
    temperature: 0.7,
    topP: 0.9,
  });
  assert.deepEqual(cfg4.thinkingConfig, { thinkingLevel: ThinkingLevel.LOW });
  assert.equal('temperature' in cfg4, false);
  assert.equal('topP' in cfg4, false);
  assert.equal('thinkingBudget' in (cfg4.thinkingConfig || {}), false);

  const cfg25 = buildSafeModelConfig('gemini-2.5-flash', { responseMimeType: 'application/json' });
  assert.deepEqual(cfg25.thinkingConfig, { thinkingBudget: 0 });
  const cfgLite = buildSafeModelConfig('gemini-3.5-flash-lite', { responseMimeType: 'application/json' });
  assert.equal('thinkingConfig' in cfgLite, false);

  // 9b. Server code must not contain invalid 404 model IDs or a 10000ms cap on /api/analyze-video
  const serverSource = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  const ttsEngineSource = fs.readFileSync(path.resolve(process.cwd(), 'server/saigonTtsEngine.ts'), 'utf8');
  assert.equal(/gemini-3\.8-flash["']|gemini-3\.1-flash-lite["']/.test(serverSource), false);
  assert.equal(/gemini-3\.1-flash-lite["']/.test(ttsEngineSource), false);
  assert.equal(
    /app\.post\("\/api\/analyze-video"[\s\S]*?PRIMARY_TEXT_VISION_MODEL,\s*true,\s*10000\s*\)/.test(serverSource),
    false,
    '/api/analyze-video must allow >= 30s per attempt instead of 10000ms'
  );

  // 10. classifyAiErrorResponse maps timeout/quota/unavailable/generic errors cleanly
  const timeoutErr = classifyAiErrorResponse(new Error('REQUEST_TIMEOUT after 22000ms on gemini-2.5-flash'), 'Fallback');
  assert.equal(timeoutErr.status, 504);
  assert.equal(timeoutErr.body.code, 'AI_TIMEOUT');
  const quotaErr = classifyAiErrorResponse({ status: 429, message: 'RESOURCE_EXHAUSTED' }, 'Fallback');
  assert.equal(quotaErr.status, 429);
  assert.equal(quotaErr.body.code, 'QUOTA_EXHAUSTED');

  // 11. parseHighlightTimestampSec parses [MM:SS], MM:SS, and NNs formats
  assert.equal(parseHighlightTimestampSec('[00:14] Cận cảnh đường chỉ may sắc nét'), 14);
  assert.equal(parseHighlightTimestampSec('Góc quay 1:05 cho thấy toàn cảnh phòng khách'), 65);
  assert.equal(parseHighlightTimestampSec('8.5s mở nắp hộp thực tế'), 8.5);
  assert.equal(parseHighlightTimestampSec('Không chứa mốc thời gian'), null);

  // 12. Mode isolation on quick hooks & CTA meta (no sales/commerce leakage into normal/civic/crypto/realestate)
  for (const mode of ['normal', 'civic', 'crypto', 'realestate'] as const) {
    const hooks = buildModeAwareQuickHooks({ productName: 'Clip Demo', mode, language: 'vi' });
    assert.equal(hooks.length, 4);
    for (const h of hooks) {
      assert.equal(
        /(giỏ hàng|vội mua|người bán|chốt đơn|săn sale)/i.test(`${h.bannerText} ${h.spokenHook}`),
        false,
        `Detected commerce phrase leakage in mode ${mode}: ${h.spokenHook}`
      );
    }
    const ctaMeta = getModeCtaActionMeta(mode, 'vi');
    assert.equal(/(bán hàng|giỏ hàng)/i.test(`${ctaMeta.kicker} ${ctaMeta.actionLabel}`), false);
  }

  // 13. computeReviewReadinessReport produces accurate pacing & check counts
  const readiness = computeReviewReadinessReport({
    review: {
      id: 'rev_1',
      reviewMode: 'civic',
      productName: 'Ghi nhận giao thông ngã tư',
      category: 'An toàn giao thông',
      rating: 4.5,
      summary: 'Tổng hợp khách quan tình huống giao thông.',
      pros: ['Hình ảnh biển số & vạch kẻ đường rõ nét'],
      cons: ['Thiếu góc quay toàn cảnh trước va chạm'],
      detailedReview: 'Phân cảnh chi tiết',
      marketingScript: 'Mọi người quan sát kỹ tình huống giao thông thực tế trong đoạn ghi hình này để cùng nâng cao ý thức an toàn khi tham gia lưu thông trên đường phố đông đúc hàng ngày nha cả nhà ơi luôn nè.',
      ctaText: 'Chung tay giữ gìn văn hóa giao thông an toàn.',
      targetedAudience: 'Người tham gia giao thông',
      observedVisuals: ['Vạch kẻ đường liên tục', 'Đèn tín hiệu màu đỏ'],
      unverifiedNotes: ['Thời điểm cụ thể trong ngày chưa hiển thị'],
    },
    editedScript: 'Mọi người quan sát kỹ tình huống giao thông thực tế trong đoạn ghi hình này để cùng nâng cao ý thức an toàn khi tham gia lưu thông trên đường phố đông đúc hàng ngày nha cả nhà ơi luôn nè.',
    hookBannerText: 'CẢNH BÁO HIỆN TRƯỜNG: TÌNH HUỐNG MẤT AN TOÀN CẦN LƯU Ý',
    durationSec: 16,
    subtitleCount: 5,
    mode: 'civic',
    language: 'vi',
  });
  assert.equal(readiness.verifiedVisualsCount, 2);
  assert.equal(readiness.unverifiedCount, 1);
  assert.equal(readiness.subtitleCount, 5);
  assert.ok(readiness.passedChecksCount >= 4);

  // 14. stripMarkdownForBinanceSquare removes Markdown & internal director tags cleanly
  const cleanedPost = stripMarkdownForBinanceSquare(
    '[SIÊU HOOK MỞ ĐẦU] ### Phân tích **BTC** hôm nay\n- Vùng hỗ trợ `64,500`\n[SFX: ting]'
  );
  assert.equal(cleanedPost.includes('**'), false);
  assert.equal(cleanedPost.includes('###'), false);
  assert.equal(cleanedPost.includes('SIÊU HOOK'), false);
  assert.equal(cleanedPost.includes('SFX:'), false);
  assert.ok(cleanedPost.includes('• Vùng hỗ trợ 64,500'));

  // 15. normalizeBinanceSquareCashtag converts crypto tickers to $TICKER and preserves FX pairs
  assert.equal(normalizeBinanceSquareCashtag('BTCUSDT'), '$BTC');
  assert.equal(normalizeBinanceSquareCashtag('$eth'), '$ETH');
  assert.equal(normalizeBinanceSquareCashtag('EUR/USD'), 'EUR/USD');
  assert.equal(normalizeBinanceSquareCashtag('XAU'), 'XAU');

  // 16. auditBinanceSquarePostSafety blocks guaranteed returns & off-platform VIP solicitation
  const blockedProfit = auditBinanceSquarePostSafety('$BTC kèo bao win cam kết lợi nhuận 100% không rủi ro!');
  assert.equal(blockedProfit.safe, false);
  assert.ok(blockedProfit.issues.some((i) => i.code === 'GUARANTEED_RETURNS_CLAIM'));

  const blockedVip = auditBinanceSquarePostSafety('$ETH nhắn tin ngay để vào nhóm VIP nhận kèo riêng.');
  assert.equal(blockedVip.safe, false);
  assert.ok(blockedVip.issues.some((i) => i.code === 'OFF_PLATFORM_VIP_SOLICITATION'));

  // 17. formatCryptoReportForBinanceSquare emits plain-text compliant posts in all 3 styles
  for (const postStyle of ['brief', 'deep_dive', 'script_summary'] as const) {
    const formatted = formatCryptoReportForBinanceSquare({
      style: postStyle,
      language: 'vi',
      editedScript: 'Cập nhật nhanh vùng giá BTC trên khung 4H đang kiểm định lại kháng cự gần nhất.',
      review: {
        id: 'crypto_1',
        reviewMode: 'crypto',
        productName: 'Bitcoin BTCUSDT Khung 4H',
        category: 'Crypto Technical',
        rating: 4.5,
        summary: 'Cấu trúc giá BTC đang tích lũy quanh vùng thanh khoản trọng tâm.',
        pros: ['Volume ổn định'],
        cons: ['Kháng cự mạnh phía trên'],
        detailedReview: 'Chi tiết kỹ thuật',
        marketingScript: 'Kịch bản phân tích thị trường khách quan.',
        ctaText: 'Theo dõi thêm.',
        targetedAudience: 'Traders',
        cryptoAnalysis: {
          marketType: 'CRYPTO',
          assetTickers: ['BTCUSDT', 'ETH'],
          marketSentiment: 'NEUTRAL',
          timeframe: '4H',
          keyLevelsSummary: {
            support: '$63,800',
            resistance: '$66,400',
            volatilityRange: '4.1%',
          },
          observedPriceLevels: [
            { asset: 'BTC', metricLabel: 'EMA50', value: '$64,200', context: 'Khung 4H' },
          ],
          keyIndicators: ['EMA50', 'RSI Trung tính'],
          bullishCatalysts: ['Dòng tiền Spot giữ vững nền giá'],
          riskFactors: ['Áp lực chốt lời quanh kháng cự'],
          tradingScenarios: ['Giữ trên hỗ trợ thì ưu tiên quan sát nhịp hồi'],
          nfaDisclaimer: 'Thông tin chỉ mang tính tham khảo khách quan, không phải lời khuyên đầu tư (NFA).',
        },
      },
    });
    const postSafety = auditBinanceSquarePostSafety(formatted);
    assert.equal(postSafety.safe, true, `Formatted Binance Square post failed safety for style=${postStyle}`);
    assert.equal(postSafety.hasMarkdownLeak, false);
    assert.ok(postSafety.cashtags.includes('$BTC'));
    assert.ok(postSafety.cashtags.includes('$ETH'));
  }

  // 18. mapBinanceSquareErrorCode maps official OpenAPI error codes clearly
  assert.equal(mapBinanceSquareErrorCode('220003').status, 401);
  assert.equal(mapBinanceSquareErrorCode('220004').errorCode, 'BINANCE_SQUARE_KEY_EXPIRED');
  assert.equal(mapBinanceSquareErrorCode('220009').status, 429);
  assert.equal(mapBinanceSquareErrorCode('20002').status, 400);
  assert.equal(mapBinanceSquareErrorCode('10005').status, 403);

  // 19. Secret hygiene scan: no hardcoded screenshot API key prefix or client-side Binance key anywhere
  const workspaceFilesToCheck = [
    ...walkTs(srcRoot),
    ...walkTs(path.resolve(process.cwd(), 'server')),
    path.resolve(process.cwd(), 'server.ts'),
    path.resolve(process.cwd(), '.env.example'),
  ];
  for (const filePath of workspaceFilesToCheck) {
    const raw = fs.readFileSync(filePath, 'utf8');
    assert.equal(
      /ae3772800bc/i.test(raw),
      false,
      `Found hardcoded API key literal in ${path.relative(process.cwd(), filePath)}`
    );
  }

  // 20. stripBase64DataUriPrefix cleanly strips Data URI headers and whitespace for Gemini inlineData
  assert.equal(
    stripBase64DataUriPrefix('  data:image/jpeg;base64,/9j/4AAQSkZJRg==  '),
    '/9j/4AAQSkZJRg=='
  );
  assert.equal(
    stripBase64DataUriPrefix('data:video/quicktime;base64,AAAAIGZ0eXBxdCAg'),
    'AAAAIGZ0eXBxdCAg'
  );
  assert.equal(stripBase64DataUriPrefix('  iVBORw0KGgoAAAANSUhEUg== '), 'iVBORw0KGgoAAAANSUhEUg==');

  // 21. validateBase64FileSignature accepts video/quicktime and server /api/suggest-product supports MOV + prefix stripping
  const movHeaderBase64 = Buffer.from([
    0x00, 0x00, 0x00, 0x20, 0x6d, 0x6f, 0x6f, 0x76, // size + 'moov'
    0x00, 0x00, 0x00, 0x10, 0x6d, 0x76, 0x68, 0x64,
  ]).toString('base64');
  const movDataUriSig = validateBase64FileSignature(`data:video/quicktime;base64,${movHeaderBase64}`, [
    'video/mp4',
    'video/webm',
    'video/quicktime',
  ]);
  assert.equal(movDataUriSig.valid, true);
  assert.equal(movDataUriSig.detected, 'video/quicktime');

  const serverSourceForSuggest = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  const suggestRouteStart = serverSourceForSuggest.indexOf('app.post("/api/suggest-product"');
  const suggestRouteEnd = serverSourceForSuggest.indexOf('function cleanTextForSpeech', suggestRouteStart);
  const suggestRouteSlice = serverSourceForSuggest.slice(suggestRouteStart, suggestRouteEnd);
  assert.ok(
    suggestRouteSlice.includes("'video/quicktime'"),
    '/api/suggest-product must allow video/quicktime'
  );
  assert.ok(
    suggestRouteSlice.includes('stripBase64DataUriPrefix(kf.data)') &&
      suggestRouteSlice.includes('stripBase64DataUriPrefix(img.data)') &&
      suggestRouteSlice.includes('stripBase64DataUriPrefix(video)'),
    '/api/suggest-product must strip base64 Data URI prefixes before inlineData'
  );

  // 22. sanitizeMonotonicSubtitles prevents overlaps/NaN timings and preserves sentenceIndex & translation
  const originalSubs = [
    { start: 0, end: 2.4, text: 'BTC đang giữ hỗ trợ $64,500.50', translation: 'BTC holds $64,500.50 support', sentenceIndex: 0 },
    { start: 2.4, end: 5.1, text: 'Thanh khoản khung H4 tăng', translation: 'H4 liquidity rises', sentenceIndex: 1 },
  ];
  const noisyAiSubs = [
    { start: 0.2, end: 3.1, text: 'BTC giữ hỗ trợ $64,500.50' },
    { start: 2.0, end: 2.05, text: 'Thanh khoản khung H4 tăng' },
  ];
  const normalizedSubs = sanitizeMonotonicSubtitles(noisyAiSubs, originalSubs, 5.1);
  assert.equal(normalizedSubs.length, 2);
  assert.ok(normalizedSubs[1].start >= normalizedSubs[0].end, 'Segments must never overlap');
  assert.ok(normalizedSubs[1].end - normalizedSubs[1].start >= 0.149, 'Segment must maintain min duration');
  assert.equal(normalizedSubs[0].sentenceIndex, 0);
  assert.equal(normalizedSubs[1].sentenceIndex, 1);
  assert.equal(normalizedSubs[0].translation, 'BTC holds $64,500.50 support');
  assert.equal(normalizedSubs[1].translation, 'H4 liquidity rises');

  console.log('✅ API Warmup Resilience, Multi-Model Failover & Review Intelligence Tests passed (22/22 assertions)!\n');
}
