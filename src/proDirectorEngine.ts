import { ReviewAnalysisMode, ReviewReport, UploadedVideoSegment } from './types';

export interface TimelineSubtitleSlice {
  text: string;
  start: number;
  end: number;
  translation?: string;
  sentenceIndex?: number;
}

// ============================================================================
// MỤC 2: TIKTOK SHOP POLICY SHIELD (COMPLIANCE AI GUARD + SAFE SAIGON REWRITE)
// ============================================================================

export type ComplianceSeverity = 'high' | 'medium';
export type ComplianceLocation = 'script' | 'subtitles' | 'hook' | 'cta';

export interface ComplianceRule {
  id: string;
  pattern: RegExp;
  category: string;
  severity: ComplianceSeverity;
  reasonVi: string;
  suggestionVi: string;
  replacementSaigon: string;
  replacementEn: string;
}

export interface ComplianceFinding {
  ruleId: string;
  location: ComplianceLocation;
  matchedText: string;
  category: string;
  severity: ComplianceSeverity;
  reasonVi: string;
  suggestionVi: string;
  replacementSaigon: string;
  count: number;
}

export interface ComplianceReport {
  status: 'SAFE' | 'WARNING' | 'HIGH_RISK';
  score: number;
  highRiskCount: number;
  mediumRiskCount: number;
  findings: ComplianceFinding[];
  summaryVi: string;
}

const COMPLIANCE_RULES: ComplianceRule[] = [
  {
    id: 'medical_cure_dut_diem',
    pattern: /(?<![\p{L}\p{N}])(?:đặc\s+trị|trị\s+dứt\s+điểm|chữa\s+dứt\s+điểm|chữa\s+khỏi(?:\s+hoàn\s+toàn)?|hết\s+bệnh\s+vĩnh\s+viễn|dứt\s+điểm\s+hoàn\s+toàn)(?![\p{L}\p{N}])/giu,
    category: 'Cam kết điều trị y tế',
    severity: 'high',
    reasonVi: 'TikTok Shop / Meta cấm khẳng định sản phẩm tiêu dùng chữa khỏi hoặc đặc trị bệnh lý.',
    suggestionVi: 'Đổi sang mô tả trải nghiệm hỗ trợ chăm sóc dịu nhẹ.',
    replacementSaigon: 'hỗ trợ cải thiện rõ rệt',
    replacementEn: 'helps noticeably soothe and support',
  },
  {
    id: 'medical_replace_medicine',
    pattern: /(?<![\p{L}\p{N}])(?:thay\s+thế\s+thuốc(?:\s+chữa\s+bệnh)?|tái\s+tạo\s+tức\s+thì|ngăn\s+ngừa\s+ung\s+thư|tiêu\s+diệt\s+100%\s+vi\s+khuẩn)(?![\p{L}\p{N}])/giu,
    category: 'Khẳng định y khoa bị cấm',
    severity: 'high',
    reasonVi: 'Dễ bị khóa giỏ hàng vì vi phạm quy định sản phẩm y tế / thực phẩm chức năng.',
    suggestionVi: 'Dùng cụm từ chăm sóc bảo vệ hằng ngày.',
    replacementSaigon: 'hỗ trợ chăm sóc và bảo vệ mỗi ngày',
    replacementEn: 'supports gentle daily care',
  },
  {
    id: 'absolute_guarantee_100',
    pattern: /(?<![\p{L}\p{N}])(?:cam\s+kết\s+100%|hiệu\s+quả\s+100%|100%\s+hiệu\s+quả|chắc\s+chắn\s+(?:hết|khỏi|thành\s+công)|tuyệt\s+đối\s+100%|hoàn\s+tiền\s+100%)(?![\p{L}\p{N}])/giu,
    category: 'Cam kết tuyệt đối 100%',
    severity: 'high',
    reasonVi: 'Từ ngữ khẳng định kết quả tuyệt đối 100% thường bị hệ thống duyệt quảng cáo đánh rớt reach.',
    suggestionVi: 'Thay bằng trải nghiệm thực tế khách quan.',
    replacementSaigon: 'mang lại trải nghiệm thực tế rất ấn tượng',
    replacementEn: 'delivers a noticeably consistent experience',
  },
  {
    id: 'permanent_claim',
    pattern: /(?<![\p{L}\p{N}])(?:vĩnh\s+viễn|hết\s+sạch\s+tận\s+gốc|không\s+bao\s+giờ\s+tái\s+phát|trắng\s+bật\s+tông\s+sau\s+1\s+đêm|giảm\s+cân\s+cấp\s+tốc)(?![\p{L}\p{N}])/giu,
    category: 'Phóng đại công dụng tức thì',
    severity: 'high',
    reasonVi: 'Cam kết vĩnh viễn hoặc tác dụng cấp tốc sau 1 đêm vi phạm chính sách nội dung trung thực.',
    suggestionVi: 'Chuyển sang mô tả hiệu quả dần theo thời gian sử dụng đều đặn.',
    replacementSaigon: 'cải thiện nhẹ nhàng khi dùng đều đặn',
    replacementEn: 'gradually supports smoother results with regular use',
  },
  {
    id: 'unverified_superlative',
    pattern: /(?<![\p{L}\p{N}])(?:số\s*1\s+(?:thế\s+giới|việt\s+nam)|tốt\s+nhất\s+(?:thế\s+giới|thị\s+trường|hiện\s+nay)|duy\s+nhất\s+trên\s+thị\s+trường|top\s*1\s+toàn\s+cầu|vô\s+đối)(?![\p{L}\p{N}])/giu,
    category: 'So sánh nhất không kiểm chứng',
    severity: 'medium',
    reasonVi: 'Cần giấy chứng nhận khi nói "số 1" hoặc "tốt nhất thị trường", dễ bị hạn chế đề xuất.',
    suggestionVi: 'Diễn đạt mềm mại theo góc nhìn người trải nghiệm.',
    replacementSaigon: 'rất đáng cân nhắc trong tầm giá',
    replacementEn: 'a standout pick in its category',
  },
  {
    id: 'cheapest_price_claim',
    pattern: /(?<![\p{L}\p{N}])(?:rẻ\s+nhất\s+(?:thị\s+trường|việt\s+nam|shopee|tiktok)|rẻ\s+vô\s+địch|giá\s+sốc\s+nhất\s+vũ\s+trụ|rẻ\s+bèo)(?![\p{L}\p{N}])/giu,
    category: 'Tuyên bố giá rẻ nhất',
    severity: 'medium',
    reasonVi: 'Nói "rẻ nhất thị trường" dễ kích hoạt bộ lọc kiểm duyệt giá và so sánh sai lệch.',
    suggestionVi: 'Nhấn mạnh giá trị tương xứng chất lượng.',
    replacementSaigon: 'mức giá rất dễ tiếp cận so với chất lượng',
    replacementEn: 'great everyday value for the quality',
  },
  {
    id: 'authentic_100_claim',
    pattern: /(?<![\p{L}\p{N}])(?:chính\s+hãng\s+100%|hàng\s+quốc\s+dân|siêu\s+phẩm\s+quốc\s+dân)(?![\p{L}\p{N}])/giu,
    category: 'Từ khóa nhạy cảm thương hiệu',
    severity: 'medium',
    reasonVi: 'Cụm "chính hãng 100%" cần ủy quyền thương hiệu trên TikTok Shop để tránh bóp hiển thị.',
    suggestionVi: 'Nhắc đến tem nhãn, đóng gói rõ ràng quan sát được.',
    replacementSaigon: 'đóng gói chỉn chu và tem nhãn rõ ràng',
    replacementEn: 'neatly packaged with clear labeling',
  },
  {
    id: 'off_platform_redirect',
    pattern: /(?<![\p{L}\p{N}])(?:inbox\s+zalo|nhắn\s+(?:tin\s+)?zalo|qua\s+zalo|chuyển\s+khoản\s+riêng|bấm\s+link\s+bio\s+mua\s+ngoài)(?![\p{L}\p{N}])/giu,
    category: 'Điều hướng giao dịch ngoài sàn',
    severity: 'high',
    reasonVi: 'TikTok cấm kéo khách hàng ra khỏi giỏ hàng sàn sang Zalo hoặc chuyển khoản ngoài.',
    suggestionVi: 'Điều hướng thẳng về giỏ hàng trên video.',
    replacementSaigon: 'xem chi tiết ngay tại giỏ hàng góc trái nha',
    replacementEn: 'check the official product tag right on screen',
  },
  {
    id: 'english_banned_claims',
    pattern: /(?<![\p{L}\p{N}])(?:miracle\s+cure|cures\s+100%|guaranteed\s+results|100%\s+authentic|cheapest\s+on\s+the\s+market|#1\s+in\s+the\s+world)(?![\p{L}\p{N}])/giu,
    category: 'Prohibited English Claim',
    severity: 'high',
    reasonVi: 'Platform compliance restricts absolute medical/superlative guarantees without documentation.',
    suggestionVi: 'Replace with grounded experiential phrasing.',
    replacementSaigon: 'trải nghiệm thực tế rất đáng chú ý',
    replacementEn: 'reliable real-world performance',
  },
  {
    id: 'crypto_guaranteed_profit',
    pattern: /(?<![\p{L}\p{N}])(?:cam\s+kết\s+(?:x\d+|lãi|lợi\s+nhuận|sinh\s+lời)|lãi\s+chắc\s+chắn\s+100%|kèo\s+chắc\s+thắng|kèo\s+chắc\s+ăn(?:\s+100%)?|all[\s-]in\s+chắc\s+thắng|bảo\s+đảm\s+lời|guaranteed\s+profit|100%\s+guaranteed\s+roi)(?![\p{L}\p{N}])/giu,
    category: 'Cam kết lợi nhuận tài chính / Crypto',
    severity: 'high',
    reasonVi: 'TikTok/Reels cấm tuyệt đối nội dung hứa hẹn lợi nhuận chắc chắn hoặc xúi all-in tiền mã hóa.',
    suggestionVi: 'Đổi sang góc nhìn dữ liệu thị trường và quản trị rủi ro.',
    replacementSaigon: 'góc nhìn dữ liệu tham khảo để mình quản lý rủi ro',
    replacementEn: 'data-driven scenario to manage risk carefully',
  },
  {
    id: 'crypto_risky_advice',
    pattern: /(?<![\p{L}\p{N}])(?:xúi\s+all[\s-]in|vay\s+mượn\s+vào\s+lệnh|chắc\s+chắn\s+bay\s+x\d+)(?![\p{L}\p{N}])/giu,
    category: 'Khuyến nghị đầu tư mạo hiểm',
    severity: 'high',
    reasonVi: 'Nội dung kêu gọi vay mượn hoặc all-in vi phạm nghiêm trọng chính sách an toàn tài chính.',
    suggestionVi: 'Nhắc người xem theo dõi vùng giá quan trọng và giữ kỷ luật vốn.',
    replacementSaigon: 'theo dõi sát vùng giá quan trọng và giữ kỷ luật vốn',
    replacementEn: 'watch key levels closely with strict risk discipline',
  },
  {
    id: 'forex_guaranteed_signals',
    pattern: /(?<![\p{L}\p{N}])(?:bắn\s+tín\s+hiệu\s+bao\s+lời|tín\s+hiệu\s+thắng\s+100%|copy\s*trade\s+lãi\s+cố\s+định|x2\s+tài\s+khoản\s+trong\s+ngày|cam\s*kết\s+lợi\s+nhuận\s+mỗi\s+(?:ngày|tuần|tháng)|100%\s+win\s*rate|guaranteed\s+pips)(?![\p{L}\p{N}])/giu,
    category: 'Cam kết tín hiệu Forex / Ngoại hối',
    severity: 'high',
    reasonVi: 'Nền tảng cấm tuyệt đối nội dung cam kết win rate 100%, bao lời Forex hoặc hứa hẹn nhân tài khoản cố định.',
    suggestionVi: 'Chuyển sang phân tích cấu trúc giá, vùng hỗ trợ/kháng cự và quản trị rủi ro trên từng lệnh.',
    replacementSaigon: 'góc nhìn cấu trúc biểu đồ và kỷ luật quản trị rủi ro',
    replacementEn: 'price-structure context with strict risk management',
  },
  {
    id: 'civic_doxxing_defamation',
    pattern: /(?<![\p{L}\p{N}])(?:truy\s+lùng\s+danh\s+tính|tìm\s+địa\s+chỉ\s+nhà|xử\s+đẹp\s+(?:nó|hắn)|đánh\s+cho\s+chừa|bóc\s+phốt\s+cả\s+(?:nhà|dòng\s+họ)|công\s+bố\s+số\s+điện\s+thoại|đồ\s+mất\s+dạy)(?![\p{L}\p{N}])/giu,
    category: 'Công kích cá nhân / Kêu gọi trả đũa (Doxxing)',
    severity: 'high',
    reasonVi: 'Mạng xã hội và pháp luật nghiêm cấm truy lùng danh tính cá nhân, kích động bạo lực hoặc bôi nhọ danh dự khi phản ánh sự việc.',
    suggestionVi: 'Giữ thái độ phản ánh văn minh, kiến nghị cơ quan chức năng xác minh đúng thẩm quyền.',
    replacementSaigon: 'kiến nghị cơ quan chức năng xác minh và xử lý theo quy định pháp luật',
    replacementEn: 'respectfully refer the observed incident to proper authorities for review',
  },
  {
    id: 'civic_unverified_accusation',
    pattern: /(?<![\p{L}\p{N}])(?:chắc\s+chắn\s+(?:say\s+xỉn|ngáo\s+đá|bỏ\s+trốn)|tội\s+phạm\s+100%|kẻ\s+thủ\s+ác\s+chắc\s+chắn)(?![\p{L}\p{N}])/giu,
    category: 'Quy kết chủ quan chưa qua kiểm chứng',
    severity: 'medium',
    reasonVi: 'Không tự quy kết nồng độ cồn, chất kích thích hay tội danh hình sự nếu chỉ nhìn qua video chưa có kết luận chính thức.',
    suggestionVi: 'Mô tả đúng hành vi quan sát được và đề nghị lực lượng chức năng kiểm tra.',
    replacementSaigon: 'có dấu hiệu vi phạm cần lực lượng chức năng kiểm tra làm rõ',
    replacementEn: 'shows potential safety concerns pending official verification',
  },
  {
    id: 'realestate_guaranteed_roi',
    pattern: /(?<![\p{L}\p{N}])(?:cam\s+kết\s+(?:sinh\s+lời|tăng\s+giá|lợi\s+nhuận|ra\s+hàng)\s*(?:chắc\s+chắn|100%|x2|x3)?|chắc\s+chắn\s+(?:tăng\s+giá|lên\s+quận|sinh\s+lời)|sổ\s+(?:đỏ|hồng)\s+trao\s+tay\s+100%|mua\s+là\s+lời\s+ngay|guaranteed\s+(?:real\s+estate\s+)?roi|risk[-\s]?free\s+property)(?![\p{L}\p{N}])/giu,
    category: 'Cam Kết Sinh Lời / Pháp Lý Bất Động Sản Thổi Phồng',
    severity: 'high',
    reasonVi: 'Quảng cáo bất động sản cấm cam kết chắc chắn tăng giá, sinh lời hoặc khẳng định pháp lý tuyệt đối khi chưa xác minh hồ sơ gốc.',
    suggestionVi: 'Trình bày tiềm năng khu vực khách quan kèm khuyến nghị khách hàng kiểm tra pháp lý thực tế.',
    replacementSaigon: 'tiềm năng khai thác dài hạn đáng cân nhắc sau khi thẩm định kỹ pháp lý',
    replacementEn: 'long-term livability and rental potential subject to independent legal due diligence',
  },
  {
    id: 'realestate_fake_scarcity_pressure',
    pattern: /(?<![\p{L}\p{N}])(?:căn\s+cuối\s+cùng\s+duy\s+nhất\s+toàn\s+dự\s+án|rẻ\s+nhất\s+khu\s+vực\s+không\s+đâu\s+có|cháy\s+hàng\s+100%|không\s+mua\s+hôm\s+nay\s+mất\s+cơ\s+hội\s+đổi\s+đời)(?![\p{L}\p{N}])/giu,
    category: 'Tạo Khan Hiếm Giả / Ép Cọc Bất Động Sản',
    severity: 'medium',
    reasonVi: 'Ngôn từ tạo khan hiếm tuyệt đối hoặc ép tâm lý xuống tiền dễ bị thuật toán gắn cờ thổi phồng môi giới.',
    suggestionVi: 'Dùng thông tin rổ hàng thực tế và mời người xem đi xem nhà mẫu trực tiếp.',
    replacementSaigon: 'quỹ căn đẹp đang mở tham quan thực tế để khách hàng tự trải nghiệm',
    replacementEn: 'curated units currently available for private in-person viewing',
  },
];

function scanSurfaceForCompliance(
  text: string,
  location: ComplianceLocation,
  findingsMap: Map<string, ComplianceFinding>
): void {
  if (!text || !text.trim()) return;

  for (const rule of COMPLIANCE_RULES) {
    rule.pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = rule.pattern.exec(text)) !== null) {
      const matchedText = match[0].trim();
      const key = `${rule.id}|${location}|${matchedText.toLowerCase()}`;
      const existing = findingsMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        findingsMap.set(key, {
          ruleId: rule.id,
          location,
          matchedText,
          category: rule.category,
          severity: rule.severity,
          reasonVi: rule.reasonVi,
          suggestionVi: rule.suggestionVi,
          replacementSaigon: rule.replacementSaigon,
          count: 1,
        });
      }
      if (match.index === rule.pattern.lastIndex) {
        rule.pattern.lastIndex += 1;
      }
    }
  }
}

