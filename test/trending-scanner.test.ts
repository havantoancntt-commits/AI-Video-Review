import assert from 'node:assert/strict';
import { TrendingProduct } from '../src/types';
import { buildFallback30DaySeries } from '../src/components/MarketInterestTrendChart';

export function runTrendingScannerTests() {
  console.log('🧪 [TEST SUITE 6] Trending Market Hypothesis Transparency Tests...');

  const sampleTrends: TrendingProduct[] = [
    {
      id: "trend_1",
      name: "Bàn chải điện sóng âm cho người mới dùng",
      category: "Chăm sóc cá nhân",
      targetAudience: "Người trẻ quan tâm chăm sóc răng miệng hàng ngày",
      viralHook: "ĐỪNG ĐỔI SANG BÀN CHẢI ĐIỆN NẾU BẠN CHƯA BIẾT ĐIỀU NÀY!",
      shortDesc: "Thiết kế đầu chải nhỏ gọn dễ làm quen, hỗ trợ làm sạch răng miệng nhẹ nhàng.",
      suggestedTone: "Thuyết phục & Truyền cảm",
      hashtags: ["#chamsocrangmieng", "#banchaidien", "#review"],
      marketInterestLevel: "Rất cao",
      isMarketHypothesis: true,
      marketHypothesisNotice: "AI-generated market hypothesis – Chưa xác minh bằng dữ liệu thị trường",
      estimationMethod: "Phân tích xu hướng từ khóa AI & cộng đồng sáng tạo",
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

  console.log('✅ [PASSED] Trending Market Hypothesis Transparency Tests passed!\n');
}
