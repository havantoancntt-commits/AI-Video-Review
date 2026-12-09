import assert from 'node:assert/strict';
import { TrendingProduct } from '../src/types';
import { buildFallback30DaySeries } from '../src/components/MarketInterestTrendChart';
import {
  TREND_CATEGORIES_BY_MODE,
  filterAndSortTrends,
  sanitizeWebSources,
  buildTrendProductionBrief,
  buildTrendScoutMarkdownReport,
  getTrendLatestIndex,
  getTrendVelocity30d,
} from '../src/trendScoutEngine';

export function runTrendingScannerTests() {
  console.log('🧪 [TEST SUITE 6] Trending Market Hypothesis Transparency & Intelligence Tests...');

  const sampleTrends: TrendingProduct[] = [
    {
      id: "trend_1",
      name: "Bàn chải điện sóng âm cho người mới dùng",
      category: "Chăm sóc cá nhân",
      reviewMode: "product",
      targetAudience: "Người trẻ quan tâm chăm sóc răng miệng hàng ngày",
      viralHook: "ĐỪNG ĐỔI SANG BÀN CHẢI ĐIỆN NẾU BẠN CHƯA BIẾT ĐIỀU NÀY!",
      shortDesc: "Thiết kế đầu chải nhỏ gọn dễ làm quen, hỗ trợ làm sạch răng miệng nhẹ nhàng.",
      suggestedTone: "Thuyết phục & Truyền cảm",
      hashtags: ["#chamsocrangmieng", "#banchaidien", "#review"],
      marketInterestLevel: "Rất cao",
      interestTrajectory: [50, 56, 62, 68, 74, 80, 86],
      competitionLevel: "Vừa phải",
      executionChecklist: ["Quay cận cảnh rung đầu chải trong ly nước", "Thử độ ồn micro ở khoảng cách 20cm"],
      searchKeywords: ["bàn chải điện cho người mới", "bàn chải sóng âm"],
      optimalPostWindow: "19:30 – 21:30",
      isMarketHypothesis: true,
      marketHypothesisNotice: "AI-generated market hypothesis – Chưa xác minh bằng dữ liệu thị trường",
      estimationMethod: "Phân tích xu hướng từ khóa AI & cộng đồng sáng tạo",
      dataPeriod: "Giai đoạn 30 ngày gần nhất",
      verificationStatus: "UNVERIFIED_HYPOTHESIS"
    },
    {
      id: "trend_2",
      name: "Dòng tiền ETF & Vùng hỗ trợ $BTC sau biến động mạnh",
      category: "Bitcoin, ETH & ETF",
      reviewMode: "crypto",
      targetAudience: "Nhà đầu tư theo dõi cấu trúc thanh khoản và quản trị rủi ro",
      viralHook: "Đừng FOMO $BTC khi chưa nhìn rõ hai mốc thanh khoản này trên biểu đồ!",
      shortDesc: "Phân tích kịch bản tăng/giảm quanh vùng hỗ trợ kỹ thuật, giữ kỷ luật quản trị vốn.",
      suggestedTone: "Phân tích chuyên sâu",
      hashtags: ["#BTC", "#CryptoAnalysis", "#QuanTriVon"],
      marketInterestLevel: "Đột biến",
      interestTrajectory: [40, 48, 56, 65, 76, 88, 95],
      competitionLevel: "Thấp (Đại dương xanh)",
      executionChecklist: ["Zoom rõ khung ngày D1 và vùng thanh khoản", "Ghép số liệu Fear & Greed trực tiếp"],
      searchKeywords: ["phân tích BTC hôm nay", "vùng hỗ trợ Bitcoin"],
      optimalPostWindow: "20:00 – 22:00",
      isMarketHypothesis: true,
      marketHypothesisNotice: "AI-generated market hypothesis – Chưa xác minh doanh số thực tế",
      estimationMethod: "Google Search Grounding + phân tích xu hướng AI",
      dataPeriod: "Giai đoạn 30 ngày gần nhất",
      verificationStatus: "UNVERIFIED_HYPOTHESIS"
    }
  ];

  for (const item of sampleTrends) {
    assert.equal(item.isMarketHypothesis, true, "Must explicitly flag item as market hypothesis");
    assert.equal(item.verificationStatus, "UNVERIFIED_HYPOTHESIS");
    assert.ok(item.marketHypothesisNotice.includes("Chưa xác minh"), "Must carry explicit transparency disclaimer");
    assert.equal(item.purchaseCount, undefined, "Must NEVER contain fabricated purchaseCount");
    assert.equal(item.hotScore, undefined, "Must NEVER contain fabricated hotScore percentage");
    assert.equal(item.viralFactor, undefined, "Must NEVER contain fabricated growth factor");
    assert.ok(["Cao", "Rất cao", "Đột biến"].includes(item.marketInterestLevel));

    const series = buildFallback30DaySeries(item);
    assert.equal(series.length, 30, "Must generate exactly 30 daily data points for 30-day trend chart");
    for (let i = 0; i < series.length; i++) {
      assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(series[i].date), "Point date must be YYYY-MM-DD");
      assert.ok(/^\d{2}\/\d{2}$/.test(series[i].dayLabel), "Point dayLabel must be DD/MM");
      assert.ok(series[i].interestIndex >= 0 && series[i].interestIndex <= 100, "interestIndex must stay within 0-100");
      if (i > 0) {
        assert.ok(series[i].date > series[i - 1].date, "30-day dates must be strictly increasing");
      }
    }
  }

  // Multi-domain categories check
  assert.ok(TREND_CATEGORIES_BY_MODE.product.length >= 5);
  assert.ok(TREND_CATEGORIES_BY_MODE.crypto.length >= 4);
  assert.ok(TREND_CATEGORIES_BY_MODE.realestate.length >= 4);
  assert.ok(TREND_CATEGORIES_BY_MODE.civic.length >= 3);
  assert.ok(TREND_CATEGORIES_BY_MODE.normal.length >= 3);

  // Metrics & Sorting & Competition Filter
  assert.equal(getTrendLatestIndex(sampleTrends[1]), 95);
  assert.equal(getTrendVelocity30d(sampleTrends[1]), 55);
  const byVelocity = filterAndSortTrends(sampleTrends, { sortBy: 'velocity_30d' });
  assert.equal(byVelocity[0].id, 'trend_2', 'Higher 30-day velocity item must rank first');

  const lowCompOnly = filterAndSortTrends(sampleTrends, { competitionFilter: 'low_only' });
  assert.equal(lowCompOnly.length, 1);
  assert.equal(lowCompOnly[0].id, 'trend_2');

  // Web Grounding URL Sanitization (blocks javascript:, deduplicates, extracts domain title)
  const sanitizedSources = sanitizeWebSources([
    { web: { uri: 'https://trends.google.com/trending', title: 'Google Trends VN' } },
    { web: { uri: 'https://trends.google.com/trending', title: 'Duplicate URL' } },
    { web: { uri: 'javascript:alert(1)', title: 'Bad XSS URI' } },
    { web: { uri: 'https://example.com/report/crypto' } },
  ]);
  assert.equal(sanitizedSources.length, 2);
  assert.equal(sanitizedSources[0].title, 'Google Trends VN');
  assert.equal(sanitizedSources[1].title, 'example.com');

  // Mode-aware Production Brief must isolate Crypto vs Product prompts cleanly
  const cryptoBrief = buildTrendProductionBrief(sampleTrends[1]);
  assert.equal(cryptoBrief.reviewMode, 'crypto');
  assert.ok(cryptoBrief.customPrompt.includes('Quản trị') || cryptoBrief.customPrompt.includes('lợi nhuận'), 'Crypto brief must retain risk guardrails');
  assert.ok(!cryptoBrief.customPrompt.includes('giỏ hàng'), 'Crypto brief must never leak e-commerce checkout CTAs');

  // Markdown Report Export
  const mdReport = buildTrendScoutMarkdownReport(sampleTrends, {
    reviewMode: 'crypto',
    category: 'all',
    platformFocus: 'binance_square',
    webSources: sanitizedSources,
  });
  assert.ok(mdReport.includes('Báo Cáo Radar Xu Hướng Nội Dung'));
  assert.ok(mdReport.includes('Google Trends VN'));
  assert.ok(mdReport.toLowerCase().includes('chưa xác minh'));

  console.log('✅ [PASSED] Trending Market Hypothesis Transparency & Intelligence Tests passed!\n');
}