export function auditTikTokCompliance(input: {
  script?: string;
  subtitles?: TimelineSubtitleSlice[];
  hookBannerText?: string;
  ctaText?: string;
}): ComplianceReport {
  const findingsMap = new Map<string, ComplianceFinding>();

  scanSurfaceForCompliance(input.script || '', 'script', findingsMap);
  scanSurfaceForCompliance(input.hookBannerText || '', 'hook', findingsMap);
  scanSurfaceForCompliance(input.ctaText || '', 'cta', findingsMap);

  if (Array.isArray(input.subtitles) && input.subtitles.length > 0) {
    const joinedSubs = input.subtitles.map((s) => s.text || '').join(' | ');
    scanSurfaceForCompliance(joinedSubs, 'subtitles', findingsMap);
  }

  const findings = Array.from(findingsMap.values()).sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'high' ? -1 : 1;
    return b.count - a.count;
  });

  const highRiskCount = findings.filter((f) => f.severity === 'high').length;
  const mediumRiskCount = findings.filter((f) => f.severity === 'medium').length;
  const penalty = highRiskCount * 18 + mediumRiskCount * 8;
  const score = Math.max(0, Math.min(100, 100 - penalty));

  let status: ComplianceReport['status'] = 'SAFE';
  if (highRiskCount > 0 || score < 70) {
    status = 'HIGH_RISK';
  } else if (mediumRiskCount > 0 || score < 95) {
    status = 'WARNING';
  }

  let summaryVi = 'Kịch bản, phụ đề & CTA đều sạch chuẩn chính sách TikTok Shop.';
  if (status === 'HIGH_RISK') {
    summaryVi = `Phát hiện ${highRiskCount} cụm từ rủi ro cao dễ bị bóp reach hoặc khóa giỏ hàng. Nên chuẩn hóa ngay 1 chạm.`;
  } else if (status === 'WARNING') {
    summaryVi = `Có ${mediumRiskCount} cụm từ so sánh/quá mức nhẹ. Chuẩn hóa để tăng độ an toàn tài khoản.`;
  }

  return {
    status,
    score,
    highRiskCount,
    mediumRiskCount,
    findings,
    summaryVi,
  };
}

export function applySafeSaigonRewrite(
  text: string,
  options?: { isEnglish?: boolean }
): { rewrittenText: string; replacementsCount: number } {
  if (!text) return { rewrittenText: '', replacementsCount: 0 };
  let updated = text;
  let replacementsCount = 0;

  for (const rule of COMPLIANCE_RULES) {
    rule.pattern.lastIndex = 0;
    updated = updated.replace(rule.pattern, (matched) => {
      replacementsCount += 1;
      const replacement = options?.isEnglish ? rule.replacementEn : rule.replacementSaigon;
      const isAllCaps =
        matched.length > 2 &&
        matched === matched.toUpperCase() &&
        matched !== matched.toLowerCase();
      if (isAllCaps) {
        return replacement.toUpperCase();
      }
      if (matched.charAt(0) === matched.charAt(0).toUpperCase() && matched.charAt(0) !== matched.charAt(0).toLowerCase()) {
        return replacement.charAt(0).toUpperCase() + replacement.slice(1);
      }
      return replacement;
    });
  }

  updated = updated.replace(/\s{2,}/g, ' ').trim();
  return { rewrittenText: updated, replacementsCount };
}

export function rewriteReviewForCompliance(input: {
  script: string;
  hookBannerText: string;
  ctaText: string;
  subtitleSegments?: TimelineSubtitleSlice[];
  isEnglish?: boolean;
}): {
  script: string;
  hookBannerText: string;
  ctaText: string;
  subtitleSegments?: TimelineSubtitleSlice[];
  changedCount: number;
  beforeReport: ComplianceReport;
  afterReport: ComplianceReport;
} {
  const beforeReport = auditTikTokCompliance({
    script: input.script,
    subtitles: input.subtitleSegments,
    hookBannerText: input.hookBannerText,
    ctaText: input.ctaText,
  });

  const sRes = applySafeSaigonRewrite(input.script, { isEnglish: input.isEnglish });
  const hRes = applySafeSaigonRewrite(input.hookBannerText, { isEnglish: input.isEnglish });
  const cRes = applySafeSaigonRewrite(input.ctaText, { isEnglish: input.isEnglish });

  let subChanged = 0;
  const rewrittenSubs = input.subtitleSegments
    ? input.subtitleSegments.map((seg) => {
        const res = applySafeSaigonRewrite(seg.text, { isEnglish: input.isEnglish });
        subChanged += res.replacementsCount;
        return { ...seg, text: res.rewrittenText };
      })
    : undefined;

  const afterReport = auditTikTokCompliance({
    script: sRes.rewrittenText,
    subtitles: rewrittenSubs,
    hookBannerText: hRes.rewrittenText,
    ctaText: cRes.rewrittenText,
  });

  return {
    script: sRes.rewrittenText,
    hookBannerText: hRes.rewrittenText,
    ctaText: cRes.rewrittenText,
    subtitleSegments: rewrittenSubs,
    changedCount: sRes.replacementsCount + hRes.replacementsCount + cRes.replacementsCount + subChanged,
    beforeReport,
    afterReport,
  };
}

