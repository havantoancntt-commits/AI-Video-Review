import type {
  NeuroCognitiveTriggerItem,
  NeuroObjectionHandler,
  NeuroPersuasionBlueprint,
  NeuroPersuasionFrameworkId,
  NeuroPersuasionScores,
  ReviewAnalysisMode,
} from './types';

export interface NeuroFrameworkDefinition {
  id: NeuroPersuasionFrameworkId;
  shortName: string;
  fullTitleVi: string;
  fullTitleEn: string;
  sciencePillarsVi: string;
  sciencePillarsEn: string;
  descriptionVi: string;
  descriptionEn: string;
  idealForModes: ReviewAnalysisMode[];
  legacyAliases?: string[];
}

export const NEURO_FRAMEWORK_CATALOG: NeuroFrameworkDefinition[] = [
  {
    id: 'auto',
    shortName: 'AI Neuro-Matcher',
    fullTitleVi: 'Tự Động Chọn Phác Đồ Thần Kinh Tối Ưu',
    fullTitleEn: 'AI Neuro-Matcher (Adaptive Multi-Model)',
    sciencePillarsVi: 'Thích ứng theo ngữ cảnh · Tự ghép cơ chế não bộ chuẩn từng chuyên mục',
    sciencePillarsEn: 'Context-Adaptive · Auto-Matched Brain Architecture per Mode',
    descriptionVi:
      'Tự động chọn tổ hợp tâm lý học hiện đại nhất khớp từng chế độ: Hormozi Value cho Bán hàng, StoryBrand cho Vlog, Behavioral Finance cho Crypto/FX, Cialdini Unity cho Xã hội và Spatial VAK cho BĐS.',
    descriptionEn:
      'Automatically pairs the highest-performing modern behavioral model for each review mode without manual guesswork.',
    idealForModes: ['product', 'normal', 'crypto', 'civic', 'realestate'],
  },
  {
    id: 'hormozi_value',
    shortName: 'Hormozi Value',
    fullTitleVi: 'Hormozi Value Equation & Xóa Rào Cản Chốt Đơn',
    fullTitleEn: 'Hormozi Value Equation & Objection Crusher',
    sciencePillarsVi: '(Kết quả mơ ước × Độ tin chắc) ÷ (Thời gian chờ × Công sức)',
    sciencePillarsEn: '(Dream Outcome × Perceived Likelihood) ÷ (Time Delay × Effort)',
    descriptionVi:
      'Tối đa hóa giá trị cảm nhận tức thì bằng bằng chứng trực quan, chứng minh tốc độ hiệu quả & triệt tiêu nỗi ngại rườm rà ngay trong kịch bản.',
    descriptionEn:
      'Stacks perceived certainty and fast payoff while actively neutralizing effort/time objections inside the narrative.',
    idealForModes: ['product', 'realestate'],
  },
  {
    id: 'dopamine_paso',
    shortName: 'Dopamine PASO',
    fullTitleVi: 'Dopamine Loop & PASO Neuro-Arc',
    fullTitleEn: 'Dopamine Loop & PASO Neuro-Arc',
    sciencePillarsVi: 'Ngắt nhiễu 3s → Đồng cảm nỗi đau → Giải tỏa Dopamine → Kết quả thật',
    sciencePillarsEn: '3s Pattern Interrupt → Empathy Tension → Dopamine Resolution → Outcome',
    descriptionVi:
      'Đánh thức vùng chú ý não bộ trong 3 giây đầu, khuếch đại bối cảnh bất tiện quen thuộc rồi mở khóa giải pháp rõ ràng tạo cảm giác nhẹ nhõm & thỏa mãn.',
    descriptionEn:
      'Captures instant attention, surfaces relatable friction, and delivers a rewarding dopamine resolution beat.',
    idealForModes: ['product', 'normal', 'civic', 'realestate'],
    legacyAliases: ['pas'],
  },
  {
    id: 'zeigarnik_aida',
    shortName: 'Zeigarnik AIDA-X',
    fullTitleVi: 'Zeigarnik Open-Loop & AIDA-X Giữ Chân',
    fullTitleEn: 'Zeigarnik Open-Loop & AIDA-X Retention',
    sciencePillarsVi: 'Vòng lặp tò mò mở (0–3s) · Giải mã giữa video · Neo hành động sạch',
    sciencePillarsEn: '0–3s Curiosity Gap · Mid-Clip Payoff · Frictionless Action Cue',
    descriptionVi:
      'Gieo một câu hỏi hoặc chi tiết bỏ lửng có kiểm chứng ngay đầu clip khiến trí nhớ làm việc của người xem tự động nán lại chờ câu trả lời.',
    descriptionEn:
      'Creates a clean cognitive open loop in the first 3 seconds so viewer working memory stays locked until the payoff.',
    idealForModes: ['product', 'normal', 'crypto', 'realestate'],
    legacyAliases: ['aida'],
  },
  {
    id: 'kahneman_loss',
    shortName: 'Kahneman Bias',
    fullTitleVi: 'Kahneman Prospect Theory & Tương Phản Giá Trị',
    fullTitleEn: 'Daniel Kahneman Loss Aversion & Contrast Anchor',
    sciencePillarsVi: 'System-1 Tránh tổn thất (2×) · Neo chuẩn so sánh · Minh bạch rủi ro',
    sciencePillarsEn: 'System-1 Loss Aversion (2x) · Value Anchoring · Asymmetric Risk Clarity',
    descriptionVi:
      'Vận dụng tâm lý tránh sai lầm tốn kém (mạnh gấp đôi lợi ích thuần) kết hợp điểm neo so sánh khách quan, cực mạnh cho KOC thẩm định, Crypto/FX & BĐS.',
    descriptionEn:
      'Frames the hidden cost of misjudgment alongside clear comparative value anchors and transparent risk checkpoints.',
    idealForModes: ['product', 'crypto', 'realestate'],
    legacyAliases: ['fomo'],
  },
  {
    id: 'cialdini_unity',
    shortName: 'Cialdini 7 + Pratfall',
    fullTitleVi: 'Cialdini Uy Tín Khoa Học & Pratfall Thẳng Thắn',
    fullTitleEn: 'Cialdini Influence Principles & Pratfall Credibility',
    sciencePillarsVi: 'Thẩm quyền bằng chứng · Hiệu ứng Pratfall (nêu 1 nhược điểm thật) · Đồng thuận xã hội',
    sciencePillarsEn: 'Observed Authority · Pratfall Honesty Effect · Ethical Social Unity',
    descriptionVi:
      'Tạo niềm tin tuyệt đối nhờ dẫn chứng thực tế + chủ động chỉ ra 1 điểm hạn chế khách quan (Hiệu ứng Pratfall giúp tăng độ tin cậy lên vượt bậc).',
    descriptionEn:
      'Builds high-trust persuasion by pairing observable proof with candid nuance and shared community identity.',
    idealForModes: ['product', 'civic', 'crypto', 'realestate'],
  },
  {
    id: 'vak_nlp',
    shortName: 'VAK Sensory NLP',
    fullTitleVi: 'Ngôn Từ Đa Giác Quan VAK & Quy Luật Đỉnh–Cuối',
    fullTitleEn: 'Multi-Sensory VAK Mirror Neurons & Peak-End Rule',
    sciencePillarsVi: 'Kích hoạt Nơ-ron gương (Nhìn–Nghe–Chạm) · Đỉnh cảm xúc · Kết thúc đọng lại',
    sciencePillarsEn: 'VAK Mirror Neuron Activation · Emotional Peak Beat · Kahneman Peak-End',
    descriptionVi:
      'Miêu tả sinh động chất liệu, âm thanh, ánh sáng và độ đầm tay để não người xem tự cảm nhận như đang cầm hoặc bước trực tiếp vào khung hình.',
    descriptionEn:
      'Activates visual, auditory, and kinesthetic mirror neurons and anchors memory with a clear emotional peak and warm close.',
    idealForModes: ['product', 'normal', 'realestate'],
    legacyAliases: ['nlp'],
  },
  {
    id: 'story_brand',
    shortName: 'StoryBrand + Sở Hữu',
    fullTitleVi: 'StoryBrand & Hiệu Ứng Sở Hữu Tâm Trí (Endowment)',
    fullTitleEn: 'StoryBrand Hero Arc & Endowment Simulation',
    sciencePillarsVi: 'Khán giả là Nhân vật chính · Người review là Cố vấn · Mô phỏng sở hữu thật',
    sciencePillarsEn: 'Viewer as Hero · Creator as Trusted Guide · Mental Ownership Simulation',
    descriptionVi:
      'Đặt người xem làm trung tâm thay vì khoe tính năng khô khan; giúp họ tự hình dung khoảnh khắc trải nghiệm thực tế để giảm rào cản phòng thủ bán hàng.',
    descriptionEn:
      'Positions the viewer as the protagonist and converts specs into lived everyday moments to dissolve sales resistance.',
    idealForModes: ['normal', 'product', 'realestate'],
    legacyAliases: ['fab'],
  },
];

