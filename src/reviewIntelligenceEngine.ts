import { auditTikTokCompliance } from './proDirectorEngine';
import type { ReviewAnalysisMode, ReviewReport } from './types';

export interface QuickHookTemplate {
  id: string;
  label: string;
  bannerText: string;
  spokenHook: string;
  style: 'tiktok-red' | 'tiktok-yellow' | 'cyberpunk-neon' | 'beast-glow' | 'editorial-royal';
}

export interface ReviewReadinessCheck {
  id: 'hook' | 'pacing' | 'visual_truth' | 'compliance' | 'subtitles';
  label: string;
  passed: boolean;
  detail: string;
}

export interface ReviewExecutiveMetrics {
  wordCount: number;
  estimatedSpeechSec: number;
  targetDurationSec: number;
  wordsPerSec: number;
  pacingVerdict: 'optimal' | 'too-short' | 'too-long' | 'empty';
  verifiedVisualsCount: number;
  userContextCount: number;
  unverifiedCount: number;
  complianceScore: number;
  complianceIssueCount: number;
  subtitleCount: number;
  passedChecksCount: number;
  totalChecksCount: number;
  readinessChecks: ReviewReadinessCheck[];
}

export function cleanSpeechWordsCount(script: string): number {
  if (!script) return 0;
  const cleaned = script
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[*#_~`•\-+]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function parseHighlightTimestampSec(text: string): number | null {
  if (!text) return null;
  const mmss = text.match(/\b(\d{1,2}):(\d{2})\b/);
  if (mmss) {
    const m = parseInt(mmss[1], 10);
    const s = parseInt(mmss[2], 10);
    if (Number.isFinite(m) && Number.isFinite(s) && s < 60) {
      return m * 60 + s;
    }
  }
  const secMatch = text.match(/(?:^|[\s\[(])(\d+(?:\.\d+)?)\s*(?:s|giây)\b/i);
  if (secMatch) {
    const s = parseFloat(secMatch[1]);
    if (Number.isFinite(s) && s >= 0) return s;
  }
  return null;
}

export function computeReviewReadinessReport(params: {
  review: ReviewReport;
  editedScript: string;
  hookBannerText?: string;
  durationSec?: number;
  subtitleCount?: number;
  mode?: ReviewAnalysisMode;
  language?: 'vi' | 'en';
}): ReviewExecutiveMetrics {
  const {
    review,
    editedScript,
    hookBannerText = '',
    durationSec = 20,
    subtitleCount = 0,
    mode = review.reviewMode || 'product',
    language = 'vi',
  } = params;

  const isEn = language === 'en';
  const activeScript = (editedScript || review.marketingScript || '').trim();
  const wordCount = cleanSpeechWordsCount(activeScript);
  const safeDuration = Math.max(5, Math.round((durationSec || 20) * 10) / 10);
  const estimatedSpeechSec = Math.round((wordCount / 2.25) * 10) / 10;
  const wordsPerSec = Math.round((wordCount / safeDuration) * 10) / 10;

  const minWords = Math.max(10, Math.round(safeDuration * 1.95));
  const maxWords = Math.round(safeDuration * 2.45);
  let pacingVerdict: ReviewExecutiveMetrics['pacingVerdict'] = 'optimal';
  if (wordCount === 0) pacingVerdict = 'empty';
  else if (wordCount < minWords) pacingVerdict = 'too-short';
  else if (wordCount > maxWords) pacingVerdict = 'too-long';

  const verifiedVisualsCount = Array.isArray(review.observedVisuals) ? review.observedVisuals.length : 0;
  const userContextCount = Array.isArray(review.userProvidedContext) ? review.userProvidedContext.length : 0;
  const unverifiedCount = Array.isArray(review.unverifiedNotes) ? review.unverifiedNotes.length : 0;

  const compliance = auditTikTokCompliance({
    script: activeScript,
    hookBannerText,
    ctaText: review.ctaText || '',
  });
  const findings = Array.isArray(compliance?.findings) ? compliance.findings : [];

  const hasHook = Boolean(hookBannerText.trim()) || activeScript.includes('[SIÊU HOOK') || wordCount >= 8;
  const pacingPassed = pacingVerdict === 'optimal';
  const visualPassed = verifiedVisualsCount > 0 || !review.needsMoreData;
  const compliancePassed = compliance.score >= 85 && compliance.highRiskCount === 0;
  const subtitlesPassed = subtitleCount > 0;

  const readinessChecks: ReviewReadinessCheck[] = [
    {
      id: 'hook',
      label: isEn ? '3s Opening Hook' : 'Hook 3s mở đầu',
      passed: hasHook,
      detail: hasHook
        ? isEn ? 'Headline hook & opening set' : 'Đã có điểm dừng 3 giây đầu'
        : isEn ? 'Add a sharp opening hook' : 'Cần bổ sung câu Hook mở màn',
    },
    {
      id: 'pacing',
      label: isEn ? 'Video Timing Sync' : 'Nhịp lời khớp video',
      passed: pacingPassed,
      detail:
        pacingVerdict === 'optimal'
          ? `${wordCount} ${isEn ? 'words' : 'từ'} (~${estimatedSpeechSec}s / ${Math.round(safeDuration)}s)`
          : pacingVerdict === 'too-short'
            ? isEn
              ? `${wordCount}/${minWords} words — voiceover finishes early`
              : `Thiếu ${minWords - wordCount} từ so với ${Math.round(safeDuration)}s`
            : pacingVerdict === 'too-long'
              ? isEn
                ? `${wordCount}/${maxWords} words — slightly dense`
                : `Dư ${wordCount - maxWords} từ so với ${Math.round(safeDuration)}s`
              : isEn ? 'No voiceover script yet' : 'Chưa có lời thoại lồng tiếng',
    },
    {
      id: 'visual_truth',
      label: isEn ? 'Visual Evidence Audit' : 'Kiểm chứng khung hình',
      passed: visualPassed,
      detail:
        verifiedVisualsCount > 0
          ? isEn
            ? `${verifiedVisualsCount} observed · ${unverifiedCount} to verify`
            : `${verifiedVisualsCount} chi tiết thấy rõ · ${unverifiedCount} cần lưu ý`
          : isEn ? 'Needs clearer visual details' : 'Cần thêm chi tiết thực tế từ cảnh quay',
    },
    {
      id: 'compliance',
      label: isEn ? 'Policy & Mode Shield' : 'Khiên chính sách & ngữ cảnh',
      passed: compliancePassed,
      detail: `${compliance.score}/100 · ${findings.length === 0 ? (isEn ? 'Clean' : 'Sạch từ nhạy cảm') : `${findings.length} ${isEn ? 'flags' : 'cảnh báo'}`}`,
    },
    {
      id: 'subtitles',
      label: isEn ? 'Timed Subtitles' : 'Phụ đề đồng bộ',
      passed: subtitlesPassed,
      detail: subtitlesPassed
        ? `${subtitleCount} ${isEn ? 'synced segments' : 'phân cảnh khớp giây'}`
        : isEn ? 'Generate script to build subtitles' : 'Chưa có phân cảnh phụ đề',
    },
  ];

  const passedChecksCount = readinessChecks.filter((c) => c.passed).length;

  return {
    wordCount,
    estimatedSpeechSec,
    targetDurationSec: safeDuration,
    wordsPerSec,
    pacingVerdict,
    verifiedVisualsCount,
    userContextCount,
    unverifiedCount,
    complianceScore: compliance.score,
    complianceIssueCount: findings.length,
    subtitleCount,
    passedChecksCount,
    totalChecksCount: readinessChecks.length,
    readinessChecks,
  };
}

export function buildModeAwareQuickHooks(params: {
  productName: string;
  mode: ReviewAnalysisMode;
  language?: 'vi' | 'en';
}): QuickHookTemplate[] {
  const { productName, mode, language = 'vi' } = params;
  const cleanName = (productName || (language === 'en' ? 'this subject' : 'nội dung này'))
    .replace(/\(.*?\)/g, '')
    .trim();
  const upperName = cleanName.toUpperCase();
  const isEn = language === 'en';

  if (mode === 'normal') {
    if (isEn) {
      return [
        {
          id: 'curiosity',
          label: 'Real Moment',
          bannerText: `THE REAL STORY BEHIND ${upperName} MOST PEOPLE MISS`,
          spokenHook: `Wait for a quick second—here is the honest story behind ${cleanName} that almost nobody notices at first...`,
          style: 'tiktok-yellow',
        },
        {
          id: 'detail',
          label: 'Close-Up',
          bannerText: `LOOK CLOSELY AT WHAT ACTUALLY HAPPENS IN THIS CLIP`,
          spokenHook: `Pause right here and watch closely what unfolds frame by frame in ${cleanName}...`,
          style: 'cyberpunk-neon',
        },
        {
          id: 'perspective',
          label: 'Atmosphere',
          bannerText: `WHY THIS EVERYDAY MOMENT FEELS SO MEMORABLE`,
          spokenHook: `There is something genuinely grounding about ${cleanName} when you slow down to look at the full picture...`,
          style: 'editorial-royal',
        },
        {
          id: 'debate',
          label: 'Open Take',
          bannerText: `WOULD YOU HAVE REACTED THE SAME WAY HERE?`,
          spokenHook: `After watching ${cleanName} carefully from start to finish, here is my honest perspective...`,
          style: 'beast-glow',
        },
      ];
    }
    return [
      {
        id: 'curiosity',
        label: 'Khoảnh Khắc Thật',
        bannerText: `CÂU CHUYỆN ĐẰNG SAU ${upperName} MÀ ÍT AI ĐỂ Ý`,
        spokenHook: `Khoan lướt qua nha, câu chuyện thật đằng sau ${cleanName} có một chi tiết cực kỳ thú vị mà coi kỹ mới thấy nè...`,
        style: 'tiktok-yellow',
      },
      {
        id: 'detail',
        label: 'Góc Nhìn Sâu',
        bannerText: `SOI KỸ TỪNG GIÂY TRONG KHUNG HÌNH ${upperName}`,
        spokenHook: `Dừng lại ba giây coi kỹ diễn biến thực tế trong ${cleanName} cùng mình hen...`,
        style: 'cyberpunk-neon',
      },
      {
        id: 'perspective',
        label: 'Cảm Xúc Đời Thường',
        bannerText: `ĐIỀU KHIẾN AI XEM ${upperName} CŨNG PHẢI CHẬM LẠI`,
        spokenHook: `Bữa nay tụi mình cùng ngồi xuống nhìn nhận lại trọn vẹn khoảnh khắc rất đời thường này nha...`,
        style: 'editorial-royal',
      },
      {
        id: 'debate',
        label: 'Góc Thảo Luận',
        bannerText: `NẾU LÀ BẠN TRONG TÌNH HUỐNG NÀY THÌ SAO?`,
        spokenHook: `Xem hết từ đầu tới cuối ${cleanName}, thiệt sự mỗi người sẽ có một cảm nhận riêng luôn đó...`,
        style: 'beast-glow',
      },
    ];
  }

  if (mode === 'civic') {
    if (isEn) {
      return [
        {
          id: 'alert',
          label: 'Safety Alert',
          bannerText: `ROAD SAFETY WARNING: WATCH THIS SITUATION CAREFULLY`,
          spokenHook: `Take a close, objective look at this safety hazard in ${cleanName} so everyone avoids a similar risk...`,
          style: 'tiktok-red',
        },
        {
          id: 'rule',
          label: 'Rule Context',
          bannerText: `PUBLIC ORDER CHECK: WHAT RULES APPLY HERE?`,
          spokenHook: `Look carefully at the lane markings and movement in ${cleanName} to see why this moment matters for public safety...`,
          style: 'tiktok-yellow',
        },
        {
          id: 'prevention',
          label: 'Risk Lesson',
          bannerText: `A PREVENTABLE MISTAKE CAUGHT ON CAMERA`,
          spokenHook: `One careless second on the street can put surrounding commuters in danger—let us break down what happened...`,
          style: 'cyberpunk-neon',
        },
        {
          id: 'awareness',
          label: 'Civic Takeaway',
          bannerText: `SHARED RESPONSIBILITY KEEPS STREETS SAFER`,
          spokenHook: `Reviewing real footage like ${cleanName} objectively helps build stronger road awareness across the community...`,
          style: 'editorial-royal',
        },
      ];
    }
    return [
      {
        id: 'alert',
        label: 'Cảnh Báo An Toàn',
        bannerText: `CẢNH BÁO HIỆN TRƯỜNG: TÌNH HUỐNG MẤT AN TOÀN CẦN LƯU Ý`,
        spokenHook: `Mọi người coi kỹ tình huống thực tế trong ${cleanName} để rút kinh nghiệm giữ an toàn cho bản thân và người xung quanh nha...`,
        style: 'tiktok-red',
      },
      {
        id: 'rule',
        label: 'Góc Quy Định',
        bannerText: `PHÂN TÍCH KHÁCH QUAN DIỄN BIẾN & QUY TẮC GIAO THÔNG`,
        spokenHook: `Quan sát kỹ vạch kẻ và hướng di chuyển trong khung hình ${cleanName}, đây là điểm rất dễ phát sinh rủi ro va chạm...`,
        style: 'tiktok-yellow',
      },
      {
        id: 'prevention',
        label: 'Bài Học Phòng Tránh',
        bannerText: `CHỈ MỘT GIÂY BẤT CẨN CÓ THỂ GÂY HỆ LỤY ĐÁNG TIẾC`,
        spokenHook: `Ghi nhận trực tiếp từ hiện trường cho thấy chỉ một thao tác thiếu quan sát cũng đủ làm cả đoạn đường gặp nguy hiểm...`,
        style: 'cyberpunk-neon',
      },
      {
        id: 'awareness',
        label: 'Ý Thức Cộng Đồng',
        bannerText: `CHUNG TAY XÂY DỰNG VĂN HÓA GIAO THÔNG AN TOÀN`,
        spokenHook: `Phản ánh khách quan những hình ảnh như ${cleanName} giúp mỗi người tụi mình nâng cao ý thức hơn khi ra đường...`,
        style: 'editorial-royal',
      },
    ];
  }

  if (mode === 'crypto') {
    if (isEn) {
      return [
        {
          id: 'structure',
          label: 'Price Structure',
          bannerText: `KEY LIQUIDITY ZONE & CHART STRUCTURE ON ${upperName}`,
          spokenHook: `Looking strictly at the visible price structure on ${cleanName}, here is the technical zone worth watching right now...`,
          style: 'cyberpunk-neon',
        },
        {
          id: 'risk',
          label: 'Risk Management',
          bannerText: `DO NOT OVERLOOK THIS INVALIDATION LEVEL FIRST`,
          spokenHook: `Before reacting to volatility on ${cleanName}, check where structure breaks and how risk sits on both sides...`,
          style: 'tiktok-red',
        },
        {
          id: 'scenarios',
          label: '2 Scenarios',
          bannerText: `BULL VS BEAR SCENARIOS ON ${upperName} EXPLAINED`,
          spokenHook: `Instead of guessing direction on ${cleanName}, let us map out two objective scenarios directly from the chart...`,
          style: 'tiktok-yellow',
        },
        {
          id: 'nfa',
          label: 'Data Discipline',
          bannerText: `OBJECTIVE CHART BREAKDOWN · STAY DISCIPLINED`,
          spokenHook: `Reading volume behavior and candle reaction on ${cleanName} helps keep emotions out of decision making...`,
          style: 'editorial-royal',
        },
      ];
    }
    return [
      {
        id: 'structure',
        label: 'Cấu Trúc Giá',
        bannerText: `VÙNG THANH KHOẢN & CẤU TRÚC GIÁ ĐÁNG CHÚ Ý TRÊN ${upperName}`,
        spokenHook: `Nhìn trực tiếp lên cấu trúc nến của ${cleanName}, đây là vùng phản ứng giá tụi mình cần theo dõi cực kỳ sát sao nha...`,
        style: 'cyberpunk-neon',
      },
      {
        id: 'risk',
        label: 'Quản Trị Rủi Ro',
        bannerText: `KIỂM TRA KỸ MỐC VÔ HIỆU HÓA TRƯỚC KHI RA QUYẾT ĐỊNH`,
        spokenHook: `Trước khi bị cuốn theo biến động trên ${cleanName}, phải xác định rõ điểm gãy cấu trúc để tự bảo vệ vốn trước nè...`,
        style: 'tiktok-red',
      },
      {
        id: 'scenarios',
        label: 'Đa Kịch Bản',
        bannerText: `HAI KỊCH BẢN TĂNG - GIẢM RÕ RÀNG TRÊN BIỂU ĐỒ ${upperName}`,
        spokenHook: `Thay vì đoán mò một chiều, tụi mình bóc tách thẳng hai kịch bản xác suất dựa trên vùng cung cầu nhìn thấy trên màn hình...`,
        style: 'tiktok-yellow',
      },
      {
        id: 'nfa',
        label: 'Tư Duy Kỷ Luật',
        bannerText: `ĐỌC DỮ LIỆU KHÁCH QUAN · KHÔNG CHẠY THEO FOMO`,
        spokenHook: `Phân tích kỹ hành vi giá và khối lượng trên ${cleanName} giúp giữ cái đầu lạnh, tuyệt đối không FOMO mù quáng hen...`,
        style: 'editorial-royal',
      },
    ];
  }

  if (mode === 'realestate') {
    if (isEn) {
      return [
        {
          id: 'layout',
          label: 'Space & Light',
          bannerText: `INSIDE ${upperName}: LAYOUT FLOW & NATURAL LIGHT CHECK`,
          spokenHook: `Step inside ${cleanName}—let us evaluate how the actual floor plan, natural light, and ceiling proportions feel...`,
          style: 'editorial-royal',
        },
        {
          id: 'finishing',
          label: 'Materials',
          bannerText: `CLOSER LOOK AT REAL FINISHES & LIVABILITY`,
          spokenHook: `Beyond staged photos, watching the real walk-through of ${cleanName} reveals material quality and practical storage...`,
          style: 'tiktok-yellow',
        },
        {
          id: 'diligence',
          label: 'Due Diligence',
          bannerText: `KEY CHECKS BEFORE SCHEDULING AN ON-SITE VIEWING`,
          spokenHook: `Before placing any deposit on ${cleanName}, inspect orientation, ambient noise, and original legal paperwork first...`,
          style: 'cyberpunk-neon',
        },
        {
          id: 'lifestyle',
          label: 'Buyer Fit',
          bannerText: `WHO ACTUALLY FITS THIS SPACE BEST?`,
          spokenHook: `Every home serves a distinct lifestyle—let us break down who ${cleanName} fits best and what trade-offs exist...`,
          style: 'beast-glow',
        },
      ];
    }
    return [
      {
        id: 'layout',
        label: 'Không Gian & Ánh Sáng',
        bannerText: `BÊN TRONG ${upperName}: BỐ CỤC & ÁNH SÁNG THỰC TẾ RA SAO?`,
        spokenHook: `Bước vô không gian thực tế của ${cleanName}, tụi mình cùng đánh giá kỹ độ thoáng, ánh sáng tự nhiên và công năng từng khu vực nha...`,
        style: 'editorial-royal',
      },
      {
        id: 'finishing',
        label: 'Chất Liệu Bàn Giao',
        bannerText: `SOI KỸ CHẤT LIỆU HOÀN THIỆN & TẦM NHÌN THỰC TẾ`,
        spokenHook: `Coi tận mắt từng chi tiết hoàn thiện và tầm view bên ngoài của ${cleanName} mới thấy hết giá trị ở thật...`,
        style: 'tiktok-yellow',
      },
      {
        id: 'diligence',
        label: 'Thẩm Định Pháp Lý',
        bannerText: `NHỮNG ĐIỂM CẦN ĐỐI CHIẾU KỸ TRƯỚC KHI ĐI XEM NHÀ`,
        spokenHook: `Trước khi quyết định với ${cleanName}, anh chị nhớ kiểm tra trực tiếp hướng nắng, độ ồn xung quanh và hồ sơ pháp lý gốc hen...`,
        style: 'cyberpunk-neon',
      },
      {
        id: 'lifestyle',
        label: 'Phù Hợp An Cư',
        bannerText: `KHÔNG GIAN NÀY PHÙ HỢP VỚI GIA ĐÌNH NÀO NHẤT?`,
        spokenHook: `Mỗi bất động sản đều có ưu và nhược điểm riêng, cùng xem ${cleanName} hợp nhất với nhu cầu ở thật hay đầu tư nha...`,
        style: 'beast-glow',
      },
    ];
  }

  // Default: mode === 'product'
  if (isEn) {
    return [
      {
        id: 'warning',
        label: 'Honest Warning',
        bannerText: `WATCH THIS REAL-WORLD TEST OF ${upperName} FIRST!`,
        spokenHook: `Hold on before ordering ${cleanName}—watch this close-up hands-on check first so you know what to expect...`,
        style: 'tiktok-red',
      },
      {
        id: 'truth',
        label: 'Real Verdict',
        bannerText: `THE UNFILTERED PROS & CONS OF ${upperName}!`,
        spokenHook: `After putting ${cleanName} through real daily use, here is what actually stands out and what you should consider...`,
        style: 'tiktok-yellow',
      },
      {
        id: 'value',
        label: 'Smart Choice',
        bannerText: `IS ${upperName} ACTUALLY WORTH YOUR MONEY?`,
        spokenHook: `Stop guessing from glossy product photos—let us look directly at how ${cleanName} performs in real frames...`,
        style: 'beast-glow',
      },
      {
        id: 'comparison',
        label: 'Detail Audit',
        bannerText: `CLOSE-UP QUALITY CHECK ON ${upperName}`,
        spokenHook: `Zooming straight into the build and finish of ${cleanName}, these details make the real difference in daily use...`,
        style: 'cyberpunk-neon',
      },
    ];
  }

  return [
    {
      id: 'warning',
      label: 'Cảnh Báo Thực Tế',
      bannerText: `KHOAN VỘI CHỌN ${upperName} NẾU CHƯA COI CLIP NÀY!`,
      spokenHook: `Khoan vội chọn ${cleanName} nếu cả nhà chưa coi hết đánh giá cận cảnh thực tế này nha...`,
      style: 'tiktok-red',
    },
    {
      id: 'truth',
      label: 'Ưu Nhược Thật',
      bannerText: `TRẢI NGHIỆM THẬT ${upperName}: ĐIỂM KHEN & ĐIỂM CẦN LƯU Ý!`,
      spokenHook: `Đây là đánh giá thẳng thắn cả điểm khen lẫn điểm cần lưu ý của em ${cleanName} sau khi soi kỹ từng chi tiết nè...`,
      style: 'tiktok-yellow',
    },
    {
      id: 'value',
      label: 'Giá Trị Xứng Đáng',
      bannerText: `CHẤT LƯỢNG THỰC TẾ CỦA ${upperName} CÓ ĐÁNG TIỀN KHÔNG?`,
      spokenHook: `Đừng chỉ nhìn ảnh quảng cáo, tụi mình kiểm chứng trực tiếp công năng của ${cleanName} ngay trên khung hình thật nha...`,
      style: 'beast-glow',
    },
    {
      id: 'comparison',
      label: 'Soi Cận Cảnh',
      bannerText: `KIỂM CHỨNG TỪNG CHI TIẾT HOÀN THIỆN CỦA ${upperName}`,
      spokenHook: `Soi cận cảnh chất liệu và cách hoàn thiện thực tế của ${cleanName}, nhìn kỹ sẽ thấy khác biệt liền đó...`,
      style: 'cyberpunk-neon',
    },
  ];
}

export function getModeCtaActionMeta(
  mode: ReviewAnalysisMode,
  language: 'vi' | 'en' = 'vi'
): { kicker: string; actionLabel: string } {
  const isEn = language === 'en';
  switch (mode) {
    case 'realestate':
      return {
        kicker: isEn ? 'DUE DILIGENCE & NEXT STEP' : 'ĐỊNH HƯỚNG XEM THỰC TẾ & PHÁP LÝ',
        actionLabel: isEn ? 'Voiceover CTA Ready' : 'Tạo Lồng Tiếng Đoạn Kết',
      };
    case 'civic':
      return {
        kicker: isEn ? 'CIVIC AWARENESS & REPORTING' : 'THÔNG ĐIỆP Ý THỨC & PHẢN ÁNH CHÍNH THỐNG',
        actionLabel: isEn ? 'Voiceover Summary Ready' : 'Tạo Lồng Tiếng Thông Điệp',
      };
    case 'crypto':
      return {
        kicker: isEn ? 'RISK DISCIPLINE & NFA NOTE' : 'KẾT LUẬN PHÂN TÍCH & QUẢN TRỊ RỦI RO',
        actionLabel: isEn ? 'Voiceover Brief Ready' : 'Tạo Lồng Tiếng Phân Tích',
      };
    case 'normal':
      return {
        kicker: isEn ? 'ORGANIC COMMUNITY QUESTION' : 'LỜI KẾT TƯƠNG TÁC TỰ NHIÊN',
        actionLabel: isEn ? 'Voiceover Story Ready' : 'Tạo Lồng Tiếng Kể Chuyện',
      };
    case 'product':
    default:
      return {
        kicker: isEn ? 'CONVERSION CALL TO ACTION' : 'KÊU GỌI HÀNH ĐỘNG CHUYỂN ĐỔI',
        actionLabel: isEn ? 'Generate Voiceover Now' : 'Lồng Giọng Đoạn Kết Ngay',
      };
  }
}