// ============================================================================
// MỤC 1: AI HOOK MULTIVERSE & RETENTION CURVE / DEAD-ZONE GUARD
// ============================================================================

export type HookVariantType = 'pain_point' | 'visual_curiosity' | 'value_anchor';
export type HookBannerVisualStyle = 'tiktok-yellow' | 'tiktok-red' | 'cyberpunk-neon' | 'beast-glow' | 'editorial-royal';

export interface HookVariantOption {
  id: HookVariantType;
  badgeLabel: string;
  titleVi: string;
  hookBannerText: string;
  spokenOpening: string;
  hookStyle: HookBannerVisualStyle;
  rationaleVi: string;
}

export function cleanProductDisplayName(rawName: string): string {
  return (rawName || 'Sản phẩm')
    .replace(/\(.*?\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function generateHookMultiverse(input: {
  productName?: string;
  category?: string;
  summary?: string;
  uniqueSellingPoints?: string[];
  observedVisuals?: string[];
  ctaText?: string;
  language?: 'vi' | 'en';
  reviewMode?: ReviewAnalysisMode;
}): HookVariantOption[] {
  const cleanName = cleanProductDisplayName(input.productName || 'sản phẩm này');
  const upperName = cleanName.toUpperCase();
  const isEn = input.language === 'en';
  const combinedText = `${input.category || ''} ${cleanName}`;
  const isRealEstate =
    input.reviewMode === 'realestate' ||
    /(bất\s*động\s*sản|căn\s*hộ|penthouse|duplex|biệt\s*thự|villa|shophouse|nhà\s*phố|đất\s*nền|chung\s*cư|mặt\s*tiền|sổ\s*hồng|sổ\s*đỏ|khu\s*đô\s*thị)/i.test(
      combinedText
    );
  const isCivic =
    !isRealEstate &&
    (input.reviewMode === 'civic' ||
      /(vi\s*phạm|giao\s*thông|an\s*ninh\s*trật\s*tự|vượt\s*đèn\s*đỏ|ngược\s*chiều|lấn\s*chiếm|cảnh\s*báo\s*atgt|phản\s*ánh\s*hiện\s*trường|bãi\s*xe\s*trái\s*phép|trật\s*tự\s*đô\s*thị)/i.test(
        combinedText
      ));
  const isForex =
    !isRealEstate &&
    !isCivic &&
    /(forex|ngoại\s*hối|xauusd|xau\/usd|eurusd|eur\/usd|gbpusd|gbp\/usd|usdjpy|usd\/jpy|audusd|usdcad|dxy|us30|nas100|mt4|mt5|ctrader|tỷ\s*giá|cặp\s*tiền)/i.test(
      combinedText
    );
  const isCrypto =
    !isRealEstate &&
    !isCivic &&
    (input.reviewMode === 'crypto' ||
      isForex ||
      /(crypto|bitcoin|btc|eth|altcoin|heatmap|fear\s*&\s*greed|on-chain|thị trường tài chính)/i.test(
        combinedText
      ));

  const firstUsp = (input.uniqueSellingPoints?.[0] || '').trim();
  const firstVisual = (input.observedVisuals?.[0] || '').trim();

  if (isRealEstate) {
    if (isEn) {
      return [
        {
          id: 'pain_point',
          badgeLabel: 'A · Due Diligence',
          titleVi: 'Thẩm Định Thực Tế & Tránh Lệch Kỳ Vọng Khi Đi Xem Nhà',
          hookBannerText: `TOUR CHECK ${upperName}: WHAT BROCHURES DON'T SHOW`,
          spokenOpening: `Before booking a private viewing for ${cleanName}, look closely at the real layout, natural light, and practical details on site...`,
          hookStyle: 'editorial-royal',
          rationaleVi: 'Mở đầu bằng góc nhìn thẩm định độc lập, tạo niềm tin với tệp khách mua ở thực và nhà đầu tư sành sỏi.',
        },
        {
          id: 'visual_curiosity',
          badgeLabel: 'B · Architectural Tour',
          titleVi: 'Zoom Cận Cảnh Kiến Trúc, Tầm View & Chất Liệu Bàn Giao',
          hookBannerText: `INSIDE ${upperName}: SPACE, FINISHES & VIEW`,
          spokenOpening: firstVisual
            ? `Step straight inside ${cleanName} and notice this architectural detail: ${firstVisual.slice(0, 72)}...`
            : `Walk through the actual spatial flow and finishing touches captured inside ${cleanName}...`,
          hookStyle: 'tiktok-yellow',
          rationaleVi: 'Khai thác trực diện lợi thế không gian, ánh sáng tự nhiên và vật liệu nội thất trong khung hình.',
        },
        {
          id: 'value_anchor',
          badgeLabel: 'C · Livability & Value',
          titleVi: 'Neo Giá Trị An Cư, Tiện Ích & Biên Độ Khai Thác Thực Tế',
          hookBannerText: `WHO IS ${upperName} ACTUALLY BUILT FOR?`,
          spokenOpening: firstUsp
            ? `The defining strength that sets ${cleanName} apart on location is this: ${firstUsp.slice(0, 75)}...`
            : `Here is our balanced appraisal of livability, neighborhood connectivity, and long-term holding value for ${cleanName}...`,
          hookStyle: 'editorial-royal',
          rationaleVi: 'Định vị rõ chân dung cư dân phù hợp, nâng tầm đẳng cấp bài review bất động sản.',
        },
      ];
    }

    return [
      {
        id: 'pain_point',
        badgeLabel: 'A · Thẩm Định Thực Tế',
        titleVi: 'Soi Kỹ Điểm Thực Tế Trước Khi Xuống Tiền Hay Đặt Cọc',
        hookBannerText: `ĐI XEM THỰC TẾ ${upperName}: ĐỪNG CHỈ NGHE QUA BẢN VẼ!`,
        spokenOpening: `Cả nhà đi coi nhà hay tìm chốn an cư nhớ soi kỹ góc quay thực tế tại ${cleanName} này nha, nhìn tận mắt mới thấy rõ công năng và ánh sáng ra sao...`,
        hookStyle: 'editorial-royal',
        rationaleVi: 'Định vị phong thái reviewer thẩm định bất động sản chuyên nghiệp, khách quan và uy tín.',
      },
      {
        id: 'visual_curiosity',
        badgeLabel: 'B · Không Gian & Tầm View',
        titleVi: 'Cận Cảnh Bố Trí Kiến Trúc, Nội Thất & Tầm Nhìn',
        hookBannerText: `BÊN TRONG ${upperName}: KHÔNG GIAN & VẬT LIỆU BÀN GIAO`,
        spokenOpening: firstVisual
          ? `Bước vô bên trong ${cleanName} là thấy ngay chi tiết đắt giá này nè: ${firstVisual.replace(/[.]+$/, '')}...`
          : `Cùng tụi mình dạo một vòng thực tế để cảm nhận độ thoáng, mảng xanh và đường nét hoàn thiện bên trong ${cleanName} nha...`,
        hookStyle: 'tiktok-yellow',
        rationaleVi: 'Dẫn dắt người xem hòa vào trải nghiệm tham quan nhà mẫu/thực địa sang trọng ngay 3 giây đầu.',
      },
      {
        id: 'value_anchor',
        badgeLabel: 'C · Giá Trị & Pháp Lý',
        titleVi: 'Đánh Giá Mức Độ Đáng Sống, Tiện Ích & Lưu Ý Pháp Lý',
        hookBannerText: `AI THỰC SỰ HỢP VỚI ${upperName}? ĐÁNH GIÁ TOÀN DIỆN`,
        spokenOpening: firstUsp
          ? `Điểm ghi điểm lớn nhất về giá trị an cư của ${cleanName} theo mình quan sát là: ${firstUsp.replace(/[.]+$/, '')}...`
          : `Nếu anh chị đang cân nhắc vừa ở vừa giữ tài sản lâu dài tại ${cleanName}, đây là những yếu tố thực tế đáng lưu tâm nhất...`,
        hookStyle: 'editorial-royal',
        rationaleVi: 'Giữ nhịp phân tích điềm đạm, sang trọng, nhấn mạnh yếu tố an cư & kiểm chứng pháp lý sạch.',
      },
    ];
  }

  if (isCivic) {
    if (isEn) {
      return [
        {
          id: 'pain_point',
          badgeLabel: 'A · Safety Alert',
          titleVi: 'Cảnh Báo An Toàn Giao Thông & Ý Thức Cộng Đồng',
          hookBannerText: `ROAD & CIVIC SAFETY WATCH: DO NOT IGNORE THIS SITUATION`,
          spokenOpening: `Take a close look at this scene on screen—everyday road and public safety depends on everyone respecting the rules...`,
          hookStyle: 'tiktok-red',
          rationaleVi: 'Mở đầu dứt khoát, thu hút sự chú ý vào rủi ro an toàn cộng đồng ngay trong 2 giây đầu.',
        },
        {
          id: 'visual_curiosity',
          badgeLabel: 'B · Scene Evidence',
          titleVi: 'Bóc Tách Chi Tiết Khách Quan Tại Hiện Trường',
          hookBannerText: `SCENE CHECK ${upperName}: WHAT CAMERAS CAPTURED`,
          spokenOpening: firstVisual
            ? `Look carefully at what happened right in the frame: ${firstVisual.slice(0, 72)}...`
            : `Look closely at the exact sequence captured in this clip of ${cleanName}...`,
          hookStyle: 'tiktok-yellow',
          rationaleVi: 'Neo lời dẫn trực tiếp vào chi tiết quan sát thực tế trên khung hình, giữ tính khách quan.',
        },
        {
          id: 'value_anchor',
          badgeLabel: 'C · Civic Action',
          titleVi: 'Đối Chiếu Quy Định & Kênh Phản Ánh Văn Minh',
          hookBannerText: `RULES & PROPER REPORTING CHANNELS EXPLAINED`,
          spokenOpening: firstUsp
            ? `The key takeaway from ${cleanName} comes down to this safety rule: ${firstUsp.slice(0, 75)}...`
            : `Here is how this incident maps to traffic & civic safety standards and the official channels to report it properly...`,
          hookStyle: 'editorial-royal',
          rationaleVi: 'Đưa giá trị giáo dục pháp luật và hướng dẫn phản ánh văn minh qua kênh chính thống.',
        },
      ];
    }

    return [
      {
        id: 'pain_point',
        badgeLabel: 'A · Cảnh Báo ATGT',
        titleVi: 'Cảnh Tỉnh Nguy Cơ Tai Nạn & Mất An Toàn Cộng Đồng',
        hookBannerText: `CẢNH BÁO AN TOÀN: COI ĐỂ TRÁNH RỦI RO ĐÁNG TIẾC!`,
        spokenOpening: `Bà con cô bác coi kỹ tình huống trên màn hình này nha, chỉ một phút thiếu ý thức thôi là gây nguy hiểm cho biết bao nhiêu người xung quanh...`,
        hookStyle: 'tiktok-red',
        rationaleVi: 'Đánh trực diện vào nỗi lo an toàn giao thông & trật tự khu dân cư, kéo giữ chân người xem ngay 3 giây đầu.',
      },
      {
        id: 'visual_curiosity',
        badgeLabel: 'B · Soi Hiện Trường',
        titleVi: 'Điểm Mặt Chi Tiết Khách Quan Trên Khung Hình',
        hookBannerText: `HIỆN TRƯỜNG ${upperName}: GHI NHẬN ĐÁNG CHÚ Ý!`,
        spokenOpening: firstVisual
          ? `Nhìn thẳng vô chi tiết camera ghi lại ngay lúc này nè: ${firstVisual.replace(/[.]+$/, '')}...`
          : `Cùng soi kỹ từng diễn biến thực tế trong đoạn clip ${cleanName} dưới đây để thấy rõ mức độ nguy hiểm nha...`,
        hookStyle: 'tiktok-yellow',
        rationaleVi: 'Dẫn dắt bằng bằng chứng quan sát trực quan, không quy chụp cảm tính.',
      },
      {
        id: 'value_anchor',
        badgeLabel: 'C · Phản Ánh Văn Minh',
        titleVi: 'Chiếu Quy Định Pháp Luật & Kênh Tiếp Nhận Chính Thống',
        hookBannerText: `ĐÚNG LUẬT HAY SAI LUẬT? CÁCH PHẢN ÁNH ĐÚNG NƠI!`,
        spokenOpening: firstUsp
          ? `Điểm đáng lưu ý nhất về mặt quy định trong vụ ${cleanName} này là: ${firstUsp.replace(/[.]+$/, '')}...`
          : `Cùng đối chiếu nhanh quy định giao thông, an ninh trật tự và cách gửi phản ánh văn minh qua kênh chính thống nha bà con...`,
        hookStyle: 'editorial-royal',
        rationaleVi: 'Khẳng định góc nhìn chuẩn mực pháp lý, nâng cao ý thức xã hội và tuân thủ tuyệt đối chính sách cộng đồng.',
      },
    ];
  }

  if (isCrypto) {
    if (isEn) {
      return [
        {
          id: 'pain_point',
          badgeLabel: 'A · Risk Guard',
          titleVi: 'Chặn FOMO & Cảnh Báo Nhịp Biến Động',
          hookBannerText: `HOLD ON BEFORE TRADING ${upperName}: CHECK THIS SIGNAL`,
          spokenOpening: `Before making any move on ${cleanName}, look carefully at what this chart data is actually showing...`,
          hookStyle: 'tiktok-red',
          rationaleVi: 'Ngắt tâm lý FOMO trong 2 giây đầu để giữ chân người xem phân tích dữ liệu.',
        },
        {
          id: 'visual_curiosity',
          badgeLabel: 'B · Chart Zoom',
          titleVi: 'Soi Cận Cảnh Mốc Giá & Chỉ Báo Trên Màn Hình',
          hookBannerText: `CHART SCAN ${upperName}: KEY DATA ON SCREEN`,
          spokenOpening: firstVisual
            ? `Look straight at this chart readout on ${cleanName}: ${firstVisual.slice(0, 72)}...`
            : `Zoom into the live levels on ${cleanName} right now so we can read the market structure clearly...`,
          hookStyle: 'cyberpunk-neon',
          rationaleVi: 'Neo lời phân tích trực tiếp vào số liệu/heatmap hiển thị trên khung hình.',
        },
        {
          id: 'value_anchor',
          badgeLabel: 'C · Scenario',
          titleVi: 'Kịch Bản Dòng Tiền & Tín Hiệu Quan Trọng',
          hookBannerText: `${upperName}: BULL VS BEAR SCENARIOS EXPLAINED`,
          spokenOpening: firstUsp
            ? `The biggest signal standing out on ${cleanName} today is this: ${firstUsp.slice(0, 75)}...`
            : `Here is the clean macro and technical breakdown for ${cleanName} without noise...`,
          hookStyle: 'tiktok-yellow',
          rationaleVi: 'Dẫn dắt khách quan hai chiều tăng/giảm giúp tăng lưu video và bình luận.',
        },
      ];
    }

    return [
      {
        id: 'pain_point',
        badgeLabel: 'A · Chặn FOMO 3s',
        titleVi: 'Cảnh Báo Tâm Lý Đám Đông & Quản Trị Vốn',
        hookBannerText: `KHOAN FOMO ${upperName} NẾU CHƯA COI KỸ DỮ LIỆU NÀY!`,
        spokenOpening: `Bình tĩnh nha cả nhà, trước khi quyết định theo dõi ${cleanName} thì coi kỹ tín hiệu dữ liệu trên màn hình cái đã...`,
        hookStyle: 'tiktok-red',
        rationaleVi: 'Đánh trúng tâm lý sợ đu đỉnh / bắt dao rơi để giữ chân người xem ngay 2s đầu.',
      },
      {
        id: 'visual_curiosity',
        badgeLabel: 'B · Soi Biểu Đồ',
        titleVi: 'Đọc Thẳng Mốc Giá & Heatmap Trên Khung Hình',
        hookBannerText: `SOI DỮ LIỆU ${upperName}: TÍN HIỆU ĐÁNG CHÚ Ý!`,
        spokenOpening: firstVisual
          ? `Cả nhà nhìn thẳng vô bảng dữ liệu này nè: ${firstVisual.replace(/[.]+$/, '')}...`
          : `Zoom sát vô biểu đồ và chỉ số của ${cleanName} trong video này để đọc vị dòng tiền cho chuẩn nha...`,
        hookStyle: 'cyberpunk-neon',
        rationaleVi: 'Khớp trực tiếp lời đọc với biểu đồ/heatmap đang chiếu trên màn hình.',
      },
      {
        id: 'value_anchor',
        badgeLabel: 'C · Kịch Bản',
        titleVi: 'Phân Tích 2 Chiều & Vùng Giá Quan Trọng',
        hookBannerText: `NHỊP THỊ TRƯỜNG ${upperName}: KỊCH BẢN NÀO ĐANG CHIẾM ƯU THẾ?`,
        spokenOpening: firstUsp
          ? `Điểm cốt lõi đáng chú ý nhất ở ${cleanName} lúc này chính là: ${firstUsp.replace(/[.]+$/, '')}...`
          : `Cùng mình bóc tách nhanh các mốc kỹ thuật và tâm lý thị trường của ${cleanName} ngay dưới đây nha...`,
        hookStyle: 'tiktok-yellow',
        rationaleVi: 'Phong cách chuyên gia khách quan, tuân thủ an toàn tài chính và hút follow kênh.',
      },
    ];
  }

  if (input.reviewMode === 'normal') {
    if (isEn) {
      return [
        {
          id: 'pain_point',
          badgeLabel: 'A · Story Curiosity',
          titleVi: 'Gieo Tò Mò Đời Thường & Đồng Cảm Tự Nhiên',
          hookBannerText: `THE REAL MOMENT IN ${upperName} NOBODY NOTICED AT FIRST`,
          spokenOpening: `Wait until you see this everyday detail in ${cleanName}—it completely changes how the story feels...`,
          hookStyle: 'tiktok-yellow',
          rationaleVi: 'Mở vòng lặp tò mò tự nhiên chuẩn Vlog storytelling, không ép bán hàng.',
        },
        {
          id: 'visual_curiosity',
          badgeLabel: 'B · Sensory Frame',
          titleVi: 'Kéo Mắt Vào Khoảnh Khắc Thực Tế Trong Khung Hình',
          hookBannerText: `CLOSER LOOK AT ${upperName}: RAW & UNFILTERED`,
          spokenOpening: firstVisual
            ? `Look right here in the frame—${firstVisual.slice(0, 72)}...`
            : `Zoom into this candid moment from ${cleanName} to see what actually unfolded...`,
          hookStyle: 'cyberpunk-neon',
          rationaleVi: 'Neo cảm xúc trực tiếp vào chi tiết hình ảnh thật mà không dùng từ ngữ giục mua.',
        },
        {
          id: 'value_anchor',
          badgeLabel: 'C · Organic Takeaway',
          titleVi: 'Đúc Kết Trải Nghiệm Chân Thật & Kết Nối Theo Dõi Kênh',
          hookBannerText: `WHAT THIS ${upperName} EXPERIENCE TAUGHT ME`,
          spokenOpening: firstUsp
            ? `Honestly, the biggest takeaway from ${cleanName} comes down to this: ${firstUsp.slice(0, 75)}...`
            : `Here is my honest, everyday reflection after experiencing ${cleanName} firsthand...`,
          hookStyle: 'editorial-royal',
          rationaleVi: 'Giữ mạch tâm sự gần gũi, dễ tạo thiện cảm để khán giả tự nhiên bình luận và follow kênh.',
        },
      ];
    }

    return [
      {
        id: 'pain_point',
        badgeLabel: 'A · Tò Mò Tự Nhiên',
        titleVi: 'Mở Câu Chuyện Đời Thường & Đồng Cảm 3 Giây Đầu',
        hookBannerText: `CÂU CHUYỆN THẬT SAU ${upperName} MÀ ÍT AI ĐỂ Ý!`,
        spokenOpening: `Khoan lướt nha cả nhà, coi hết khoảnh khắc thiệt trong ${cleanName} này rồi mình mới thấy bất ngờ nè...`,
        hookStyle: 'tiktok-yellow',
        rationaleVi: 'Mở vòng lặp tò mò đời thường, hoàn toàn không chèn giỏ hàng hay ngôn từ bán hàng.',
      },
      {
        id: 'visual_curiosity',
        badgeLabel: 'B · Soi Khoảnh Khắc',
        titleVi: 'Điểm Nhìn Chân Thật Trên Khung Hình Thực Tế',
        hookBannerText: `NHÌN KỸ ${upperName}: CHI TIẾT ĐẮT GIÁ NGAY ĐÂY!`,
        spokenOpening: firstVisual
          ? `Cả nhà nhìn kỹ chi tiết này trong khung hình nè: ${firstVisual.replace(/[.]+$/, '')}...`
          : `Cùng mình coi cận cảnh diễn biến thiệt ngoài đời của ${cleanName} để cảm nhận trọn vẹn nha...`,
        hookStyle: 'cyberpunk-neon',
        rationaleVi: 'Kích hoạt nơ-ron gương bằng hình ảnh chân thật, giữ chân tự nhiên tới cuối clip.',
      },
      {
        id: 'value_anchor',
        badgeLabel: 'C · Đúc Kết Vlog',
        titleVi: 'Chia Sẻ Góc Nhìn Cá Nhân & Mời Tương Tác Duyên Dáng',
        hookBannerText: `TRẢI NGHIỆM THẬT VỀ ${upperName}: GÓC NHÌN RIÊNG!`,
        spokenOpening: firstUsp
          ? `Điều khiến mình nhớ nhứt sau trải nghiệm ${cleanName} chính là: ${firstUsp.replace(/[.]+$/, '')}...`
          : `Đây là góc nhìn chân thật của riêng mình về ${cleanName}, cả nhà coi tới cuối để cùng chia sẻ cảm nhận nha...`,
        hookStyle: 'editorial-royal',
        rationaleVi: 'Thuần chất Vlog kể chuyện, giữ tương tác bình luận & theo dõi kênh một cách duyên dáng.',
      },
    ];
  }

  if (isEn) {
    return [
      {
        id: 'pain_point',
        badgeLabel: 'A · Pain-Point',
        titleVi: 'Đánh Vào Nỗi Đau & Tránh Lãng Phí',
        hookBannerText: `WAIT BEFORE PICKING ${upperName}: READ THIS FIRST`,
        spokenOpening: `Hold on—before you pick up ${cleanName}, here is the honest detail I wish someone showed me first...`,
        hookStyle: 'tiktok-red',
        rationaleVi: 'Pattern-interrupt trong 1.5s đầu giúp người xem dừng lướt ngay.',
      },
      {
        id: 'visual_curiosity',
        badgeLabel: 'B · Curiosity',
        titleVi: 'Tò Mò Thị Giác & Kiểm Chứng Cận Cảnh',
        hookBannerText: `CLOSE-UP TEST: HOW ${upperName} ACTUALLY HOLDS UP`,
        spokenOpening: firstVisual
          ? `Look closely at this detail on ${cleanName}—${firstVisual.slice(0, 72)}...`
          : `Let us zoom right into ${cleanName} in real life to see how the build holds up up close...`,
        hookStyle: 'cyberpunk-neon',
        rationaleVi: 'Kéo mắt vào chi tiết quan sát thực tế trên khung hình 9:16.',
      },
      {
        id: 'value_anchor',
        badgeLabel: 'C · Value Anchor',
        titleVi: 'Neo Giá Trị & Điểm Đáng Tiền Thực Tế',
        hookBannerText: `IS ${upperName} WORTH EVERY PENNY IN REAL USE?`,
        spokenOpening: firstUsp
          ? `What surprised me most about ${cleanName} is this: ${firstUsp.slice(0, 75)}...`
          : `If you want solid everyday value without overpaying, check what ${cleanName} brings to the table...`,
        hookStyle: 'tiktok-yellow',
        rationaleVi: 'Neo lý do hợp lý giúp tăng tỷ lệ giữ chân sang đoạn công năng & giỏ hàng.',
      },
    ];
  }

  return [
    {
      id: 'pain_point',
      badgeLabel: 'A · Nỗi Đau 3s',
      titleVi: 'Cảnh Báo Tránh Mua Nhầm & Nỗi Đau Thực Tế',
      hookBannerText: `KHOAN HÃY CHỐT ${upperName} NẾU CHƯA COI KỸ CHI TIẾT NÀY!`,
      spokenOpening: `Khoan nha cả nhà, trước khi định rinh ${cleanName} thì coi kỹ trải nghiệm thiệt của mình cái đã...`,
      hookStyle: 'tiktok-red',
      rationaleVi: 'Đánh thẳng tâm lý sợ mua nhầm để chặn lướt qua trong 2 giây đầu.',
    },
    {
      id: 'visual_curiosity',
      badgeLabel: 'B · Tò Mò Thị Giác',
      titleVi: 'Soi Cận Cảnh Chi Tiết Thực Tế Trong Video',
      hookBannerText: `SOI CẬN CẢNH ${upperName}: ĐIỂM ĂN TIỀN NẰM NGAY ĐÂY!`,
      spokenOpening: firstVisual
        ? `Cả nhà nhìn kỹ chỗ này trên ${cleanName} nè: ${firstVisual.replace(/[.]+$/, '')}...`
        : `Zoom sát vô chi tiết của ${cleanName} ngoài đời thiệt coi có đáng đồng tiền bát gạo không nha...`,
      hookStyle: 'cyberpunk-neon',
      rationaleVi: 'Gắn kết lời đọc ngay với chi tiết hình ảnh đang chiếu (Visual-Audio Anchor).',
    },
    {
      id: 'value_anchor',
      badgeLabel: 'C · Neo Giá Trị',
      titleVi: 'Neo Giá Trị & Lý Do Đáng Trải Nghiệm',
      hookBannerText: `SẮM ${upperName} CÓ ĐÁNG TIỀN KHÔNG? REVIEW THẲNG THẮN!`,
      spokenOpening: firstUsp
        ? `Điểm làm mình ưng bụng nhứt ở ${cleanName} chính là: ${firstUsp.replace(/[.]+$/, '')}...`
        : `Nếu bạn đang tìm món đồ xài bền và hợp túi tiền thì coi hết nhận xét thực tế về ${cleanName} nha...`,
      hookStyle: 'tiktok-yellow',
      rationaleVi: 'Dẫn dắt khách quan theo giá trị sử dụng, tạo thiện cảm tự nhiên chuẩn TikTok Shop.',
    },
  ];
}

export function injectHookIntoScript(currentScript: string, spokenHook: string): string {
  const base = (currentScript || '').trim();
  const cleanHook = (spokenHook || '').trim();
  if (!cleanHook) return base;

  // Strip any existing [SIÊU HOOK...] / [HOOK...] prefix + opening line
  let stripped = base.replace(/^\[(?:SIÊU HOOK(?: TRIỆU VIEW)?|HOOK)[^\]]*\]\s*.*?(?:\.\.\.|[.?!…])\s*/gis, '');
  if (stripped === base) {
    const firstSentenceMatch = base.match(/^([^.?!…]+(?:\.\.\.|[.?!…]+))\s*(.*)$/s);
    if (
      firstSentenceMatch &&
      /^(Khoan|Có bao giờ|Bạn có|Đừng|Ai cũng|Nếu bạn|Trời đất|Sự thật|Cảnh báo|Bình tĩnh|Sau đúng|Cả nhà nhìn|Điểm làm|Zoom sát|Hold on|Look closely|What surprised)/i.test(
        firstSentenceMatch[1].trim()
      )
    ) {
      stripped = firstSentenceMatch[2].trim();
    }
  }

  return `[SIÊU HOOK TRIỆU VIEW] ${cleanHook} ${stripped}`.trim();
}

export interface RetentionBucket {
  second: number;
  label: string;
  engagementScore: number; // 0-100 estimated viewer energy curve
  hasSpeech: boolean;
  isDeadZone: boolean;
  hasZoomBeat: boolean;
  hasCutBeat: boolean;
}

export interface RetentionDeadZone {
  startSec: number;
  endSec: number;
  durationSec: number;
  adviceVi: string;
}

export interface PunchZoomCue {
  id: string;
  startSec: number;
  endSec: number;
  targetScale: number;
  panX: number; // percentage offset -1.5..+1.5
  panY: number; // percentage offset -1.5..+1.5
  reason: string;
}

export interface RetentionAnalysisResult {
  retentionScore: number;
  buckets: RetentionBucket[];
  deadZones: RetentionDeadZone[];
  zoomCues: PunchZoomCue[];
  summaryVi: string;
}

export function analyzeRetentionTimeline(input: {
  durationSec: number;
  subtitleSegments: TimelineSubtitleSlice[];
  hookBannerDuration: number;
  showHookBanner: boolean;
  segmentDurations?: number[];
  smartDirectorEnabled?: boolean;
}): RetentionAnalysisResult {
  const duration = Math.max(4, Math.min(300, Math.round((input.durationSec || 18) * 10) / 10));
  const subs = input.subtitleSegments || [];

  // Compute cut timestamps from multi-clip uploads
  const cutTimes: number[] = [];
  if (Array.isArray(input.segmentDurations) && input.segmentDurations.length > 1) {
    let acc = 0;
    for (let i = 0; i < input.segmentDurations.length - 1; i++) {
      acc += input.segmentDurations[i];
      if (acc > 0.5 && acc < duration - 0.5) {
        cutTimes.push(Number(acc.toFixed(2)));
      }
    }
  }

  // Detect dead zones (> 2.5s continuous gap without active speech segment AND without visual clip cut)
  const sortedSubs = [...subs].sort((a, b) => a.start - b.start);
  const deadZones: RetentionDeadZone[] = [];

  if (sortedSubs.length === 0) {
    deadZones.push({
      startSec: 0,
      endSec: Number(duration.toFixed(1)),
      durationSec: Number(duration.toFixed(1)),
      adviceVi: 'Chưa có lời thoại phụ đề — nên tạo kịch bản hoặc giọng đọc AI để giữ nhịp.',
    });
  } else {
    let cursor = 0;
    for (const seg of sortedSubs) {
      const gap = seg.start - cursor;
      if (gap >= 2.5) {
        const cutInside = cutTimes.some((c) => c >= cursor && c <= seg.start);
        if (!cutInside) {
          deadZones.push({
            startSec: Number(cursor.toFixed(1)),
            endSec: Number(seg.start.toFixed(1)),
            durationSec: Number(gap.toFixed(1)),
            adviceVi: `Khoảng lặng ${gap.toFixed(1)}s không thoại/cắt cảnh (${cursor.toFixed(1)}s → ${seg.start.toFixed(1)}s). Smart Director sẽ chèn Punch-In Zoom.`,
          });
        }
      }
      cursor = Math.max(cursor, seg.end);
    }
    const tailGap = duration - cursor;
    if (tailGap >= 2.5) {
      deadZones.push({
        startSec: Number(cursor.toFixed(1)),
        endSec: Number(duration.toFixed(1)),
        durationSec: Number(tailGap.toFixed(1)),
        adviceVi: `Đoạn cuối còn trống ${tailGap.toFixed(1)}s — thích hợp chèn thẻ CTA cuối clip.`,
      });
    }
  }

  // Generate well-spaced Smart Director Punch-In Zoom cues (min gap >= 4.2s to avoid camera dizziness)
  const zoomCues: PunchZoomCue[] = [];
  const tryAddCue = (startSec: number, cueDuration: number, targetScale: number, panX: number, panY: number, reason: string) => {
    const s = Math.max(0.15, Number(startSec.toFixed(2)));
    const e = Math.min(duration - 0.15, Number((s + cueDuration).toFixed(2)));
    if (e - s < 0.8) return;
    const overlapsOrTooClose = zoomCues.some((c) => !(e + 1.6 < c.startSec || s > c.endSec + 1.6));
    if (!overlapsOrTooClose) {
      zoomCues.push({
        id: `zoom_${zoomCues.length + 1}`,
        startSec: s,
        endSec: e,
        targetScale,
        panX,
        panY,
        reason,
      });
    }
  };

  // Cue 1: Opening 3s hook punch-in
  tryAddCue(0.35, Math.min(2.2, Math.max(1.2, input.hookBannerDuration * 0.7)), 1.07, 0.0, -0.6, 'Nhấn Hook 3s đầu');

  // Cues at visual cut boundaries or dead zones
  deadZones.forEach((dz, idx) => {
    tryAddCue(dz.startSec + 0.25, Math.min(2.4, Math.max(1.3, dz.durationSec * 0.75)), 1.09, idx % 2 === 0 ? 0.8 : -0.8, 0.4, 'Cứu nhịp khoảng lặng');
  });

  // Periodic energetic punch-in zoom on USP / CTA speech milestones (approx every 6.5s)
  const stride = Math.max(5.5, duration / 4);
  for (let probe = 5.5; probe < duration - 1.5; probe += stride) {
    const matchedSub = sortedSubs.find((s) => probe >= s.start && probe <= s.end) || sortedSubs.find((s) => s.start >= probe);
    const cueStart = matchedSub ? matchedSub.start : probe;
    const isEven = zoomCues.length % 2 === 0;
    tryAddCue(cueStart, 2.1, 1.08, isEven ? -0.9 : 0.9, -0.4, 'Nhấn điểm USP / chuyển ý');
  }

  zoomCues.sort((a, b) => a.startSec - b.startSec);

  // Build second-by-second buckets for chart visualization
  const bucketCount = Math.max(4, Math.ceil(duration));
  const buckets: RetentionBucket[] = [];
  let energy = input.showHookBanner ? 94 : 80;

  for (let sec = 0; sec < bucketCount; sec++) {
    const mid = sec + 0.5;
    const hasSpeech = sortedSubs.some((s) => mid >= s.start && mid <= s.end);
    const isDeadZone = deadZones.some((d) => mid >= d.startSec && mid <= d.endSec);
    const hasZoomBeat = (input.smartDirectorEnabled ?? true) && zoomCues.some((z) => mid >= z.startSec && mid <= z.endSec);
    const hasCutBeat = cutTimes.some((c) => Math.abs(c - mid) <= 0.6);

    if (sec <= 3) {
      energy = input.showHookBanner ? 92 + (sec === 0 ? 4 : 0) : 78;
    } else {
      if (isDeadZone && !hasZoomBeat && !hasCutBeat) {
        energy -= 8;
      } else if (hasSpeech) {
        energy += hasZoomBeat || hasCutBeat ? 2.5 : -0.9;
      } else {
        energy -= 2.5;
      }
      if (hasZoomBeat || hasCutBeat) {
        energy += 4;
      }
    }
    energy = Math.max(28, Math.min(98, energy));

    buckets.push({
      second: sec,
      label: `${sec}s`,
      engagementScore: Math.round(energy),
      hasSpeech,
      isDeadZone,
      hasZoomBeat,
      hasCutBeat,
    });
  }

  const avgBucket = buckets.reduce((sum, b) => sum + b.engagementScore, 0) / Math.max(1, buckets.length);
  const deadPenalty = Math.min(24, deadZones.length * 8);
  const directorBonus = input.smartDirectorEnabled ? 6 : 0;
  const hookBonus = input.showHookBanner ? 5 : 0;
  const retentionScore = Math.max(30, Math.min(99, Math.round(avgBucket - deadPenalty + directorBonus + hookBonus)));

  const summaryVi =
    deadZones.length === 0
      ? `Nhịp giữ chân rất chặt (${zoomCues.length} nhịp Punch-Zoom tự động, không có vùng chết > 2.5s).`
      : `Phát hiện ${deadZones.length} vùng giảm nhịp > 2.5s; ${input.smartDirectorEnabled ? `Smart Director đã bù ${zoomCues.length} nhịp Punch-Zoom.` : 'Bật Smart Director để tự bù chuyển động.'}`;

  return {
    retentionScore,
    buckets,
    deadZones,
    zoomCues,
    summaryVi,
  };
}

// ============================================================================
// MỤC 3: SMART DIRECTOR (PUNCH-IN ZOOM, VOICE AUTO-DUCKING, CLIP AUTO-ORDER)
// ============================================================================

export interface DirectorTransform {
  scale: number;
  panXPercent: number;
  panYPercent: number;
  activeCue: PunchZoomCue | null;
}

function easeInOutCubic(x: number): number {
  const clamped = Math.max(0, Math.min(1, x));
  return clamped < 0.5 ? 4 * clamped * clamped * clamped : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

export function getDirectorTransformAtTime(
  t: number,
  zoomCues: PunchZoomCue[],
  enabled: boolean
): DirectorTransform {
  if (!enabled || !zoomCues || zoomCues.length === 0) {
    return { scale: 1.0, panXPercent: 0, panYPercent: 0, activeCue: null };
  }

  const cue = zoomCues.find((c) => t >= c.startSec && t <= c.endSec);
  if (!cue) {
    return { scale: 1.0, panXPercent: 0, panYPercent: 0, activeCue: null };
  }

  const cueDur = Math.max(0.6, cue.endSec - cue.startSec);
  const rampDur = Math.min(0.35, cueDur * 0.28);
  const elapsed = t - cue.startSec;
  const remaining = cue.endSec - t;

  let weight = 1;
  if (elapsed < rampDur) {
    weight = easeInOutCubic(elapsed / rampDur);
  } else if (remaining < rampDur) {
    weight = easeInOutCubic(remaining / rampDur);
  }

  const scale = 1 + (cue.targetScale - 1) * weight;
  return {
    scale: Number(scale.toFixed(4)),
    panXPercent: Number((cue.panX * weight).toFixed(3)),
    panYPercent: Number((cue.panY * weight).toFixed(3)),
    activeCue: cue,
  };
}

export function isVoiceSpeakingAtTime(
  t: number,
  subtitles: TimelineSubtitleSlice[],
  lookaheadSec = 0.12,
  tailHoldSec = 0.25
): boolean {
  if (!subtitles || subtitles.length === 0) return false;
  const probe = Math.max(0, t);
  return subtitles.some(
    (seg) => probe >= Math.max(0, seg.start - lookaheadSec) && probe <= seg.end + tailHoldSec
  );
}

export function computeAutoDuckGain(
  t: number,
  subtitles: TimelineSubtitleSlice[],
  options: {
    videoOriginalMute: boolean;
    duckOriginalAudio: boolean;
    smartAutoDucking: boolean;
  }
): { gain: number; isDuckingActive: boolean } {
  if (options.videoOriginalMute) {
    return { gain: 0, isDuckingActive: false };
  }
  if (!options.smartAutoDucking) {
    const legacy = options.duckOriginalAudio ? 0.15 : 0.8;
    return { gain: legacy, isDuckingActive: options.duckOriginalAudio };
  }
  const speaking = isVoiceSpeakingAtTime(t, subtitles);
  return speaking
    ? { gain: 0.1, isDuckingActive: true }
    : { gain: 0.65, isDuckingActive: false };
}

export interface SegmentMatchNote {
  segmentId: string;
  fileName: string;
  assignedBeatLabel: string;
  score: number;
}

const BEAT_KEYWORDS: Array<{ label: string; regex: RegExp; idealOrder: number }> = [
  { label: '01. Mở hộp / Hook mở đầu', regex: /(unbox|mo.?hop|open|hook|intro|start|01|clip1)/i, idealOrder: 0 },
  { label: '02. Cận cảnh chất liệu & thiết kế', regex: /(detail|close|macro|can.?canh|chat.?lieu|thiet.?ke|texture|02|clip2)/i, idealOrder: 1 },
  { label: '03. Trải nghiệm & test thực tế', regex: /(test|demo|try|su.?dung|trai.?nghiem|use|review|03|clip3)/i, idealOrder: 2 },
  { label: '04. Kết quả & CTA chốt đơn', regex: /(outro|end|cta|ket.?qua|result|chot|buy|04|clip4)/i, idealOrder: 3 },
];

export function matchSegmentsToScript(
  segments: UploadedVideoSegment[],
  _scriptText?: string
): { reordered: UploadedVideoSegment[]; notes: SegmentMatchNote[] } {
  if (!segments || segments.length <= 1) {
    return {
      reordered: segments || [],
      notes: (segments || []).map((s) => ({
        segmentId: s.id,
        fileName: s.name,
        assignedBeatLabel: 'Cảnh chính toàn thời lượng',
        score: 100,
      })),
    };
  }

  const scored = segments.map((seg, origIndex) => {
    let bestBeat = { label: `Nhịp ${origIndex + 1} (Theo thứ tự tự nhiên)`, idealOrder: 10 + origIndex, score: 50 };
    for (const beat of BEAT_KEYWORDS) {
      if (beat.regex.test(seg.name)) {
        bestBeat = { label: beat.label, idealOrder: beat.idealOrder, score: 95 };
        break;
      }
    }
    // Shorter snappy clips make strong openers; longer steady clips fit mid-review demos if no filename clue
    if (bestBeat.score === 50) {
      if (seg.duration <= 4.5 && origIndex === 0) {
        bestBeat = { label: '01. Hook mở cảnh nhanh', idealOrder: 0.5, score: 75 };
      } else if (seg.duration >= 7) {
        bestBeat = { label: '03. Demo chi tiết công năng', idealOrder: 2.5, score: 70 };
      }
    }
    return { seg, origIndex, ...bestBeat };
  });

  scored.sort((a, b) => {
    if (a.idealOrder !== b.idealOrder) return a.idealOrder - b.idealOrder;
    return a.origIndex - b.origIndex;
  });

  return {
    reordered: scored.map((item) => item.seg),
    notes: scored.map((item) => ({
      segmentId: item.seg.id,
      fileName: item.seg.name,
      assignedBeatLabel: item.label,
      score: item.score,
    })),
  };
}

// ============================================================================
// MỤC 4: VOICE-TRIGGERED SMART SPEC / CTA CALLOUT BADGES (PREVIEW + CANVAS)
// ============================================================================

export type SmartBadgeVariant = 'usp' | 'spec' | 'visual' | 'cta';

export interface SmartBadgeOverlay {
  id: string;
  kicker: string;
  title: string;
  startSec: number;
  endSec: number;
  variant: SmartBadgeVariant;
  enabled: boolean;
  sourceVerified: boolean;
}

const STOPWORDS_VI = new Set([
  'và', 'của', 'cho', 'với', 'những', 'được', 'trong', 'một', 'này', 'nên', 'rất',
  'quá', 'luôn', 'nha', 'bạn', 'mình', 'khi', 'thì', 'mà', 'để', 'có', 'làm', 'từ',
  'the', 'and', 'for', 'with', 'this', 'that', 'from', 'into', 'your', 'very',
]);

function tokenizeKeywords(text: string): string[] {
  return (text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS_VI.has(w));
}

function truncateBadgeLabel(raw: string, maxChars = 48): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 1).trim()}…`;
}

export function buildVoiceTriggeredBadges(input: {
  activeReview: ReviewReport | null;
  subtitleSegments: TimelineSubtitleSlice[];
  durationSec: number;
  editedScript?: string;
}): SmartBadgeOverlay[] {
  const review = input.activeReview;
  if (!review) return [];

  const duration = Math.max(6, input.durationSec || 18);
  const subs = input.subtitleSegments || [];

  interface Candidate {
    kicker: string;
    title: string;
    variant: SmartBadgeVariant;
    keywords: string[];
    preferredRatio: number;
  }

  const candidates: Candidate[] = [];
  const isRealEstate = review.reviewMode === 'realestate' || Boolean(review.realEstateAnalysis);
  const isCivic = !isRealEstate && (review.reviewMode === 'civic' || Boolean(review.civicAnalysis));
  const isCrypto = !isRealEstate && !isCivic && (review.reviewMode === 'crypto' || Boolean(review.cryptoAnalysis));
  const isForexMarket = !isRealEstate && !isCivic && review.cryptoAnalysis?.marketType === 'FOREX';

  (review.uniqueSellingPoints || []).slice(0, 2).forEach((usp, i) => {
    if (usp && usp.trim()) {
      candidates.push({
        kicker: isRealEstate
          ? 'GIÁ TRỊ KIẾN TRÚC & VỊ TRÍ'
          : isCivic
            ? 'HÀNH VI GHI NHẬN TRỰC TIẾP'
            : isForexMarket
              ? 'CẤU TRÚC & ĐỘNG LỰC FX'
              : isCrypto
                ? 'TÍN HIỆU TRỌNG TÂM'
                : 'ĐIỂM NỔI BẬT THỰC TẾ',
        title: truncateBadgeLabel(usp, 52),
        variant: 'usp',
        keywords: tokenizeKeywords(usp),
        preferredRatio: i === 0 ? 0.24 : 0.5,
      });
    }
  });

  (review.productFeatures || []).slice(0, 2).forEach((feat, i) => {
    if (feat && feat.trim()) {
      candidates.push({
        kicker: isRealEstate
          ? 'THÔNG SỐ & PHÁP LÝ THỰC TẾ'
          : isCivic
            ? 'QUY ĐỊNH & NGUY CƠ'
            : isForexMarket
              ? 'VÙNG GIÁ & CHỈ BÁO FX'
              : isCrypto
                ? 'CHỈ BÁO & MỐC GIÁ'
                : 'CHI TIẾT SẢN PHẨM',
        title: truncateBadgeLabel(feat, 52),
        variant: 'spec',
        keywords: tokenizeKeywords(feat),
        preferredRatio: i === 0 ? 0.38 : 0.65,
      });
    }
  });

  if (review.observedVisuals && review.observedVisuals.length > 0 && candidates.length < 3) {
    const vis = review.observedVisuals[0];
    if (vis && vis.trim()) {
      candidates.push({
        kicker: isRealEstate
          ? 'CHI TIẾT KHÔNG GIAN & VẬT LIỆU'
          : isCivic
            ? 'CHI TIẾT HIỆN TRƯỜNG'
            : isForexMarket
              ? 'DỮ LIỆU TRÊN CHART FX'
              : isCrypto
                ? 'DỮ LIỆU TRÊN BIỂU ĐỒ'
                : 'QUAN SÁT KHUNG HÌNH',
        title: truncateBadgeLabel(vis, 52),
        variant: 'visual',
        keywords: tokenizeKeywords(vis),
        preferredRatio: 0.35,
      });
    }
  }

  if (review.ctaText && review.ctaText.trim()) {
    candidates.push({
      kicker: isRealEstate
        ? 'TƯ VẤN & THẨM ĐỊNH THỰC ĐỊA'
        : isCivic
          ? 'Ý THỨC CỘNG ĐỒNG & PHẢN ÁNH'
          : isCrypto
            ? 'QUẢN TRỊ RỦI RO & THEO DÕI'
            : 'GỢI Ý HÀNH ĐỘNG',
      title: truncateBadgeLabel(review.ctaText, 52),
      variant: 'cta',
      keywords: isRealEstate
        ? ['xem', 'nhà', 'pháp', 'lý', 'sổ', 'vị', 'trí', 'tham', 'quan', 'dự', 'án']
        : isCivic
          ? ['giao', 'thông', 'an', 'toàn', 'vneid', 'csgt', 'phản', 'ánh', 'ý', 'thức']
          : isCrypto
            ? ['theo', 'dõi', 'follow', 'lưu', 'bình', 'luận', 'ticker', 'rủi', 'ro', 'cặp', 'vàng']
            : ['giỏ', 'hàng', 'mua', 'săn', 'chi', 'tiết', 'trải', 'nghiệm', 'follow', 'cart'],
      preferredRatio: 0.84,
    });
  }

  const badges: SmartBadgeOverlay[] = [];
  const minWindowStart = Math.min(duration * 0.2, 3.2); // Never collide with top Hook Banner at 0..3s

  for (let i = 0; i < candidates.length && badges.length < 4; i++) {
    const cand = candidates[i];
    let anchorStart = Math.max(minWindowStart, duration * cand.preferredRatio);

    if (subs.length > 0) {
      let bestSeg: TimelineSubtitleSlice | null = null;
      let bestOverlap = 0;

      for (const seg of subs) {
        if (seg.start < minWindowStart - 0.3) continue;
        if (cand.variant === 'cta' && seg.start < duration * 0.65) continue;
        const segTokens = tokenizeKeywords(seg.text);
        const overlap = cand.keywords.filter((kw) => segTokens.includes(kw)).length;
        if (overlap > bestOverlap) {
          bestOverlap = overlap;
          bestSeg = seg;
        }
      }

      if (bestSeg) {
        anchorStart = bestSeg.start;
      } else if (cand.variant === 'cta') {
        const lastSeg = subs[subs.length - 1];
        anchorStart = Math.max(minWindowStart, lastSeg.start);
      }
    }

    const badgeDur = cand.variant === 'cta' ? 3.2 : 2.6;
    let startSec = Number(Math.max(minWindowStart, Math.min(duration - 1.5, anchorStart)).toFixed(2));
    let endSec = Number(Math.min(duration - 0.15, startSec + badgeDur).toFixed(2));

    // Avoid overlapping previously placed badges
    for (const placed of badges) {
      if (!(endSec + 0.65 <= placed.startSec || startSec >= placed.endSec + 0.65)) {
        startSec = Number((placed.endSec + 0.75).toFixed(2));
        endSec = Number(Math.min(duration - 0.15, startSec + badgeDur).toFixed(2));
      }
    }

    if (endSec - startSec >= 1.1) {
      badges.push({
        id: `badge_${i + 1}_${cand.variant}`,
        kicker: cand.kicker,
        title: cand.title,
        startSec,
        endSec,
        variant: cand.variant,
        enabled: true,
        sourceVerified: true,
      });
    }
  }

  return badges.sort((a, b) => a.startSec - b.startSec);
}

export interface ActiveBadgeRenderState {
  badge: SmartBadgeOverlay;
  opacity: number;
  slideProgress: number; // 0 (entered) -> 1 (fully resting)
}

export function getActiveSmartBadgeAtTime(
  t: number,
  badges: SmartBadgeOverlay[],
  enabled: boolean
): ActiveBadgeRenderState | null {
  if (!enabled || !badges || badges.length === 0) return null;
  const active = badges.find((b) => b.enabled && t >= b.startSec && t <= b.endSec);
  if (!active) return null;

  const fadeDur = 0.24;
  const elapsed = t - active.startSec;
  const remaining = active.endSec - t;

  let opacity = 1;
  if (elapsed < fadeDur) {
    opacity = Math.max(0, Math.min(1, elapsed / fadeDur));
  } else if (remaining < fadeDur) {
    opacity = Math.max(0, Math.min(1, remaining / fadeDur));
  }

  const slideProgress = easeInOutCubic(Math.min(1, elapsed / 0.28));
  return { badge: active, opacity, slideProgress };
}

export function drawSmartBadgeOnCanvas(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  badge: SmartBadgeOverlay,
  opacity: number,
  slideProgress: number
): void {
  if (opacity <= 0.01) return;

  ctx.save();
  ctx.filter = 'none';
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity));

  // Compact translucent badge in TikTok left safe zone (fits content snugly, max 60% width)
  const maxCardWidth = Math.round(canvasWidth * 0.60);
  const minCardWidth = Math.round(canvasWidth * 0.30);
  const leftX = Math.round(canvasWidth * 0.05);
  const slideOffsetY = Math.round((1 - slideProgress) * canvasHeight * 0.014);

  const kickerFontSize = Math.max(13, Math.round(canvasWidth * 0.018));
  const titleFontSize = Math.max(17, Math.round(canvasWidth * 0.025));
  const kickerFont = `800 ${kickerFontSize}px "JetBrains Mono", "Be Vietnam Pro", monospace`;
  const titleFont = `700 ${titleFontSize}px "Be Vietnam Pro", "Plus Jakarta Sans", sans-serif`;

  const paddingX = Math.round(canvasWidth * 0.024);
  const paddingY = Math.round(canvasWidth * 0.015);
  const accentBarOffset = Math.round(canvasWidth * 0.012);
  const maxTextW = maxCardWidth - paddingX * 2 - accentBarOffset;

  ctx.font = titleFont;
  const words = badge.title.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxTextW && line) {
      lines.push(line);
      line = words[i];
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  const clampedLines = lines.slice(0, 2);

  let measuredMaxLineW = 0;
  ctx.font = kickerFont;
  measuredMaxLineW = Math.max(measuredMaxLineW, ctx.measureText(badge.kicker).width);
  ctx.font = titleFont;
  for (const l of clampedLines) {
    measuredMaxLineW = Math.max(measuredMaxLineW, ctx.measureText(l).width);
  }

  const cardWidth = Math.min(
    maxCardWidth,
    Math.max(minCardWidth, Math.ceil(measuredMaxLineW + paddingX * 2 + accentBarOffset))
  );

  const titleLineHeight = Math.round(titleFontSize * 1.26);
  const kickerHeight = Math.round(kickerFontSize * 1.35);
  const cardHeight =
    paddingY * 2 +
    kickerHeight +
    Math.round(kickerFontSize * 0.35) +
    clampedLines.length * titleLineHeight;
  const topY = Math.round(canvasHeight * 0.655) - Math.round(cardHeight / 2) + slideOffsetY;

  const accentHex =
    badge.variant === 'cta'
      ? '#fb7185'
      : badge.variant === 'usp'
        ? '#f59e0b'
        : badge.variant === 'visual'
          ? '#34d399'
          : '#38bdf8';

  ctx.fillStyle = 'rgba(10, 10, 14, 0.72)';
  ctx.strokeStyle = `${accentHex}99`;
  ctx.lineWidth = Math.max(1.5, Math.round(canvasWidth * 0.0022));

  ctx.beginPath();
  ctx.roundRect(leftX, topY, cardWidth, cardHeight, Math.round(canvasWidth * 0.018));
  ctx.fill();
  ctx.stroke();

  // Accent vertical notch inside left edge
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.roundRect(
    leftX + Math.round(paddingX * 0.4),
    topY + paddingY,
    Math.max(3, Math.round(canvasWidth * 0.0045)),
    cardHeight - paddingY * 2,
    3
  );
  ctx.fill();

  const textStartX = leftX + paddingX + accentBarOffset;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  ctx.font = kickerFont;
  ctx.fillStyle = accentHex;
  ctx.fillText(badge.kicker, textStartX, topY + paddingY);

  ctx.font = titleFont;
  ctx.fillStyle = '#f8fafc';
  let lineY = topY + paddingY + kickerHeight + Math.round(kickerFontSize * 0.3);
  for (const l of clampedLines) {
    ctx.fillText(l, textStartX, lineY);
    lineY += titleLineHeight;
  }

  ctx.restore();
}

// ============================================================================
// MỤC 5: AI AUTO-PILOT DIRECTOR (1-CLICK EDIT TỰ ĐỘNG A–Z)
// ============================================================================

export type AutoPilotStageId =
  | 'ingest_reorder'
  | 'script_compliance'
  | 'voice_sync'
  | 'director_look'
  | 'export_master';

export type AutoPilotStageStatus = 'pending' | 'running' | 'done' | 'skipped' | 'error';

export interface AutoPilotStageItem {
  id: AutoPilotStageId;
  stepNumber: string;
  title: string;
  detail: string;
  status: AutoPilotStageStatus;
}

export interface AutoPilotStylePlan {
  presetKey: 'tiktok-viral' | 'luxury-aesthetic' | 'tech-unboxing' | 'flash-sale' | 'organic-asmr';
  presetLabelVi: string;
  colorPreset: string;
  brightness: number;
  contrast: number;
  saturation: number;
  subtitleStyle: 'tiktok' | 'capcut' | 'cyberpunk' | 'minimal' | 'neon';
  hookBannerStyle: 'tiktok-yellow' | 'tiktok-red' | 'cyberpunk-neon' | 'beast-glow' | 'editorial-royal';
  audioEffect: 'none' | 'bass' | 'reverb';
  recommendedEmotionIntensity: number;
  recommendedVoiceFemale: string;
  recommendedVoiceMale: string;
  preferHookId: HookVariantOption['id'];
  rationaleVi: string;
}

export function recommendAutoPilotProductionConfig(
  review: ReviewReport | null,
  language: 'vi' | 'en',
  _durationSec: number
): AutoPilotStylePlan {
  const haystack = `${review?.category || ''} ${review?.productName || ''} ${review?.summary || ''}`.toLowerCase();

  // -2. Luxury Real Estate Architectural & Appraisal Review
  if (
    review?.reviewMode === 'realestate' ||
    Boolean(review?.realEstateAnalysis) ||
    /(bất động sản|căn hộ|penthouse|duplex|biệt thự|villa|shophouse|nhà phố|đất nền|chung cư|sổ hồng|sổ đỏ|nhà mẫu|khu đô thị)/i.test(
      haystack
    )
  ) {
    return {
      presetKey: 'luxury-aesthetic',
      presetLabelVi: 'Real Estate Editorial Luxury',
      colorPreset: 'cinematic',
      brightness: 105,
      contrast: 108,
      saturation: 103,
      subtitleStyle: 'capcut',
      hookBannerStyle: 'editorial-royal',
      audioEffect: 'none',
      recommendedEmotionIntensity: 68,
      recommendedVoiceFemale: 'Aoede',
      recommendedVoiceMale: 'Fenrir',
      preferHookId: review?.observedVisuals?.length ? 'visual_curiosity' : 'value_anchor',
      rationaleVi: 'Tông màu điện ảnh sang trọng làm nổi bật kiến trúc & ánh sáng không gian, giọng đọc trầm ấm chuẩn thẩm định bất động sản cao cấp.',
    };
  }

  // -1. Civic Traffic Violation & Public Order Journalism
  if (
    review?.reviewMode === 'civic' ||
    Boolean(review?.civicAnalysis) ||
    /(vi phạm giao thông|an ninh trật tự|vượt đèn đỏ|đi ngược chiều|lấn chiếm vỉa hè|phản ánh hiện trường|bãi xe trái phép|gây rối trật tự|cảnh báo atgt)/i.test(
      haystack
    )
  ) {
    return {
      presetKey: 'tech-unboxing',
      presetLabelVi: 'Civic Press Crisp',
      colorPreset: 'cool',
      brightness: 102,
      contrast: 110,
      saturation: 102,
      subtitleStyle: 'capcut',
      hookBannerStyle: 'tiktok-red',
      audioEffect: 'none',
      recommendedEmotionIntensity: 68,
      recommendedVoiceFemale: language === 'en' ? 'Kore' : 'Zephyr',
      recommendedVoiceMale: 'Fenrir',
      preferHookId: review?.observedVisuals?.length ? 'visual_curiosity' : 'pain_point',
      rationaleVi: 'Phong cách phóng sự hiện trường rõ nét, giọng đọc điềm tĩnh khách quan chuẩn báo chí & tuân thủ pháp lý.',
    };
  }

  // 0. Crypto & Forex / Commodities / On-chain / Market Chart Intelligence
  const isForexDetected =
    review?.cryptoAnalysis?.marketType === 'FOREX' ||
    /(forex|ngoại\s*hối|xauusd|xau\/usd|eurusd|eur\/usd|gbpusd|gbp\/usd|usdjpy|usd\/jpy|dxy|us30|nas100|mt4|mt5|ctrader)/i.test(
      haystack
    );

  if (
    review?.reviewMode === 'crypto' ||
    Boolean(review?.cryptoAnalysis) ||
    isForexDetected ||
    /(crypto|bitcoin|btc|eth|ethereum|coin|altcoin|heatmap|fear\s*&\s*greed|on-chain|blockchain|web3|defi|thị trường tài chính)/i.test(
      haystack
    )
  ) {
    return {
      presetKey: 'tech-unboxing',
      presetLabelVi: isForexDetected ? 'Forex Terminal Crisp' : 'Crypto Terminal Crisp',
      colorPreset: 'cool',
      brightness: 103,
      contrast: 112,
      saturation: 105,
      subtitleStyle: 'cyberpunk',
      hookBannerStyle: 'cyberpunk-neon',
      audioEffect: 'none',
      recommendedEmotionIntensity: 70,
      recommendedVoiceFemale: language === 'en' ? 'Aoede' : 'Zephyr',
      recommendedVoiceMale: 'Charon',
      preferHookId: review?.observedVisuals?.length ? 'visual_curiosity' : 'value_anchor',
      rationaleVi: isForexDetected
        ? 'Chế độ đọc biểu đồ Forex/Vàng sắc nét, giọng chuyên gia đọc cặp tiền & vùng giá mạch lạc, tuân thủ an toàn tài chính.'
        : 'Chế độ đọc biểu đồ & Heatmap sắc nét, giọng chuyên gia phân tích mạch lạc và an toàn chính sách.',
    };
  }

  // 1. Tech / Gadgets / Electronics
  if (/(công nghệ|điện tử|tai nghe|loa|sạc|cáp|điện thoại|laptop|máy ảnh|camera|keyboard|chuột|đồng hồ|smart|tech|gadget)/i.test(haystack)) {
    return {
      presetKey: 'tech-unboxing',
      presetLabelVi: 'Tech Unboxing Crisp',
      colorPreset: 'cool',
      brightness: 103,
      contrast: 112,
      saturation: 106,
      subtitleStyle: 'cyberpunk',
      hookBannerStyle: 'cyberpunk-neon',
      audioEffect: 'none',
      recommendedEmotionIntensity: 70,
      recommendedVoiceFemale: language === 'en' ? 'Kore' : 'Zephyr',
      recommendedVoiceMale: 'Fenrir',
      preferHookId: 'value_anchor',
      rationaleVi: 'Tối ưu phong cách Tech sắc nét, phụ đề tương phản cao & giọng rõ mạch lạc.',
    };
  }

  // 2. Luxury / Beauty / Fashion / Jewelry
  if (/(mỹ phẩm|skincare|son|kem|nước hoa|serum|dưỡng|thời trang|váy|túi|trang sức|làm đẹp|spa|luxury|beauty)/i.test(haystack)) {
    return {
      presetKey: 'luxury-aesthetic',
      presetLabelVi: 'Luxury Aesthetic',
      colorPreset: 'cinematic',
      brightness: 106,
      contrast: 108,
      saturation: 104,
      subtitleStyle: 'capcut',
      hookBannerStyle: 'editorial-royal',
      audioEffect: 'reverb',
      recommendedEmotionIntensity: 68,
      recommendedVoiceFemale: 'Kore',
      recommendedVoiceMale: 'Puck',
      preferHookId: review?.observedVisuals?.length ? 'visual_curiosity' : 'pain_point',
      rationaleVi: 'Áp tông màu điện ảnh dịu mắt, phụ đề thanh lịch & giọng truyền cảm sang trọng.',
    };
  }

  // 3. Food / Culinary / F&B / Organic Dining
  if (/(ẩm thực|đồ ăn|món|cháo|phở|bún|cơm|gà|bánh|trà|cà phê|nước|bếp|nấu|ngon|quán|food|drink)/i.test(haystack)) {
    return {
      presetKey: 'tiktok-viral',
      presetLabelVi: 'Food & Vlog Sống Động',
      colorPreset: 'warm',
      brightness: 105,
      contrast: 108,
      saturation: 114,
      subtitleStyle: 'tiktok',
      hookBannerStyle: 'tiktok-yellow',
      audioEffect: 'bass',
      recommendedEmotionIntensity: 78,
      recommendedVoiceFemale: 'Aoede',
      recommendedVoiceMale: 'Charon',
      preferHookId: review?.observedVisuals?.length ? 'visual_curiosity' : 'value_anchor',
      rationaleVi: 'Tăng ấm độ màu món ăn bắt mắt, giữ khung hình sạch & giọng Sài Gòn gần gũi.',
    };
  }

  // 4. General Commerce / Household / High-Retention Default
  return {
    presetKey: 'tiktok-viral',
    presetLabelVi: 'TikTok Viral Pro',
    colorPreset: 'vibrant',
    brightness: 105,
    contrast: 108,
    saturation: 110,
    subtitleStyle: 'tiktok',
    hookBannerStyle: 'tiktok-yellow',
    audioEffect: 'bass',
    recommendedEmotionIntensity: 75,
    recommendedVoiceFemale: 'Kore',
    recommendedVoiceMale: 'Charon',
    preferHookId: 'pain_point',
    rationaleVi: 'Chuẩn TikTok Review chuyển đổi cao: màu rực nét, phụ đề nổi bật & Hook đánh trúng tâm lý.',
  };
}

export type SmartOriginalAudioMode = 'smart_auto_mute' | 'always_mute' | 'ambient_duck';

export interface SmartOriginalAudioDecision {
  muteOriginal: boolean;
  smartAutoDucking: boolean;
  duckOriginalAudio: boolean;
  reasonVi: string;
}

export function resolveSmartOriginalAudioPolicy(params: {
  policyMode?: SmartOriginalAudioMode;
  hasVoiceover: boolean;
  isAutoPilot?: boolean;
  reviewMode?: ReviewAnalysisMode;
  categoryOrSummary?: string;
  manualMuteOverride?: boolean | null;
}): SmartOriginalAudioDecision {
  const {
    policyMode = 'smart_auto_mute',
    hasVoiceover,
    isAutoPilot = false,
    reviewMode = 'product',
    manualMuteOverride = null,
  } = params;

  if (!isAutoPilot && manualMuteOverride !== null) {
    return {
      muteOriginal: manualMuteOverride,
      smartAutoDucking: !manualMuteOverride,
      duckOriginalAudio: !manualMuteOverride,
      reasonVi: manualMuteOverride
        ? 'Đang tắt hoàn toàn âm thanh gốc của video theo lựa chọn của bạn.'
        : 'Đang giữ âm nền gốc kết hợp tự động giảm nhỏ (Ducking) khi có giọng AI.',
    };
  }

  if (policyMode === 'always_mute') {
    return {
      muteOriginal: true,
      smartAutoDucking: false,
      duckOriginalAudio: false,
      reasonVi: 'Đã tắt 100% âm thanh gốc để giọng lồng tiếng phát sóng sạch tuyệt đối.',
    };
  }

  if (policyMode === 'ambient_duck') {
    return {
      muteOriginal: false,
      smartAutoDucking: true,
      duckOriginalAudio: true,
      reasonVi: 'Giữ âm nền môi trường ở mức 10% khi đọc thoại và 65% tại khoảng nghỉ B-roll.',
    };
  }

  // 'smart_auto_mute': Mute cleanly whenever AI voiceover or Auto-Pilot replaces soundtrack
  if (hasVoiceover || isAutoPilot) {
    const modeReasons: Record<ReviewAnalysisMode, string> = {
      crypto: 'Tự động tắt tạp âm/tiếng màn hình gốc để phân tích Crypto/Forex rõ nét từng con số.',
      civic: 'Tự động tắt tạp âm đường phố hiện trường giữ giọng tường thuật khách quan, sắc nét.',
      realestate: 'Tự động tắt tiếng gió/công trình gốc giữ âm sắc thẩm định bất động sản sang trọng.',
      normal: 'Tự động tắt tiếng nói & nhạc nền gốc tránh chồng giọng khi kể chuyện.',
      product: 'Tự động tắt âm thanh gốc thông minh tránh tạp âm & nhạc nền ngoài chồng lên giọng AI.',
    };
    return {
      muteOriginal: true,
      smartAutoDucking: false,
      duckOriginalAudio: false,
      reasonVi: modeReasons[reviewMode] || modeReasons.product,
    };
  }

  return {
    muteOriginal: false,
    smartAutoDucking: true,
    duckOriginalAudio: true,
    reasonVi: 'Chưa tạo giọng AI: giữ âm thanh clip gốc để bạn xem thử trước khi xử lý.',
  };
}