const LEGACY_MAP: Record<string, NeuroPersuasionFrameworkId> = {
  auto: 'auto',
  hormozi_value: 'hormozi_value',
  dopamine_paso: 'dopamine_paso',
  pas: 'dopamine_paso',
  zeigarnik_aida: 'zeigarnik_aida',
  aida: 'zeigarnik_aida',
  kahneman_loss: 'kahneman_loss',
  fomo: 'kahneman_loss',
  cialdini_unity: 'cialdini_unity',
  vak_nlp: 'vak_nlp',
  nlp: 'vak_nlp',
  story_brand: 'story_brand',
  fab: 'story_brand',
};

export function normalizeNeuroFrameworkId(raw?: unknown): NeuroPersuasionFrameworkId {
  if (typeof raw !== 'string') return 'auto';
  const clean = raw.trim().toLowerCase();
  return LEGACY_MAP[clean] || 'auto';
}

export function resolveEffectiveFramework(
  frameworkId: unknown,
  mode: ReviewAnalysisMode
): Exclude<NeuroPersuasionFrameworkId, 'auto'> {
  const normalized = normalizeNeuroFrameworkId(frameworkId);
  if (normalized !== 'auto') return normalized;

  switch (mode) {
    case 'normal':
      return 'story_brand';
    case 'crypto':
      return 'kahneman_loss';
    case 'civic':
      return 'cialdini_unity';
    case 'realestate':
      return 'vak_nlp';
    case 'product':
    default:
      return 'hormozi_value';
  }
}

export function getNeuroFrameworkDefinition(
  frameworkId: unknown
): NeuroFrameworkDefinition {
  const norm = normalizeNeuroFrameworkId(frameworkId);
  return (
    NEURO_FRAMEWORK_CATALOG.find((item) => item.id === norm) ||
    NEURO_FRAMEWORK_CATALOG[0]
  );
}

