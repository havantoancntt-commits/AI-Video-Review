import assert from 'node:assert/strict';
import {
  auditBinanceSquarePostSafety,
  buildBinanceSquareSeoPackage,
  buildSeoBinanceSquareTitle,
  enforceExact4BinanceHashtags,
  formatCryptoReportForBinanceSquare,
  selectTop4CryptoHashtags,
  stripMarkdownForBinanceSquare,
} from '../src/binanceSquareEngine';
import type { ReviewReport } from '../src/types';

export function runBinanceSquareTests() {
  console.log('🧪 [TEST SUITE 14] Binance Square Auto-Publisher, SEO Title & 4-Hashtag Engine Tests...');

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

  console.log('✅ [PASSED] Binance Square Auto-Publisher, SEO Title & 4-Hashtag Engine Tests passed!\n');
}
