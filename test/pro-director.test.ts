import assert from 'node:assert/strict';
import {
  auditTikTokCompliance,
  rewriteReviewForCompliance,
  generateHookMultiverse,
  injectHookIntoScript,
  analyzeRetentionTimeline,
  getDirectorTransformAtTime,
  computeAutoDuckGain,
  matchSegmentsToScript,
  buildVoiceTriggeredBadges,
  getActiveSmartBadgeAtTime,
  recommendAutoPilotProductionConfig,
} from '../src/proDirectorEngine';
import { ReviewReport, UploadedVideoSegment } from '../src/types';

export function runProDirectorTests() {
  console.log('🧪 [TEST SUITE 9] Pro Director Suite (Mục 1-4: Hook Multiverse, Compliance, Smart Director, Smart Badges)...');

  // 1. Mục 2: TikTok Shop Policy Shield & Safe Saigon Rewrite
  const dirtyReport = auditTikTokCompliance({
    script: 'Kem này trị dứt điểm mụn sau 1 đêm, cam kết 100% vĩnh viễn.',
    hookBannerText: 'SẢN PHẨM SỐ 1 THẾ GIỚI RẺ NHẤT THỊ TRƯỜNG',
    ctaText: 'Nhắn Zalo chốt đơn ngay hôm nay!',
    subtitles: [
      { text: 'Cam kết 100% chính hãng 100%', start: 0.2, end: 2.8 },
    ],
  });

  assert.equal(dirtyReport.status, 'HIGH_RISK');
  assert.ok(dirtyReport.highRiskCount >= 3, 'Expected >= 3 high risk policy hits');
  assert.ok(dirtyReport.score < 70, 'Expected low compliance score for banned claims');
  assert.ok(dirtyReport.findings.some((f) => f.location === 'script'));
  assert.ok(dirtyReport.findings.some((f) => f.location === 'hook'));
  assert.ok(dirtyReport.findings.some((f) => f.location === 'cta'));
  assert.ok(dirtyReport.findings.some((f) => f.location === 'subtitles'));

  const rewritten = rewriteReviewForCompliance({
    script: 'Kem này trị dứt điểm mụn sau 1 đêm, cam kết 100% vĩnh viễn.',
    hookBannerText: 'SẢN PHẨM SỐ 1 THẾ GIỚI RẺ NHẤT THỊ TRƯỜNG',
    ctaText: 'Inbox Zalo chốt đơn ngay!',
    subtitleSegments: [{ text: 'Hiệu quả 100% ngay lập tức', start: 0, end: 2.5 }],
  });

  assert.ok(rewritten.changedCount >= 5, 'Expected multiple unsafe claims replaced');
  assert.equal(rewritten.afterReport.highRiskCount, 0);
  assert.equal(rewritten.afterReport.status, 'SAFE');
  assert.ok(rewritten.afterReport.score >= 95, `Expected SAFE score >= 95, got ${rewritten.afterReport.score}`);
  assert.ok(rewritten.ctaText.includes('giỏ hàng'), 'Expected Saigon in-platform cart CTA rewrite');

  // 2. Mục 1: AI Hook Multiverse & Hook Script Injection
  const variants = generateHookMultiverse({
    productName: 'Tai Nghe Chống Ồn ANC Pro',
    category: 'Phụ kiện công nghệ',
    uniqueSellingPoints: ['Chống ồn chủ động ANC giảm tạp âm văn phòng', 'Pin trâu nghe liên tục nhiều giờ'],
    observedVisuals: ['Vỏ hộp nhám đen cầm chắc tay, đèn LED báo pin rõ nét'],
    language: 'vi',
  });

  assert.equal(variants.length, 3);
  assert.deepEqual(
    variants.map((v) => v.id),
    ['pain_point', 'visual_curiosity', 'value_anchor']
  );
  assert.ok(new Set(variants.map((v) => v.hookBannerText)).size === 3, 'Hook banners must be unique');
  assert.ok(variants[1].spokenOpening.includes('Vỏ hộp nhám đen'), 'Visual hook should anchor to real observedVisuals');
  assert.ok(variants[2].spokenOpening.includes('Chống ồn chủ động'), 'Value hook should anchor to real USP');

  const firstInject = injectHookIntoScript('[SIÊU HOOK] Khoan đã nha bạn ơi. Phần thân Review chi tiết rất êm.', variants[0].spokenOpening);
  assert.ok(firstInject.startsWith('[SIÊU HOOK TRIỆU VIEW]'));
  const secondInject = injectHookIntoScript(firstInject, variants[1].spokenOpening);
  const hookMarkerCount = (secondInject.match(/\[SIÊU HOOK TRIỆU VIEW\]/g) || []).length;
  assert.equal(hookMarkerCount, 1, 'Replacing a hook must not stack duplicate hook markers');
  assert.ok(secondInject.includes('Phần thân Review chi tiết rất êm'), 'Body script must remain intact after hook swap');

  // 3. Mục 1 + 3: Retention Dead-Zone Detection & Smart Director Punch-In Zoom
  const retention = analyzeRetentionTimeline({
    durationSec: 18,
    subtitleSegments: [
      { text: 'Mở đầu hook 3 giây rất cuốn.', start: 0.2, end: 2.8 },
      { text: 'Đoạn giữa sau khoảng lặng 4 giây.', start: 6.9, end: 11.5 },
      { text: 'Bấm giỏ hàng ngay kẻo hết.', start: 12.0, end: 15.0 },
    ],
    hookBannerDuration: 3.2,
    showHookBanner: true,
    smartDirectorEnabled: true,
  });

  assert.ok(retention.deadZones.length >= 2, 'Expected detection of 4.1s mid gap and 3.0s tail gap');
  assert.ok(retention.deadZones.some((d) => d.startSec === 2.8 && d.endSec === 6.9));
  assert.ok(retention.zoomCues.length >= 2, 'Expected auto punch-zoom cues generated');

  for (let i = 1; i < retention.zoomCues.length; i++) {
    assert.ok(
      retention.zoomCues[i].startSec > retention.zoomCues[i - 1].endSec,
      'Punch-zoom cues must not overlap'
    );
  }

  const disabledTx = getDirectorTransformAtTime(retention.zoomCues[0].startSec + 0.5, retention.zoomCues, false);
  assert.equal(disabledTx.scale, 1.0);

  const firstCue = retention.zoomCues[0];
  const atCueStart = getDirectorTransformAtTime(firstCue.startSec, retention.zoomCues, true);
  assert.equal(atCueStart.scale, 1.0, 'Zoom ramp must begin smoothly from 1.0x');
  const atCueMid = getDirectorTransformAtTime((firstCue.startSec + firstCue.endSec) / 2, retention.zoomCues, true);
  assert.ok(atCueMid.scale > 1.02 && atCueMid.scale <= 1.09, `Expected mid-cue scale within (1.02, 1.09], got ${atCueMid.scale}`);

  // 4. Mục 3: True Sidechain Auto-Ducking & Semantic Clip Reorder
  const duckTimeline = [{ text: 'Đang đọc review chi tiết', start: 2.0, end: 5.0 }];
  const mutedDuck = computeAutoDuckGain(3.0, duckTimeline, {
    videoOriginalMute: true,
    duckOriginalAudio: true,
    smartAutoDucking: true,
  });
  assert.equal(mutedDuck.gain, 0);

  const speakingDuck = computeAutoDuckGain(3.2, duckTimeline, {
    videoOriginalMute: false,
    duckOriginalAudio: true,
    smartAutoDucking: true,
  });
  assert.equal(speakingDuck.gain, 0.1);
  assert.equal(speakingDuck.isDuckingActive, true);

  const tailHoldDuck = computeAutoDuckGain(5.15, duckTimeline, {
    videoOriginalMute: false,
    duckOriginalAudio: true,
    smartAutoDucking: true,
  });
  assert.equal(tailHoldDuck.gain, 0.1, 'Expected smooth tail hold right after sentence ends');

  const bRollDuck = computeAutoDuckGain(7.5, duckTimeline, {
    videoOriginalMute: false,
    duckOriginalAudio: true,
    smartAutoDucking: true,
  });
  assert.equal(bRollDuck.gain, 0.65, 'Expected B-roll ambient volume restoration during silent gap');
  assert.equal(bRollDuck.isDuckingActive, false);

  const fakeFile = {} as File;
  const mockClips: UploadedVideoSegment[] = [
    { id: 'c1', file: fakeFile, name: 'outro_cta_chot_don.mp4', size: 100, url: 'blob:1', base64: '', mimeType: 'video/mp4', duration: 4 },
    { id: 'c2', file: fakeFile, name: 'test_su_dung_thuc_te.mp4', size: 100, url: 'blob:2', base64: '', mimeType: 'video/mp4', duration: 6 },
    { id: 'c3', file: fakeFile, name: 'unbox_mo_hop_clip1.mp4', size: 100, url: 'blob:3', base64: '', mimeType: 'video/mp4', duration: 4 },
    { id: 'c4', file: fakeFile, name: 'can_canh_chat_lieu_detail.mp4', size: 100, url: 'blob:4', base64: '', mimeType: 'video/mp4', duration: 5 },
  ];
  const { reordered, notes } = matchSegmentsToScript(mockClips);
  assert.deepEqual(
    reordered.map((c) => c.id),
    ['c3', 'c4', 'c2', 'c1']
  );
  assert.equal(notes.length, 4);

  // 5. Mục 4: Voice-Triggered Verified Smart Badges inside Safe Zone
  const mockReview: ReviewReport = {
    id: 'rev_test',
    createdAt: new Date().toISOString(),
    productName: 'Bình Giữ Nhiệt Inox',
    category: 'Gia dụng',
    rating: 4.9,
    summary: 'Bình inox 304 gọn nhẹ.',
    pros: ['Giữ lạnh lâu'],
    cons: ['Không có'],
    uniqueSellingPoints: ['Chất liệu thép không gỉ hai lớp dày dặn', 'Nắp bật một tay chống tràn gọn gàng'],
    productFeatures: ['Dung tích tiêu chuẩn bỏ vừa balo'],
    observedVisuals: ['Bề mặt sơn nhám chống bám vân tay'],
    marketingScript: 'Review bình giữ nhiệt nè.',
    detailedReview: 'Chi tiết.',
    ctaText: 'Bấm giỏ hàng góc trái tham khảo nha',
    targetedAudience: 'Nhân viên văn phòng, sinh viên',
  };

  const subsForBadges = [
    { text: 'Mở hộp coi thử bình giữ nhiệt.', start: 0.2, end: 2.9 },
    { text: 'Chất liệu thép không gỉ hai lớp dày dặn rất xịn.', start: 3.5, end: 6.5 },
    { text: 'Nắp bật một tay chống tràn gọn gàng khi đi làm.', start: 7.1, end: 10.2 },
    { text: 'Bấm giỏ hàng góc trái tham khảo nha.', start: 13.5, end: 17.0 },
  ];

  const badges = buildVoiceTriggeredBadges({
    activeReview: mockReview,
    subtitleSegments: subsForBadges,
    durationSec: 18,
  });

  assert.ok(badges.length >= 3, 'Expected verified smart badges generated');
  assert.ok(badges.every((b) => b.sourceVerified), 'Every badge must be grounded in verified review data');
  assert.ok(badges.every((b) => b.startSec >= 3.2), 'Smart badges must never collide with the 0..3.2s Hook Banner');
  for (let i = 1; i < badges.length; i++) {
    assert.ok(badges[i].startSec > badges[i - 1].endSec, 'Smart badges must not overlap in timeline');
  }

  const activeBadge = getActiveSmartBadgeAtTime(badges[0].startSec + 0.12, badges, true);
  assert.ok(activeBadge && activeBadge.opacity > 0 && activeBadge.opacity <= 1);
  assert.equal(getActiveSmartBadgeAtTime(badges[0].startSec + 0.12, badges, false), null);

  // 6. Mục 5: AI Auto-Pilot Director (1-Click Edit Tự Động A-Z) Recommender
  const techPlan = recommendAutoPilotProductionConfig(
    { ...mockReview, productName: 'Tai nghe Bluetooth ANC', category: 'Công nghệ' },
    'vi',
    22
  );
  assert.equal(techPlan.presetKey, 'tech-unboxing');
  assert.equal(techPlan.subtitleStyle, 'cyberpunk');
  assert.equal(techPlan.preferHookId, 'value_anchor');

  const foodPlan = recommendAutoPilotProductionConfig(
    { ...mockReview, productName: 'Cháo Gà Ta Rau Răm', category: 'Ẩm thực' },
    'vi',
    18
  );
  assert.equal(foodPlan.colorPreset, 'warm');
  assert.ok(foodPlan.recommendedEmotionIntensity >= 75);

  const beautyPlan = recommendAutoPilotProductionConfig(
    { ...mockReview, productName: 'Serum Dưỡng Da Cao Cấp', category: 'Mỹ phẩm' },
    'vi',
    25
  );
  assert.equal(beautyPlan.presetKey, 'luxury-aesthetic');
  assert.equal(beautyPlan.hookBannerStyle, 'editorial-royal');

  // 7. Crypto Analysis Intelligence: Compliance Shield, Crypto Hooks & Auto-Pilot Config
  const cryptoDirty = auditTikTokCompliance({
    script: 'Kèo Bitcoin cam kết x10 lãi chắc chắn 100%, anh em xúi all-in ngay tối nay.',
    hookBannerText: 'KÈO CHẮC THẮNG 100%',
    ctaText: 'Inbox Zalo vào nhóm VIP',
  });
  assert.equal(cryptoDirty.status, 'HIGH_RISK');
  assert.ok(cryptoDirty.highRiskCount >= 3, 'Expected high risk compliance hits for Crypto financial guarantees');

  const cryptoSafe = rewriteReviewForCompliance({
    script: 'Kèo Bitcoin cam kết x10 và xúi all-in ngay.',
    hookBannerText: 'KÈO CHẮC THẮNG 100%',
    ctaText: 'Bấm theo dõi kênh nha',
  });
  assert.equal(cryptoSafe.afterReport.highRiskCount, 0);
  assert.equal(cryptoSafe.afterReport.status, 'SAFE');

  const cryptoHooks = generateHookMultiverse({
    productName: 'Bitcoin (BTC) & Heatmap Top 85',
    category: 'Phân Tích Crypto & Thị Trường Số',
    observedVisuals: ['BTC $59,245.32, Fear & Greed 13/100'],
    uniqueSellingPoints: ['Tâm lý sợ hãi cực độ kết hợp vùng hỗ trợ quan trọng'],
    reviewMode: 'crypto',
    language: 'vi',
  });
  assert.equal(cryptoHooks.length, 3);
  assert.ok(cryptoHooks[0].hookBannerText.includes('FOMO'), 'Expected Crypto risk-guard opening hook');
  assert.ok(cryptoHooks[1].spokenOpening.includes('$59,245.32'), 'Expected Crypto visual hook to reference screen metrics');

  const cryptoPlan = recommendAutoPilotProductionConfig(
    { ...mockReview, reviewMode: 'crypto', productName: 'Bitcoin (BTC) Heatmap', category: 'Phân Tích Crypto & Thị Trường Số' },
    'vi',
    30
  );
  assert.equal(cryptoPlan.presetLabelVi, 'Crypto Terminal Crisp');
  assert.equal(cryptoPlan.recommendedVoiceMale, 'Charon');
  assert.equal(cryptoPlan.subtitleStyle, 'cyberpunk');

  // 8. Forex & Commodities Integration inside Unified Crypto/FX Mode
  const forexDirty = auditTikTokCompliance({
    script: 'Tín hiệu vàng XAU/USD bắn tín hiệu bao lời 100% win rate, copy trade lãi cố định 20% mỗi tuần và x2 tài khoản trong ngày.',
    hookBannerText: 'GUARANTEED PIPS XAU/USD',
    ctaText: 'Inbox Telegram vào nhóm VIP',
  });
  assert.equal(forexDirty.status, 'HIGH_RISK');
  assert.ok(forexDirty.highRiskCount >= 3, 'Expected high risk compliance hits for Forex scam/guaranteed signal claims');

  const forexSafe = rewriteReviewForCompliance({
    script: 'Phân tích XAU/USD bắn tín hiệu bao lời và 100% win rate.',
    hookBannerText: 'KÈO XAU/USD CHẮC THẮNG 100%',
    ctaText: 'Theo dõi kênh để cập nhật phân tích phiên Mỹ',
  });
  assert.equal(forexSafe.afterReport.highRiskCount, 0);
  assert.equal(forexSafe.afterReport.status, 'SAFE');

  const forexHooks = generateHookMultiverse({
    productName: 'Vàng XAU/USD & EUR/USD Phiên London',
    category: 'Phân Tích Forex & Ngoại Hối',
    observedVisuals: ['XAU/USD 2,652.40, DXY 106.15'],
    uniqueSellingPoints: ['Phản ứng vùng Supply H4 trùng giờ mở cửa phiên Mỹ'],
    reviewMode: 'crypto',
    language: 'vi',
  });
  assert.equal(forexHooks.length, 3);
  assert.ok(forexHooks[0].hookBannerText.includes('FOMO'), 'Expected Forex risk-guard opening hook');
  assert.ok(forexHooks[1].spokenOpening.includes('2,652.40'), 'Expected Forex visual hook to reference chart price');

  const forexPlan = recommendAutoPilotProductionConfig(
    { ...mockReview, reviewMode: 'crypto', productName: 'XAU/USD & EUR/USD MT5 Setup', category: 'Phân Tích Forex & Ngoại Hối' },
    'vi',
    30
  );
  assert.equal(forexPlan.presetLabelVi, 'Forex Terminal Crisp');
  assert.equal(forexPlan.recommendedVoiceMale, 'Charon');
  assert.equal(forexPlan.subtitleStyle, 'cyberpunk');

  console.log('✅ [PASSED] Pro Director Suite (Mục 1-5 + Auto-Pilot + Crypto & Forex Mode) passed all assertions!\n');
}