/**
 * Generates deep, domain-safe Neuro-Psychology & Persuasion directives tailored to each mode.
 * Guarantees non-commercial modes never receive sales/shopping-cart calls-to-action.
 */
export function buildNeuroFrameworkPromptDirective(input: {
  frameworkId?: unknown;
  mode: ReviewAnalysisMode;
  language?: 'vi' | 'en';
  tonePreset?: string;
}): string {
  const requested = normalizeNeuroFrameworkId(input.frameworkId);
  const resolved = resolveEffectiveFramework(requested, input.mode);
  const def = getNeuroFrameworkDefinition(resolved);
  const isEn = input.language === 'en';
  const mode = input.mode;

  const domainGuard = (() => {
    switch (mode) {
      case 'normal':
        return isEn
          ? 'STRICT ORGANIC GUARD: Zero product pitches, zero shopping carts, zero urgency buying language. Channel all neuro-triggers purely into relatable storytelling, mirror-neuron empathy, and organic community connection (Follow/Comment).'
          : 'GIỚI HẠN TUYỆT ĐỐI CHO VLOG ĐỜI SỐNG: Tuyệt đối KHÔNG bán hàng, KHÔNG nhắc giỏ hàng hay chốt đơn. Toàn bộ đòn bẩy tâm lý chỉ phục vụ kể chuyện tự nhiên, kết nối đồng cảm và khơi gợi tương tác/theo dõi kênh duyên dáng.';
      case 'crypto':
        return isEn
          ? 'STRICT BEHAVIORAL FINANCE GUARD: Use Kahneman cognitive-bias awareness to COUNTER blind FOMO and confirmation bias. Present two-sided structural scenarios strictly from chart facts with disciplined risk management (NFA, zero guaranteed ROI claims).'
          : 'GIỚI HẠN TÂM LÝ TÀI CHÍNH CRYPTO/FOREX: Vận dụng tâm lý học hành vi để GIẢI ĐỘC FOMO đám đông và thiên kiến xác nhận. Phân tích khách quan 2 chiều tăng/giảm đúng dữ liệu biểu đồ, tuyệt đối không cam kết win rate 100% hay lôi kéo nhóm riêng.';
      case 'civic':
        return isEn
          ? 'STRICT CIVIC JOURNALISM GUARD: Channel persuasion strictly into public safety empathy, objective visual accountability, legal literacy, and civilized reporting via official channels—never personal insults or doxxing.'
          : 'GIỚI HẠN BÁO CHÍ DÂN SINH: Vận dụng tâm lý đồng cảm cộng đồng và tính thượng tôn pháp luật một cách điềm tĩnh, khách quan, nhắc ý thức an toàn và phản ánh đúng kênh chính thống—tuyệt đối không công kích cá nhân.';
      case 'realestate':
        return isEn
          ? 'STRICT LUXURY APPRAISAL GUARD: Activate spatial visualization and architectural appreciation while honoring zero-hallucination metrics and due-diligence honesty (no guaranteed ROI or fake unit scarcity).'
          : 'GIỚI HẠN THẨM ĐỊNH BẤT ĐỘNG SẢN: Kích hoạt hình dung không gian sống đẳng cấp, ánh sáng và vật liệu thật kèm minh bạch điểm cần kiểm chứng pháp lý (Due Diligence)—tuyệt đối không cam kết x2 hay ép cọc khan hiếm giả.';
      case 'product':
      default:
        return isEn
          ? 'TIKTOK SHOP COMPLIANCE GUARD: Maximize conversion certainty ethically without prohibited medical cures, "100% guaranteed", "#1 in world", or off-platform DMs. Use Pratfall candor (mentioning 1 honest minor trade-off) to multiply buyer trust.'
          : 'CHUẨN MỰC CHUYỂN ĐỔI THƯƠNG MẠI SẠCH: Tối ưu sức thuyết phục mua sắm dựa trên bằng chứng thực tế trong video; tận dụng Hiệu ứng Pratfall (thẳng thắn 1 điểm lưu ý nhỏ để tăng độ tin cậy thật); tuyệt đối tránh từ cấm y khoa, cam kết 100% hay dẫn ra ngoài sàn.';
    }
  })();

  const architectureByFramework: Record<
    Exclude<NeuroPersuasionFrameworkId, 'auto'>,
    { vi: string; en: string }
  > = {
    hormozi_value: {
      vi: `1) PHƯƠNG TRÌNH GIÁ TRỊ HORMOZI (Dream Outcome × Certainty ÷ Time Delay × Effort):
   - 0–3s (Cortisol Micro-Hook): Chặn ngón tay lướt bằng hệ quả thực tế nếu chọn sai hoặc lãng phí.
   - 3–12s (Perceived Certainty Proof): Đưa ngay bằng chứng mắt thấy trong khung hình (bề mặt, thao tác thật, kết quả trực quan) thay vì lời khen suông.
   - 12–22s (Time & Effort Friction Killer): Xóa sạch nỗi ngại "tốn thời gian / khó dùng / phiền phức" và chèn 1 lưu ý trung thực (Pratfall Effect) để tăng niềm tin gấp đôi.
   - Kết thúc (Frictionless Action): Điều hướng bước tiếp theo nhẹ nhàng, rõ ràng đúng chuyên mục.`,
      en: `1) HORMOZI VALUE EQUATION ARCHITECTURE:
   - 0–3s (Pattern Interrupt): Halt scrolling by spotlighting concrete real-world friction.
   - 3–12s (Visual Certainty): Prove capability with direct footage evidence instead of vague adjectives.
   - 12–22s (Time & Effort Compression): Neutralize "too complicated / too slow" objections plus one candid trade-off (Pratfall Effect).
   - Close: Clear, low-friction next step aligned cleanly with mode rules.`,
    },
    dopamine_paso: {
      vi: `1) VÒNG LẶP DOPAMINE & CẤU TRÚC PASO THẦN KINH:
   - Problem (0–3s): Gọi đúng tình huống ức chế quen thuộc mà khán giả vừa mới gặp gần đây.
   - Agitate (3–8s): Khuếch đại chi phí ẩn về thời gian, tâm trạng hoặc rủi ro thực tế nếu tiếp tục cách cũ.
   - Solve (8–20s — Dopamine Release): Lộ diện giải pháp/dữ liệu trên khung hình như khoảnh khắc mở nút thắt nhẹ nhõm.
   - Outcome (Đoạn kết): Neo hình ảnh kết quả trọn vẹn sau cùng (Peak-End) trước khi khép lại.`,
      en: `1) DOPAMINE LOOP & PASO NEURO-ARC:
   - Problem (0–3s): Mirror a high-frequency real frustration immediately.
   - Agitate (3–8s): Surface the hidden emotional or practical cost without melodrama.
   - Solve (8–20s — Dopamine Shift): Reveal how the observed subject resolves tension cleanly.
   - Outcome: Anchor the rewarding final state smoothly.`,
    },
    zeigarnik_aida: {
      vi: `1) HIỆU ỨNG ZEIGARNIK (VÒNG LẶP MỞ) & AIDA-X:
   - Attention Open-Loop (0–3s): Đặt ngay câu hỏi hoặc chi tiết lửng lơ ("Khoan, coi kỹ chỗ này mới thấy điểm bất ngờ...") buộc não người xem phải đợi lời giải.
   - Interest (3–12s): Thả từng mảnh ghép quan sát từ video, chưa vội kết luận hết để giữ trí tò mò.
   - Desire / Mid-Clip Payoff (12–22s): Mở nút thắt vòng lặp bằng chi tiết đắt giá nhất trong khung hình.
   - Action: Nối tiếp tự nhiên từ mạch cảm xúc vừa vỡ òa sang hành động mục tiêu.`,
      en: `1) ZEIGARNIK OPEN-LOOP & AIDA-X:
   - 0–3s Open Loop: Open an unresolved observational question that locks working-memory attention.
   - Interest: Pace visual clues deliberately before unveiling the main insight.
   - Mid-Clip Payoff: Close the curiosity loop with verified footage proof.
   - Action: Transition smoothly into a compliant closing cue.`,
    },
    kahneman_loss: {
      vi: `1) THUYẾT TRIỂN VỌNG KAHNEMAN (SYSTEM-1 & TRÁNH TỔN THẤT):
   - Loss-Aversion Frame (0–4s): Nhấn mạnh điều dễ mất / sai lầm thường gặp nếu bỏ qua kiểm chứng thực tế (não phản ứng mạnh gấp 2 lần trước rủi ro mất mát).
   - Cognitive Anchor (4–14s): Đưa mốc so sánh khách quan dễ hiểu cho Hệ thống 1 của não (trước-sau, thật-ảo, chuẩn mực rõ ràng).
   - Balanced Risk Transparency (14–24s): Chỉ rõ điều kiện phù hợp và điểm cần tự kiểm tra thêm để người xem cảm thấy an toàn tuyệt đối.`,
      en: `1) KAHNEMAN PROSPECT THEORY & COGNITIVE CONTRAST:
   - 0–4s Loss Frame: Highlight the subtle pitfall viewers regret overlooking before acting.
   - 4–14s System-1 Contrast Anchor: Provide intuitive, scannable comparison cues directly grounded in frames.
   - 14–24s Safety & Clarity: Outline real trade-offs or verification points so judgment feels effortless.`,
    },
    cialdini_unity: {
      vi: `1) BỘ 7 ĐÒN BẨY CIALDINI & HIỆU ỨNG PRATFALL CHÂN THẬT:
   - Authority From Visual Evidence: Không tự xưng chuyên gia; chứng minh bằng chi tiết tinh tường quan sát được ngay trên khung hình.
   - Social Unity ("Tụi mình / Cả nhà cùng cảnh ngộ"): Tạo cảm giác đứng cùng chiến tuyến với người xem, chia sẻ góc nhìn bảo vệ lợi ích chung.
   - Pratfall Trust Trigger: Chủ động nhắc 1 điểm chưa hoàn hảo hoặc thông tin cần kiểm chứng thêm — chi tiết này xóa tan phòng bị quảng cáo.`,
      en: `1) CIALDINI INFLUENCE & PRATFALL TRUST ARCHITECTURE:
   - Observational Authority: Demonstrate expertise through sharp frame-level inspection rather than boastful labels.
   - Shared Identity / Unity: Speak alongside the audience's real stakes and goals.
   - Pratfall Honesty: Explicitly state one limitation or unverified detail to maximize perceived authenticity.`,
    },
    vak_nlp: {
      vi: `1) NGÔN TỪ THÔI MIÊN ĐA GIÁC QUAN VAK & QUY LUẬT ĐỈNH–CUỐI (PEAK-END):
   - Visual (Thị giác): Gọi tên ánh sáng, sắc độ, đường nét, chuyển động nhìn thấy rõ.
   - Auditory & Kinesthetic (Thính giác & Xúc giác): Kích hoạt nơ-ron gương qua từ ngữ mô phỏng cảm giác ("đầm tay", "mát mịn", "thoáng đãng", "nghe êm ru").
   - Peak-End Rule: Đẩy 1 khoảnh khắc ấn tượng nhất ở 2/3 clip và kết bằng câu chốt ấm áp đọng lại dư vị tin cậy.`,
      en: `1) MULTI-SENSORY VAK MIRROR NEURONS & PEAK-END RULE:
   - Layer concrete Visual + Auditory + Tactile descriptors tied to visible frame details to stimulate mirror neurons.
   - Craft one vivid peak insight near 65% runtime and close on a calm, memorable Peak-End takeaway.`,
    },
    story_brand: {
      vi: `1) STORYBRAND & HIỆU ỨNG SỞ HỮU TÂM TRÍ (ENDOWMENT SIMULATION):
   - Viewer is Hero: Đặt khán giả vào vị trí nhân vật chính đang đi tìm giải pháp cho vấn đề đời thường của họ.
   - Mental Ownership: Dùng ngôn từ giúp người xem hình dung chính họ đang cầm trên tay / trải nghiệm không gian này trong sinh hoạt hằng ngày.
   - Trusted Guide: Người kể đóng vai bạn đồng hành từng trải, chỉ rõ cái hay lẫn điểm cần lưu tâm.`,
      en: `1) STORYBRAND HERO ARC & ENDOWMENT SIMULATION:
   - Center the viewer's real-life desire and daily tension first.
   - Simulate lived ownership so specs become tangible everyday moments.
   - Keep the narrator in the calm, credible guide role.`,
    },
  };

  const selectedArch = architectureByFramework[resolved];
  return isEn
    ? `NEURO-PSYCHOLOGY & PERSUASION ARCHITECTURE [${def.fullTitleEn}]:
${selectedArch.en}
- Tone alignment: ${input.tonePreset || 'Persuasive & Authentic'}.
- ${domainGuard}`
    : `PHÁC ĐỒ TÂM LÝ HỌC THẦN KINH & THUYẾT PHỤC HIỆN ĐẠI [${def.fullTitleVi}]:
${selectedArch.vi}
- Đồng bộ tông giọng: ${input.tonePreset || 'Thuyết phục & Truyền cảm'}.
- ${domainGuard}`;
}

