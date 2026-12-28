import assert from 'node:assert/strict';
import {
  analyzeScriptPacingFit,
  analyzeSubtitleReadability,
  buildSmartProductionAudit,
  filterVaultProjects,
  getSmartPresetsForMode,
  matchesSmartQuery,
  normalizeVietnameseSearch,
  rebalanceSubtitleRhythm,
} from '../src/smartStudioEngine';
import type { ReviewAnalysisMode, StudioProjectSnapshot, SubtitleSegment } from '../src/types';

export function runSmartStudioTests() {
  console.log('🧪 Running Smart Studio Engine & Intelligence Suite...');

  // 1. Vietnamese diacritic-insensitive search
  assert.equal(normalizeVietnameseSearch('Đang Xuất Video MP4 Chuẩn'), 'dang xuat video mp4 chuan');
  assert.equal(
    matchesSmartQuery('xuat video mp4', 'Xuất Video MP4 Chuẩn TikTok H.264/AAC', 'Xuất bản'),
    true
  );
  assert.equal(
    matchesSmartQuery('giong sai gon', 'Tổng hợp giọng thuyết minh Sài Gòn WAV', 'Âm thanh'),
    true
  );
  assert.equal(
    matchesSmartQuery('bat dong san luxury', 'Chuyển chế độ: Bất Động Sản Luxury', 'Chế độ Studio'),
    true
  );
  assert.equal(matchesSmartQuery('khong ton tai xyz', 'Xuất Video MP4', 'Xuất bản'), false);

  // 2. Vault filtering across diacritics and scripts
  const mockVault: StudioProjectSnapshot[] = [
    {
      id: 'proj_btc',
      savedAt: '2026-12-14T10:00:00.000Z',
      reviewType: 'crypto',
      reviewLanguage: 'vi',
      tonePreset: 'Phân tích chuyên sâu',
      hookBannerText: 'BTC/USDT Thanh khoản',
      selectedVoice: 'Charon',
      playbackSpeed: 1,
      editedScript: 'Nhìn trên khung giờ bốn tiếng, Bitcoin đang kiểm định vùng thanh khoản quan trọng.',
      review: {
        id: 'proj_btc',
        productName: 'BTC/USDT [4H] Phân Tích Thanh Khoản',
        category: 'Crypto & Forex',
        rating: 4.9,
        summary: 'Theo dõi vùng hỗ trợ và cấu trúc nến Bitcoin.',
        detailedReview: '',
        marketingScript: '',
        pros: [],
        cons: [],
        uniqueSellingPoints: [],
        targetedAudience: 'Traders',
        ctaText: 'Quản trị rủi ro',
      },
    },
    {
      id: 'proj_villa',
      savedAt: '2026-12-14T11:00:00.000Z',
      reviewType: 'realestate',
      reviewLanguage: 'vi',
      tonePreset: 'Chuyên gia đáng tin cậy',
      hookBannerText: 'Biệt thự Thảo Điền',
      selectedVoice: 'Puck',
      playbackSpeed: 1,
      editedScript: 'Ánh sáng tự nhiên chan hòa phòng khách thông tầng.',
      review: {
        id: 'proj_villa',
        productName: 'Biệt Thự Vườn Thảo Điền Quận 2',
        category: 'Bất Động Sản',
        rating: 4.8,
        summary: 'Thẩm định thực tế hướng nắng và vật liệu bàn giao.',
        detailedReview: '',
        marketingScript: '',
        pros: [],
        cons: [],
        uniqueSellingPoints: [],
        targetedAudience: 'Khách ở thật',
        ctaText: 'Xem pháp lý gốc',
      },
    },
  ];

  assert.equal(filterVaultProjects(mockVault, '').length, 2);
  assert.equal(filterVaultProjects(mockVault, 'thao dien')[0]?.id, 'proj_villa');
  assert.equal(filterVaultProjects(mockVault, 'thanh khoan btc')[0]?.id, 'proj_btc');
  assert.equal(filterVaultProjects(mockVault, 'khong co').length, 0);

  // 3. Mode-aware presets for all 5 Studio domains
  const modes: ReviewAnalysisMode[] = ['product', 'crypto', 'realestate', 'civic', 'normal'];
  for (const mode of modes) {
    const presets = getSmartPresetsForMode(mode);
    assert.equal(presets.length, 5, `Mode ${mode} should expose 5 smart presets`);
    assert.ok(presets.every((p) => p.label.length > 0 && p.shortDesc.length > 10));
  }
  assert.notEqual(
    getSmartPresetsForMode('crypto')[0].label,
    getSmartPresetsForMode('product')[0].label,
    'Crypto presets should be tailored to market analysis rather than generic commerce copy'
  );

  // 4. Pacing fit calibration (ignoring stage cues [...])
  const emptyPacing = analyzeScriptPacingFit({ scriptText: '   ', durationSec: 20 });
  assert.equal(emptyPacing.status, 'empty');
  assert.equal(emptyPacing.wordCount, 0);

  const fortyWords = Array.from({ length: 40 }, (_, i) => `từ${i}`).join(' ');
  const optimalPacing = analyzeScriptPacingFit({
    scriptText: `[SIÊU HOOK] ${fortyWords} (nhấn giọng)`,
    durationSec: 20,
    speechSpeed: 1.0,
    language: 'vi',
  });
  assert.equal(optimalPacing.wordCount, 40);
  assert.equal(optimalPacing.status, 'optimal');
  assert.ok(optimalPacing.fitPercent >= 85);

  const tooLongWords = Array.from({ length: 85 }, (_, i) => `chữ${i}`).join(' ');
  const longPacing = analyzeScriptPacingFit({
    scriptText: tooLongWords,
    durationSec: 20,
    speechSpeed: 1.0,
  });
  assert.equal(longPacing.status, 'too_long');
  assert.ok(longPacing.deltaSec > 0);

  const shortWords = Array.from({ length: 12 }, (_, i) => `ngắn${i}`).join(' ');
  const shortPacing = analyzeScriptPacingFit({
    scriptText: shortWords,
    durationSec: 25,
    speechSpeed: 1.0,
  });
  assert.equal(shortPacing.status, 'too_short');
  assert.ok(shortPacing.deltaSec < 0);

  // 5. Subtitle Readability Analyzer & Crypto-Safe Rhythm Auto-Balancer
  const emptySubAudit = analyzeSubtitleReadability([], 15);
  assert.equal(emptySubAudit.status, 'empty');

  const brokenSubs: SubtitleSegment[] = [
    {
      start: 0,
      end: 0.3, // flash (<0.55s)
      text: 'BTC/USDT vượt $67,450.25 tăng +3.42% trên khung H4 và XAU/USD giữ tỷ lệ 1:2.5 cực kỳ rõ nét',
    },
    {
      start: 0.2, // overlap with previous end (0.3)
      end: 4.5,
      text: 'Thanh khoản quét qua vùng $66,800.00 trước khi xác nhận cấu trúc tăng giá',
    },
  ];

  const badAudit = analyzeSubtitleReadability(brokenSubs, 14);
  assert.equal(badAudit.status, 'needs_tuning');
  assert.ok(badAudit.overlapCount >= 1, 'Should detect overlapping timestamps');
  assert.ok(badAudit.flashCount >= 1, 'Should detect flash subtitle < 0.55s');
  assert.ok(badAudit.denseCount >= 1, 'Should detect dense lines > 44 chars');

  const balanced = rebalanceSubtitleRhythm(brokenSubs, 14, {
    isCryptoMode: true,
    maxCharsPerCue: 42,
  });
  assert.ok(balanced.length >= 4, 'Long lines should split into readable cues');
  for (let i = 0; i < balanced.length; i++) {
    assert.ok(balanced[i].end - balanced[i].start >= 0.55, 'Every balanced cue should meet 0.55s legibility floor');
    assert.ok(balanced[i].text.length <= 48, 'Balanced cue length should fit 9:16 width');
    if (i > 0) {
      assert.ok(balanced[i].start >= balanced[i - 1].end, 'No overlapping timestamps allowed');
    }
  }
  assert.equal(balanced[balanced.length - 1].end, 14);

  const joinedBalanced = balanced.map((s) => s.text).join(' ');
  assert.ok(joinedBalanced.includes('$67,450.25'), 'Price token $67,450.25 must remain intact');
  assert.ok(joinedBalanced.includes('+3.42%'), 'Percent token +3.42% must remain intact');
  assert.ok(joinedBalanced.includes('BTC/USDT'), 'Pair BTC/USDT must remain intact');
  assert.ok(joinedBalanced.includes('XAU/USD'), 'Pair XAU/USD must remain intact');
  assert.ok(joinedBalanced.includes('1:2.5'), 'Ratio 1:2.5 must remain intact');

  const fixedAudit = analyzeSubtitleReadability(balanced, 14);
  assert.equal(fixedAudit.status, 'optimal');
  assert.equal(fixedAudit.overlapCount, 0);
  assert.equal(fixedAudit.flashCount, 0);

  // 6. Smart Production Audit workflow progression
  const s1 = buildSmartProductionAudit({
    hasVideo: false,
    hasReview: false,
    hasAudio: false,
    pacingStatus: 'empty',
    isAutoSpeedEnabled: false,
    subtitleAudit: emptySubAudit,
    complianceStatus: 'SAFE',
    hasExportedMp4: false,
  });
  assert.equal(s1.nextBestActionId, 'upload_video');
  assert.equal(s1.completionPercent, 0);

  const s2 = buildSmartProductionAudit({
    hasVideo: true,
    hasReview: true,
    hasAudio: true,
    pacingStatus: 'optimal',
    isAutoSpeedEnabled: true,
    subtitleAudit: badAudit,
    complianceStatus: 'SAFE',
    hasExportedMp4: false,
  });
  assert.equal(s2.nextBestActionId, 'rebalance_subtitles');
  assert.equal(s2.completionPercent, 70);

  const s3 = buildSmartProductionAudit({
    hasVideo: true,
    hasReview: true,
    hasAudio: true,
    pacingStatus: 'optimal',
    isAutoSpeedEnabled: true,
    subtitleAudit: fixedAudit,
    complianceStatus: 'SAFE',
    hasExportedMp4: true,
  });
  assert.equal(s3.nextBestActionId, 'completed');
  assert.equal(s3.completionPercent, 100);

  console.log('  ✓ Smart Studio engine tests passed (search, vault, presets, pacing, subtitle CPS, workflow audit)');
}

