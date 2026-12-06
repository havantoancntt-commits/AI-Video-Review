import assert from 'node:assert/strict';
import {
  NEURO_FRAMEWORK_CATALOG,
  analyzeScriptNeuroPersuasion,
  buildNeuroFrameworkPromptDirective,
  mergeOrBuildNeuroBlueprint,
  normalizeNeuroFrameworkId,
  resolveEffectiveFramework,
} from '../src/neuroPersuasionEngine';
import {
  generateHookMultiverse,
} from '../src/proDirectorEngine';
import type { ReviewAnalysisMode } from '../src/types';

export function runNeuroPersuasionTests() {
  console.log('🧪 [TEST SUITE 12] Neuro-Persuasion & Modern Multi-Mode Psychology Engine...');

  // 1. Catalog completeness & legacy backward compatibility
  assert.equal(NEURO_FRAMEWORK_CATALOG.length, 8, 'Expected Auto + 7 modern Neuro-Persuasion frameworks');
  assert.equal(normalizeNeuroFrameworkId('pas'), 'dopamine_paso');
  assert.equal(normalizeNeuroFrameworkId('aida'), 'zeigarnik_aida');
  assert.equal(normalizeNeuroFrameworkId('fab'), 'story_brand');
  assert.equal(normalizeNeuroFrameworkId('nlp'), 'vak_nlp');
  assert.equal(normalizeNeuroFrameworkId('fomo'), 'kahneman_loss');
  assert.equal(normalizeNeuroFrameworkId('unknown_value'), 'auto');
  assert.equal(normalizeNeuroFrameworkId(undefined), 'auto');

  // 2. Adaptive AI Neuro-Matcher routing across all 5 review modes
  assert.equal(resolveEffectiveFramework('auto', 'product'), 'hormozi_value');
  assert.equal(resolveEffectiveFramework('auto', 'normal'), 'story_brand');
  assert.equal(resolveEffectiveFramework('auto', 'crypto'), 'kahneman_loss');
  assert.equal(resolveEffectiveFramework('auto', 'civic'), 'cialdini_unity');
  assert.equal(resolveEffectiveFramework('auto', 'realestate'), 'vak_nlp');
  assert.equal(resolveEffectiveFramework('pas', 'crypto'), 'dopamine_paso');

  // 3. Domain compliance & anti-hallucination prompt guards for all 5 modes
  const modes: ReviewAnalysisMode[] = ['product', 'normal', 'crypto', 'civic', 'realestate'];
  for (const mode of modes) {
    const viDirective = buildNeuroFrameworkPromptDirective({
      frameworkId: 'auto',
      mode,
      language: 'vi',
      tonePreset: 'Thuyết phục & Truyền cảm',
    });
    const enDirective = buildNeuroFrameworkPromptDirective({
      frameworkId: 'auto',
      mode,
      language: 'en',
    });

    assert.ok(viDirective.length > 120, `Expected rich VI neuro directive for ${mode}`);
    assert.ok(enDirective.length > 120, `Expected rich EN neuro directive for ${mode}`);

    if (mode === 'normal') {
      assert.match(viDirective, /KHÔNG bán hàng/i);
      assert.match(enDirective, /Zero product pitches/i);
    } else if (mode === 'crypto') {
      assert.match(viDirective, /GIẢI ĐỘC FOMO/i);
      assert.match(enDirective, /COUNTER blind FOMO/i);
    } else if (mode === 'civic') {
      assert.match(viDirective, /BÁO CHÍ DÂN SINH/i);
      assert.match(enDirective, /CIVIC JOURNALISM/i);
    } else if (mode === 'realestate') {
      assert.match(viDirective, /THẨM ĐỊNH BẤT ĐỘNG SẢN/i);
      assert.match(enDirective, /DUE-DILIGENCE/i);
    } else {
      assert.match(viDirective, /Pratfall/i);
      assert.match(enDirective, /Pratfall/i);
    }
  }

  // 4. Deterministic scoring & cognitive trigger extraction
  const strongProductScript =
    'Khoan đã cả nhà ơi, nhìn kỹ bề mặt nhôm nhám mịn cầm cực đầm tay nè! ' +
    'Điểm thiệt là nếu tay hay ra mồ hôi thì bề mặt bóng hơi bám nhẹ, bù lại thao tác bấm cực nhanh chỉ 2 giây là xong. ' +
    'Thay vì mua mấy mẫu ọp ẹp tốn tiền oan, cả nhà bấm vô giỏ hàng góc trái coi chi tiết nha!';

  const strongBlueprint = analyzeScriptNeuroPersuasion({
    script: strongProductScript,
    hookBannerText: 'KHOAN ĐÃ! COI KỸ CHI TIẾT NÀY TRƯỚC KHI MUA',
    ctaText: 'Bấm giỏ hàng góc trái để xem chi tiết nha!',
    frameworkId: 'hormozi_value',
    mode: 'product',
    language: 'vi',
    durationSec: 28,
    observedVisuals: ['Vỏ nhám mờ', 'Thao tác bật nắp 1 chạm'],
    uniqueSellingPoints: ['Nhỏ gọn cầm đầm tay'],
    cons: ['Bề mặt bóng dễ bám dấu vân tay'],
  });

  const weakBlueprint = analyzeScriptNeuroPersuasion({
    script: 'Sản phẩm rất tốt mọi người nên dùng.',
    hookBannerText: '',
    ctaText: '',
    frameworkId: 'hormozi_value',
    mode: 'product',
    language: 'vi',
    durationSec: 15,
  });

  assert.equal(strongBlueprint.selectedFrameworkId, 'hormozi_value');
  assert.ok(
    strongBlueprint.persuasionScores.overallPersuasionScore >
      weakBlueprint.persuasionScores.overallPersuasionScore,
    'Expected rich neuro-persuasion script to score strictly higher than weak generic copy'
  );
  assert.ok(strongBlueprint.cognitiveTriggersApplied.length >= 2);
  assert.ok(strongBlueprint.objectionHandlers.length >= 1);
  assert.ok(strongBlueprint.nextLevelImprovementTip.length > 10);

  // 5. AI merge & guardrail clamping
  const merged = mergeOrBuildNeuroBlueprint(
    {
      selectedFrameworkId: 'kahneman_loss',
      frameworkName: 'Kahneman Behavioral Finance',
      neuroStrategySummary: 'Cân bằng 2 chiều và chặn FOMO ngay 3 giây đầu.',
      persuasionScores: {
        attentionHook3s: 91,
        sensoryActivation: 180, // out-of-range should fall back to baseline
        trustCredibility: -10,  // out-of-range should fall back to baseline
        valueContrast: 88,
        emotionalPeakEnd: 82,
        actionClarity: 85,
      },
      cognitiveTriggersApplied: [
        {
          triggerName: 'Anti-FOMO Anchor',
          stageSec: '00:02',
          psychologicalPrinciple: 'Kahneman System-1',
          exactPhraseUsed: 'Khoan vội fomo theo nến xanh này nha.',
          intendedBrainEffect: 'Đưa não về trạng thái quan sát khách quan.',
        },
      ],
    },
    {
      script: 'Khoan vội fomo theo nến xanh này nha, nhìn kỹ vùng kháng cự phía trên trước đã.',
      frameworkId: 'auto',
      mode: 'crypto',
      language: 'vi',
      durationSec: 30,
    }
  );

  assert.equal(merged.selectedFrameworkId, 'kahneman_loss');
  assert.equal(merged.persuasionScores.attentionHook3s, 91);
  assert.ok(
    merged.persuasionScores.sensoryActivation <= 100 &&
      merged.persuasionScores.sensoryActivation >= 20,
    'Out-of-range AI score must be sanitized cleanly'
  );
  assert.ok(
    merged.persuasionScores.trustCredibility >= 20,
    'Negative AI score must fall back to deterministic baseline'
  );
  assert.equal(merged.cognitiveTriggersApplied[0].stageSec, '00:02');

  // 6. Single-sentence deduplication: never emit duplicate triggers
  const singleSentenceBlueprint = analyzeScriptNeuroPersuasion({
    script: 'Khoảnh khắc bình minh trên đèo Hải Vân đẹp đến ngỡ ngàng luôn cả nhà ơi.',
    ctaText: '',
    frameworkId: 'story_brand',
    mode: 'normal',
    language: 'vi',
  });
  const phraseSet = new Set(singleSentenceBlueprint.cognitiveTriggersApplied.map((t) => t.exactPhraseUsed));
  assert.equal(
    phraseSet.size,
    singleSentenceBlueprint.cognitiveTriggersApplied.length,
    'Cognitive triggers must never repeat identical exactPhraseUsed on single-sentence scripts'
  );

  // 7. Normal mode Hook Multiverse must remain 100% free of commercial shopping CTAs
  const normalViHooks = generateHookMultiverse({
    productName: 'Buổi sáng tại Đà Lạt',
    language: 'vi',
    reviewMode: 'normal',
  });
  const normalEnHooks = generateHookMultiverse({
    productName: 'Morning walk in Da Lat',
    language: 'en',
    reviewMode: 'normal',
  });
  assert.equal(normalViHooks.length, 3);
  assert.equal(normalEnHooks.length, 3);
  for (const h of normalViHooks) {
    assert.doesNotMatch(
      `${h.hookBannerText} ${h.spokenOpening}`,
      /(?:chốt đơn|giỏ hàng|sắm|mua nhầm|tiktok shop)/i
    );
  }
  for (const h of normalEnHooks) {
    assert.doesNotMatch(
      `${h.hookBannerText} ${h.spokenOpening}`,
      /(?:shopping cart|buy now|worth every penny|pick up)/i
    );
  }

  console.log('   ✅ Neuro-Persuasion Engine (Auto Matcher, Legacy Aliases, 5-Mode Compliance, Trigger Telemetry) PASSED!\n');
}