function clampScore(val: number, min = 35, max = 99): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function splitCleanSentences(text: string): string[] {
  const cleaned = (text || '').replace(/\[[^\]]*\]/g, ' ').trim();
  if (!cleaned) return [];
  const primary = cleaned
    .split(/(?<=[.?!…])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);
  if (primary.length >= 2) return primary;
  const byClause = cleaned
    .split(/[;—–]\s+|\s*,\s+(?=(?:và|nhưng|rồi|bù lại|đặc biệt|cả nhà|and|but|plus)\b)/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 8);
  return byClause.length >= 2 ? byClause : primary;
}

/**
 * Deterministic cognitive & neuro-persuasion audit of any review script/hook/CTA.
 * Gives honest, repeatable telemetry without hardcoded random scores.
 */
export function analyzeScriptNeuroPersuasion(input: {
  script: string;
  hookBannerText?: string;
  ctaText?: string;
  frameworkId?: unknown;
  mode: ReviewAnalysisMode;
  language?: 'vi' | 'en';
  durationSec?: number;
  observedVisuals?: string[];
  uniqueSellingPoints?: string[];
  cons?: string[];
}): NeuroPersuasionBlueprint {
  const effectiveFramework = resolveEffectiveFramework(input.frameworkId, input.mode);
  const def = getNeuroFrameworkDefinition(effectiveFramework);
  const isEn = input.language === 'en';
  const script = (input.script || '').trim();
  const hook = (input.hookBannerText || '').trim();
  const cta = (input.ctaText || '').trim();
  const fullText = `${hook} ${script} ${cta}`.trim();
  const sentences = splitCleanSentences(script);
  const duration = Math.max(8, Math.round(input.durationSec || 25));

  // 1. Attention Hook 3s (Pattern interrupt + question/urgency/curiosity cues)
  const firstSentence = sentences[0] || '';
  const hasPatternInterrupt =
    /(?:khoan|đừng|cảnh báo|sự thật|bất ngờ|nhìn kỹ|coi kỹ|tại sao|có ai|bạn có|hold on|wait|before|stop|look closely|\?)/i.test(
      `${hook} ${firstSentence}`
    );
  const hookWordCount = firstSentence.split(/\s+/).filter(Boolean).length;
  const attentionHook3s = clampScore(
    52 +
      (hook.length >= 12 ? 16 : hook.length > 0 ? 8 : 0) +
      (hasPatternInterrupt ? 18 : 4) +
      (hookWordCount > 0 && hookWordCount <= 22 ? 9 : 2)
  );

  // 2. Sensory VAK Mirror-Neuron Activation
  const sensoryMatches =
    fullText.match(
      /(?:nhìn|coi|ngắm|sờ|cầm|chạm|đầm|mịn|êm|mát|sáng|bóng|nhám|giòn|thơm|nghe|cảm giác|thoáng|rõ nét|cận cảnh|feel|touch|look|crisp|smooth|bright|sound|weight)/gi
    ) || [];
  const visualBonus = Math.min(12, (input.observedVisuals?.length || 0) * 3);
  const sensoryActivation = clampScore(
    46 + Math.min(34, sensoryMatches.length * 6) + visualBonus
  );

  // 3. Trust, Evidence & Pratfall Candor
  const candorMatches =
    fullText.match(
      /(?:nhược điểm|lưu ý|kiểm tra|cần xem|thực tế|quan sát|chưa rõ|rủi ro|cẩn thận|khách quan|pháp lý|tham khảo|trade-?off|honest|verify|risk|watch out|however|but)/gi
    ) || [];
  const hasConsEvidence = (input.cons?.length || 0) > 0;
  const trustCredibility = clampScore(
    50 +
      Math.min(24, candorMatches.length * 7) +
      (hasConsEvidence ? 12 : 0) +
      Math.min(10, (input.observedVisuals?.length || 0) * 2)
  );

  // 4. Value Contrast & Objection Neutralization
  const contrastMatches =
    fullText.match(
      /(?:thay vì|tốn|tiết kiệm|bền|đáng|tầm giá|so với|khác biệt|nhanh|gọn|tiện|giải pháp|ưu thế|instead of|worth|save|faster|easier|compare|value)/gi
    ) || [];
  const uspBonus = Math.min(14, (input.uniqueSellingPoints?.length || 0) * 4);
  const valueContrast = clampScore(
    48 + Math.min(30, contrastMatches.length * 6) + uspBonus
  );

  // 5. Emotional Arc & Peak-End Retention
  const avgSentenceWords =
    sentences.length > 0
      ? sentences.reduce((sum, s) => sum + s.split(/\s+/).filter(Boolean).length, 0) /
        sentences.length
      : 0;
  const hasClosingPeak =
    sentences.length >= 3 &&
    /(?:túm lại|chốt lại|nhớ|đáng|trải nghiệm|cùng|nha|hen|finally|bottom line|remember|worth)/i.test(
      sentences[sentences.length - 1]
    );
  const emotionalPeakEnd = clampScore(
    48 +
      (sentences.length >= 3 ? 16 : sentences.length * 5) +
      (avgSentenceWords >= 8 && avgSentenceWords <= 24 ? 14 : 6) +
      (hasClosingPeak ? 14 : 4)
  );

  // 6. Frictionless Action Clarity
  const hasClearAction =
    cta.length >= 10 &&
    /(?:giỏ hàng|xem|bình luận|follow|theo dõi|lưu|kiểm tra|vneid|csgt|rủi ro|comment|save|check|cart|follow|verify)/i.test(
      `${cta} ${sentences[sentences.length - 1] || ''}`
    );
  const actionClarity = clampScore(50 + (cta.length >= 8 ? 18 : 4) + (hasClearAction ? 24 : 8));

  const overallPersuasionScore = clampScore(
    attentionHook3s * 0.22 +
      sensoryActivation * 0.16 +
      trustCredibility * 0.2 +
      valueContrast * 0.16 +
      emotionalPeakEnd * 0.14 +
      actionClarity * 0.12
  );

  const scores: NeuroPersuasionScores = {
    attentionHook3s,
    sensoryActivation,
    trustCredibility,
    valueContrast,
    emotionalPeakEnd,
    actionClarity,
    overallPersuasionScore,
  };

  // Extract up to 3 distinct triggers tied to non-overlapping moments in the script
  const triggers: NeuroCognitiveTriggerItem[] = [];
  const openingPhrase = (firstSentence || hook).slice(0, 140);
  if (openingPhrase) {
    triggers.push({
      triggerName: isEn ? '0–3s Amygdala Pattern Interrupt' : 'Ngắt Nhiễu 3 Giây Đầu (Pattern Interrupt)',
      stageSec: '00:00 – 00:03',
      psychologicalPrinciple: `${def.shortName} · Attention Capture`,
      exactPhraseUsed: openingPhrase,
      intendedBrainEffect: isEn
        ? 'Halts habitual thumb-scrolling by framing immediate relevance.'
        : 'Ngắt phản xạ lướt vô thức của Hệ thống 1 bằng câu mở có điểm neo chú ý ngay lập tức.',
    });
  }

  const midSentence = sentences.length >= 3 ? sentences[Math.floor(sentences.length / 2)] : sentences[1];
  if (midSentence && midSentence.slice(0, 140) !== openingPhrase) {
    triggers.push({
      triggerName: isEn
        ? 'VAK Mirror-Neuron & Observational Proof'
        : 'Kích Hoạt Nơ-Ron Gương & Bằng Chứng Thị Giác',
      stageSec: `00:${String(Math.max(4, Math.round(duration * 0.3))).padStart(2, '0')} – 00:${String(
        Math.max(8, Math.round(duration * 0.68))
      ).padStart(2, '0')}`,
      psychologicalPrinciple: 'Sensory Grounding · Visual-Audio Lock',
      exactPhraseUsed: midSentence.slice(0, 140),
      intendedBrainEffect: isEn
        ? 'Links spoken narrative directly to visible frame proof so claims feel self-evident.'
        : 'Khớp lời thoại trực tiếp với chi tiết thực tế trên khung hình để người xem tự tin kiểm chứng.',
    });
  }

  const rawClosingCandidate =
    sentences.length >= 2 ? sentences[sentences.length - 1] : cta;
  const closingPhrase = (rawClosingCandidate || '').slice(0, 140);
  if (
    closingPhrase &&
    closingPhrase !== openingPhrase &&
    closingPhrase !== (midSentence || '').slice(0, 140)
  ) {
    triggers.push({
      triggerName: isEn ? 'Peak-End & Frictionless Next Step' : 'Quy Luật Đỉnh–Cuối & Điều Hướng Sạch',
      stageSec: `00:${String(Math.max(9, Math.round(duration * 0.72))).padStart(2, '0')} – 00:${String(
        duration
      ).padStart(2, '0')}`,
      psychologicalPrinciple: 'Kahneman Peak-End · Micro-Commitment',
      exactPhraseUsed: closingPhrase,
      intendedBrainEffect: isEn
        ? 'Locks memorable impression and nudges a safe, low-friction next step.'
        : 'Ghim ấn tượng tin cậy cuối clip và dẫn dắt hành động tiếp theo không gây áp lực phản kháng.',
    });
  }

  const objectionHandlers: NeuroObjectionHandler[] = buildModeDefaultObjections(input.mode, isEn);

  // Actionable weakest-dimension tip
  const dimensionTips: Array<[string, number, string]> = [
    ['attentionHook3s', attentionHook3s, isEn ? 'Tighten the first 3 seconds with a sharper contrast question or visual curiosity hook.' : 'Rút gọn câu mở 0–3s và mở bằng một câu hỏi tò mò hoặc cảnh báo sai lầm thực tế để giữ chân mạnh hơn.'],
    ['sensoryActivation', sensoryActivation, isEn ? 'Add 2–3 concrete tactile or visual sensory phrases describing texture, sound, or lighting.' : 'Thêm 2–3 từ gợi giác quan (độ đầm tay, ánh sáng, chất liệu, âm thanh thật) để kích hoạt nơ-ron gương tốt hơn.'],
    ['trustCredibility', trustCredibility, isEn ? 'Apply the Pratfall Effect by mentioning one honest trade-off or check point to double credibility.' : 'Áp dụng Hiệu ứng Pratfall: nêu thẳng 1 điểm lưu ý nhỏ hoặc mục cần kiểm chứng để tăng độ tin cậy thật.'],
    ['valueContrast', valueContrast, isEn ? 'Contrast the old hassle vs. observed benefit clearly so System-1 grasps the value fast.' : 'Thêm 1 vế so sánh rõ sự khác biệt trước/sau hoặc chi phí ẩn tránh được để nổi bật giá trị tức thì.'],
  ];
  const weakest = dimensionTips.sort((a, b) => a[1] - b[1])[0];

  return {
    selectedFrameworkId: effectiveFramework,
    frameworkName: isEn ? def.fullTitleEn : def.fullTitleVi,
    neuroStrategySummary: isEn ? def.descriptionEn : def.descriptionVi,
    cognitiveTriggersApplied: triggers,
    persuasionScores: scores,
    objectionHandlers,
    nextLevelImprovementTip: weakest ? weakest[2] : isEn ? def.sciencePillarsEn : def.sciencePillarsVi,
  };
}

function buildModeDefaultObjections(
  mode: ReviewAnalysisMode,
  isEn: boolean
): NeuroObjectionHandler[] {
  switch (mode) {
    case 'normal':
      return isEn
        ? [
            {
              viewerDoubt: '"Is this secretly a sponsored sales ad?"',
              neuroRebuttal: 'Pure storytelling tone + zero shopping CTAs preserves authentic relatability.',
            },
            {
              viewerDoubt: '"Why should I watch until the end?"',
              neuroRebuttal: 'Open-loop curiosity in the opening beat rewards viewer patience at the climax.',
            },
          ]
        : [
            {
              viewerDoubt: '"Clip này có đang gài bán hàng trá hình không?"',
              neuroRebuttal: 'Giữ 100% mạch kể chuyện đời thật và tuyệt đối không chèn lời mời mua giúp xóa sạch rào cản phòng bị.',
            },
            {
              viewerDoubt: '"Có gì hay để xem hết clip mà không lướt qua?"',
              neuroRebuttal: 'Gieo vòng lặp tò mò ngay 3s đầu và giữ cao trào trải nghiệm ở 2/3 thời lượng.',
            },
          ];
    case 'crypto':
      return isEn
        ? [
            {
              viewerDoubt: '"Is the creator pushing FOMO or guaranteeing fake returns?"',
              neuroRebuttal: 'Balances two-way bull/bear price levels strictly from visible chart evidence + explicit NFA risk control.',
            },
          ]
        : [
            {
              viewerDoubt: '"Kênh này đang lùa gà hô hào x10 hay đọc dữ liệu thật?"',
              neuroRebuttal: 'Trình bày song song kịch bản tăng/giảm từ mốc giá thấy trên chart kèm kỷ luật quản trị rủi ro (NFA).',
            },
            {
              viewerDoubt: '"Tâm lý FOMO có đang bóp méo nhận định không?"',
              neuroRebuttal: 'Chặn FOMO ngay 3 giây đầu theo nguyên lý Kahneman để đưa người xem về trạng thái quan sát khách quan.',
            },
          ];
    case 'civic':
      return isEn
        ? [
            {
              viewerDoubt: '"Is this clickbait outrage or factual civic reporting?"',
              neuroRebuttal: 'Separates observed facts strictly from unverified details and anchors solutions in official reporting channels.',
            },
          ]
        : [
            {
              viewerDoubt: '"Bài phản ánh có đang quy chụp cảm tính hay công kích cá nhân không?"',
              neuroRebuttal: 'Tách bạch bằng chứng nhìn thấy trên camera với điều chưa xác minh, giữ giọng văn chuẩn mực báo chí & pháp luật.',
            },
          ];
    case 'realestate':
      return isEn
        ? [
            {
              viewerDoubt: '"Are the broker claims hiding legal or orientation flaws?"',
              neuroRebuttal: 'Pairs sensory architectural immersion with an explicit Due Diligence inspection checklist.',
            },
          ]
        : [
            {
              viewerDoubt: '"Môi giới có đang tô hồng diện tích, giá hay giấu rủi ro pháp lý không?"',
              neuroRebuttal: 'Chỉ đọc đúng thông số hiển thị và chủ động đính kèm checklist thẩm định pháp lý / thực địa cho người mua.',
            },
          ];
    case 'product':
    default:
      return isEn
        ? [
            {
              viewerDoubt: '"Only showing pros makes this feel biased."',
              neuroRebuttal: 'Pratfall candor highlights real caveats alongside visual proof so the recommendation earns genuine trust.',
            },
            {
              viewerDoubt: '"Will this actually save time/effort in real daily use?"',
              neuroRebuttal: 'Frames concrete observed demonstrations to compress perceived effort and boost certainty.',
            },
          ]
        : [
            {
              viewerDoubt: '"Review khen một chiều quá, có nói thật nhược điểm không?"',
              neuroRebuttal: 'Chủ động áp dụng Hiệu ứng Pratfall chỉ ra điểm lưu ý khách quan song hành cùng trải nghiệm thật trên video.',
            },
            {
              viewerDoubt: '"Mua về có rườm rà khó xài hoặc tốn công như lời đồn không?"',
              neuroRebuttal: 'Chứng minh thao tác thực tế nhanh gọn (Hormozi Effort Reduction) ngay trong khung hình cận cảnh.',
            },
          ];
  }
}

/**
 * Safely merges Gemini's AI-generated neuroAnalysis with deterministic structural guardrails
 * so scores, triggers, and strategy labels are always valid, bounded, and grounded.
 */
export function mergeOrBuildNeuroBlueprint(
  aiNeuroRaw: unknown,
  fallbackInput: Parameters<typeof analyzeScriptNeuroPersuasion>[0]
): NeuroPersuasionBlueprint {
  const baseline = analyzeScriptNeuroPersuasion(fallbackInput);
  if (!aiNeuroRaw || typeof aiNeuroRaw !== 'object') {
    return baseline;
  }

  const raw = aiNeuroRaw as Record<string, any>;
  const rawScores = (raw.persuasionScores && typeof raw.persuasionScores === 'object'
    ? raw.persuasionScores
    : {}) as Record<string, unknown>;

  const pickScore = (val: unknown, fallback: number): number => {
    const n = Number(val);
    return Number.isFinite(n) && n >= 20 && n <= 100 ? Math.round(n) : fallback;
  };

  const scores: NeuroPersuasionScores = {
    attentionHook3s: pickScore(rawScores.attentionHook3s, baseline.persuasionScores.attentionHook3s),
    sensoryActivation: pickScore(
      rawScores.sensoryActivation,
      baseline.persuasionScores.sensoryActivation
    ),
    trustCredibility: pickScore(rawScores.trustCredibility, baseline.persuasionScores.trustCredibility),
    valueContrast: pickScore(rawScores.valueContrast, baseline.persuasionScores.valueContrast),
    emotionalPeakEnd: pickScore(rawScores.emotionalPeakEnd, baseline.persuasionScores.emotionalPeakEnd),
    actionClarity: pickScore(rawScores.actionClarity, baseline.persuasionScores.actionClarity),
    overallPersuasionScore: 0,
  };
  scores.overallPersuasionScore = clampScore(
    scores.attentionHook3s * 0.22 +
      scores.sensoryActivation * 0.16 +
      scores.trustCredibility * 0.2 +
      scores.valueContrast * 0.16 +
      scores.emotionalPeakEnd * 0.14 +
      scores.actionClarity * 0.12
  );

  const triggers: NeuroCognitiveTriggerItem[] = Array.isArray(raw.cognitiveTriggersApplied)
    ? raw.cognitiveTriggersApplied
        .filter((t: any) => t && typeof t === 'object' && String(t.triggerName || '').trim())
        .slice(0, 5)
        .map((t: any) => ({
          triggerName: String(t.triggerName).trim(),
          stageSec: String(t.stageSec || '00:00').trim(),
          psychologicalPrinciple: String(t.psychologicalPrinciple || 'Behavioral Science').trim(),
          exactPhraseUsed: String(t.exactPhraseUsed || '').trim(),
          intendedBrainEffect: String(t.intendedBrainEffect || '').trim(),
        }))
    : [];

  const objectionHandlers: NeuroObjectionHandler[] = Array.isArray(raw.objectionHandlers)
    ? raw.objectionHandlers
        .filter((o: any) => o && typeof o === 'object' && String(o.viewerDoubt || '').trim())
        .slice(0, 4)
        .map((o: any) => ({
          viewerDoubt: String(o.viewerDoubt).trim(),
          neuroRebuttal: String(o.neuroRebuttal || '').trim(),
        }))
    : [];

  return {
    selectedFrameworkId: normalizeNeuroFrameworkId(
      raw.selectedFrameworkId || baseline.selectedFrameworkId
    ),
    frameworkName: String(raw.frameworkName || '').trim() || baseline.frameworkName,
    neuroStrategySummary:
      String(raw.neuroStrategySummary || '').trim() || baseline.neuroStrategySummary,
    cognitiveTriggersApplied:
      triggers.length > 0 ? triggers : baseline.cognitiveTriggersApplied,
    persuasionScores: scores,
    objectionHandlers:
      objectionHandlers.length > 0 ? objectionHandlers : baseline.objectionHandlers,
    nextLevelImprovementTip:
      String(raw.nextLevelImprovementTip || '').trim() || baseline.nextLevelImprovementTip,
  };
}
