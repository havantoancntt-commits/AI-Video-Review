import fs from 'fs';
import path from 'path';
import net from 'net';
import { ThinkingLevel } from '@google/genai';

export type NormalizedReviewMode = 'product' | 'normal' | 'crypto' | 'civic' | 'realestate';

export function normalizeReviewAnalysisMode(rawMode: unknown): NormalizedReviewMode {
  if (rawMode === 'realestate') return 'realestate';
  if (rawMode === 'civic') return 'civic';
  if (rawMode === 'crypto') return 'crypto';
  if (rawMode === 'normal') return 'normal';
  return 'product';
}

/**
 * Strips any optional `data:<mime>;base64,` URI prefix and whitespace before forwarding to Gemini inlineData.
 */
export function stripBase64DataUriPrefix(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  const commaIdx = trimmed.indexOf(',');
  if (commaIdx >= 0 && trimmed.slice(0, commaIdx).toLowerCase().includes('base64')) {
    return trimmed.slice(commaIdx + 1).trim();
  }
  return commaIdx >= 0 && trimmed.startsWith('data:') ? trimmed.slice(commaIdx + 1).trim() : trimmed;
}

/**
 * Magic-byte file signature validator for Base64 uploads.
 * Returns the actually detected MIME type so handlers never trust caller-supplied MIME strings.
 */
export function validateBase64FileSignature(
  base64Data: string,
  expectedTypes: string[]
): { valid: boolean; detected?: string } {
  if (!base64Data || typeof base64Data !== 'string') return { valid: false };
  const cleanBase64 = stripBase64DataUriPrefix(base64Data);
  if (cleanBase64.length < 16) return { valid: false };

  try {
    const headerSlice = cleanBase64.slice(0, 64);
    const buf = Buffer.from(headerSlice, 'base64');
    if (buf.length < 8) return { valid: false };

    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng =
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a;
    const isGif =
      buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38;
    const isWebp =
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP';
    const fourcc = buf.length >= 8 ? buf.subarray(4, 8).toString('ascii') : '';
    const isMp4OrMov =
      buf.length >= 8 &&
      ['ftyp', 'moov', 'wide', 'free', 'mdat', 'pnot', 'skip'].includes(fourcc);
    const isWebm =
      buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;

    let detected: string | undefined;
    if (isJpeg) detected = 'image/jpeg';
    else if (isPng) detected = 'image/png';
    else if (isGif) detected = 'image/gif';
    else if (isWebp) detected = 'image/webp';
    else if (isMp4OrMov) detected = fourcc === 'ftyp' ? 'video/mp4' : 'video/quicktime';
    else if (isWebm) detected = 'video/webm';

    if (!detected) return { valid: false };
    const valid = expectedTypes.some((t) => {
      if (detected === t || detected.startsWith(t)) return true;
      if (detected === 'video/quicktime' && t === 'video/mp4') return true;
      return false;
    });
    return { valid, detected };
  } catch {
    return { valid: false };
  }
}

export function pickOrderedFailoverModels(
  chain: readonly string[],
  preferredModel: string,
  isCoolingDown: (model: string) => boolean
): string[] {
  const uniqueChain = Array.from(new Set([preferredModel, ...chain].filter(Boolean)));
  const healthy = uniqueChain.filter((m) => !isCoolingDown(m));
  const cooling = uniqueChain.filter((m) => isCoolingDown(m));
  return [...healthy, ...cooling];
}

export function buildSafeModelConfig<T extends Record<string, any>>(
  modelName: string,
  baseConfig: T
): T & { thinkingConfig?: { thinkingBudget?: number; thinkingLevel?: ThinkingLevel } } {
  const isGemini4ReasoningModel =
    modelName === 'gemini-4-hydrogen' ||
    modelName === 'gemini-4-neon' ||
    modelName === 'gemini-4-argon' ||
    modelName === 'gemini-4-carbon' ||
    (modelName.startsWith('gemini-4-') && !modelName.startsWith('gemini-4-live'));

  if (isGemini4ReasoningModel) {
    const cleanConfig: Record<string, any> = { ...baseConfig };
    // Gemini 4 generateContent models must not receive legacy sampling params or thinkingBudget
    delete cleanConfig.temperature;
    delete cleanConfig.topP;
    delete cleanConfig.topK;
    delete cleanConfig.candidateCount;

    if (cleanConfig.thinkingConfig && 'thinkingBudget' in cleanConfig.thinkingConfig) {
      const { thinkingBudget: _omit, ...restThinking } = cleanConfig.thinkingConfig;
      cleanConfig.thinkingConfig = restThinking;
    }

    if (!cleanConfig.thinkingConfig || Object.keys(cleanConfig.thinkingConfig).length === 0) {
      cleanConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    }
    return cleanConfig as T & { thinkingConfig?: { thinkingLevel?: ThinkingLevel } };
  }

  if (modelName.startsWith('gemini-2.5-') && !('thinkingConfig' in baseConfig)) {
    return {
      ...baseConfig,
      thinkingConfig: { thinkingBudget: 0 },
    };
  }
  return baseConfig;
}

export function classifyAiErrorResponse(
  error: unknown,
  fallbackMessage: string,
  defaultCode = 'AI_REQUEST_FAILED'
): {
  status: number;
  body: {
    success: false;
    error: string;
    code: string;
    retryable: boolean;
  };
} {
  const errObj = error as { status?: number; message?: string } | null;
  const errMsg = String(errObj?.message || '');
  const errLower = errMsg.toLowerCase();

  const isQuota =
    errObj?.status === 429 ||
    errMsg.includes('429') ||
    errMsg.includes('RESOURCE_EXHAUSTED') ||
    errLower.includes('quota');

  const isTimeout =
    errObj?.status === 504 ||
    errMsg.includes('REQUEST_TIMEOUT') ||
    errMsg.includes('DEADLINE_EXCEEDED') ||
    errMsg.includes('ETIMEDOUT') ||
    errLower.includes('timeout');

  const isUnavailable =
    errObj?.status === 503 ||
    errMsg.includes('503') ||
    errMsg.includes('UNAVAILABLE') ||
    errMsg.includes('high demand');

  const status = isQuota ? 429 : isTimeout ? 504 : isUnavailable ? 503 : 502;
  const code = isQuota
    ? 'QUOTA_EXHAUSTED'
    : isTimeout
      ? 'AI_TIMEOUT'
      : isUnavailable
        ? 'SERVICE_UNAVAILABLE'
        : defaultCode;

  const message = isQuota
    ? 'Hạn ngạch dịch vụ AI tạm thời chạm ngưỡng. Vui lòng thử lại sau ít phút.'
    : isTimeout
      ? 'Hệ thống AI phản hồi chậm quá thời gian chờ. Vui lòng thử lại.'
      : isUnavailable
        ? 'Máy chủ AI đang quá tải tạm thời. Vui lòng thử lại sau ít giây.'
        : `${fallbackMessage}: ${errMsg || 'Lỗi dịch vụ AI'}`;

  return {
    status,
    body: {
      success: false,
      error: message,
      code,
      retryable: true,
    },
  };
}

/**
 * Bounded LRU Map to cap in-memory TTS audio buffers safely.
 */
export class BoundedLruMap<K, V> extends Map<K, V> {
  private readonly maxEntries: number;

  constructor(maxEntries = 60) {
    super();
    this.maxEntries = Math.max(1, maxEntries);
  }

  get(key: K): V | undefined {
    const val = super.get(key);
    if (val !== undefined) {
      super.delete(key);
      super.set(key, val);
    }
    return val;
  }

  set(key: K, value: V): this {
    if (super.has(key)) {
      super.delete(key);
    }
    super.set(key, value);
    while (this.size > this.maxEntries) {
      const oldestKey = this.keys().next().value;
      if (oldestKey === undefined) break;
      super.delete(oldestKey);
    }
    return this;
  }
}

/**
 * Prunes expired rate-limit entries and caps maximum stored keys.
 */
export function pruneRateLimitMap(
  map: Map<string, { timestamps: number[] }>,
  now: number,
  windowMs: number,
  maxKeys = 5000
): void {
  for (const [key, record] of map.entries()) {
    const active = record.timestamps.filter((ts) => now - ts < windowMs);
    if (active.length === 0) {
      map.delete(key);
    } else if (active.length !== record.timestamps.length) {
      record.timestamps = active;
    }
  }
  while (map.size > maxKeys) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
}

export interface ModePromptGuidance {
  mode: NormalizedReviewMode;
  personaRoleVi: string;
  personaRoleEn: string;
  policyRulesVi: string;
  policyRulesEn: string;
  closingDirectiveVi: string;
  closingDirectiveEn: string;
  hookExamplesVi: string[];
  hookExamplesEn: string[];
}

export function getModePromptGuidance(mode: NormalizedReviewMode): ModePromptGuidance {
  switch (mode) {
    case 'realestate':
      return {
        mode,
        personaRoleVi: 'Chuyên gia Thẩm Định Bất Động Sản Hạng Sang & Kiến Trúc Nội Thất',
        personaRoleEn: 'Senior Luxury Real Estate & Architectural Appraisal Director',
        policyRulesVi:
          'Tuyệt đối KHÔNG dùng ngôn từ cam kết sinh lời ảo hay ép cọc ("cam kết tăng giá x2", "lời chắc chắn 100%", "sổ trao tay 100%", "căn cuối cùng duy nhất"). Không bịa diện tích m², giá bán hay thương hiệu nội thất chưa thấy rõ.',
        policyRulesEn:
          'Strictly avoid guaranteed ROI hype ("guaranteed 2x profit", "100% risk-free", "last unit left"). Never fabricate square footage, prices, or unseen interior brands.',
        closingDirectiveVi:
          'Hook 3s không gian/kiến trúc -> Cảm nhận bố cục & ánh sáng -> Tiện ích & Due Diligence -> Lời khuyên đặt lịch xem nhà thực tế & đối chiếu pháp lý (tuyệt đối không chèn lời kêu gọi TMĐT).',
        closingDirectiveEn:
          '3s architectural hook -> Spatial flow & lighting -> Livability & due diligence -> Objective advice to inspect the property & legal docs in person.',
        hookExamplesVi: [
          'BÊN TRONG KHÔNG GIAN THỰC TẾ: ÁNH SÁNG VÀ BỐ CỤC CÓ ĐÁNG GIÁ?',
          'SOI KỸ CHẤT LIỆU BÀN GIAO & TẦM NHÌN TRƯỚC KHI ĐI XEM NHÀ!',
          'ĐÁNH GIÁ KHÁCH QUAN CÔNG NĂNG & ĐIỂM CẦN KIỂM TRA PHÁP LÝ',
        ],
        hookExamplesEn: [
          'INSIDE THE REAL SPACE: DOES THIS LAYOUT DELIVER REAL VALUE?',
          'CLOSER LOOK AT FINISHES, NATURAL LIGHT & FLOOR PLAN FLOW',
          'KEY DUE DILIGENCE CHECKS BEFORE BOOKING A PRIVATE VIEWING',
        ],
      };

    case 'civic':
      return {
        mode,
        personaRoleVi: 'Biên Tập Viên Thời Sự Dân Sinh, An Toàn Giao Thông & Trật Tự Đô Thị',
        personaRoleEn: 'Public Safety, Traffic & Civic Reporting Editor',
        policyRulesVi:
          'Giữ văn phong khách quan, chuẩn mực báo chí & ý thức pháp luật. Tuyệt đối KHÔNG công kích cá nhân, KHÔNG xúi giục, KHÔNG kêu gọi thương mại bán hàng hay quy chụp ngoài bằng chứng video.',
        policyRulesEn:
          'Maintain objective, respectful journalism focused on traffic and civic safety. Never make personal attacks, sensationalize unverified guilt, or add sales pitches.',
        closingDirectiveVi:
          'Tóm tắt tình huống hiện trường -> Diễn biến khách quan -> Rủi ro an toàn & quy định tham khảo -> Nhắc nhở nâng cao ý thức & gửi phản ánh qua VNeID/CSGT.',
        closingDirectiveEn:
          '3s incident context -> Objective observation -> Safety risks & rule context -> Civic reminder to prioritize public safety.',
        hookExamplesVi: [
          'CẢNH BÁO HIỆN TRƯỜNG: TÌNH HUỐNG MẤT AN TOÀN CẦN CHÚ Ý NGAY',
          'GHI NHẬN TRỰC TIẾP: HÀNH VI TIỀM ẨN RỦI RO CHO NGƯỜI XUNG QUANH',
          'BÀI HỌC Ý THỨC GIAO THÔNG & TRẬT TỰ CỘNG ĐỒNG ĐÁNG SUY NGẪM',
        ],
        hookExamplesEn: [
          'SAFETY ALERT: DANGEROUS ROAD BEHAVIOR CAUGHT ON CAMERA',
          'PUBLIC ORDER WATCH: WHAT EVERYONE NEEDS TO NOTICE HERE',
          'TRAFFIC SAFETY REMINDER: PREVENTABLE RISK IN REAL FOOTAGE',
        ],
      };

    case 'crypto':
      return {
        mode,
        personaRoleVi: 'Chuyên Gia Phân Tích Kỹ Thuật Thị Trường Crypto & Forex (Market Analyst)',
        personaRoleEn: 'Crypto & Forex Technical Market Analyst',
        policyRulesVi:
          'TUYỆT ĐỐI KHÔNG cam kết lợi nhuận, "x100 chắc chắn", "kèo bao win", "không rủi ro", hay lôi kéo "inbox nhóm VIP". Luôn giữ góc nhìn đa kịch bản và quản trị rủi ro (NFA).',
        policyRulesEn:
          'STRICTLY FORBIDDEN to promise guaranteed returns, "100x sure win", or DM/VIP group solicitation. Keep analysis balanced with risk management & Not Financial Advice framing.',
        closingDirectiveVi:
          'Hook biến động chính -> Vùng thanh khoản / cấu trúc giá quan sát được -> Kịch bản tăng/giảm & quản trị vốn -> Nhắc người xem tự nghiên cứu (NFA) và quản trị rủi ro.',
        closingDirectiveEn:
          '3s market hook -> Observed chart levels & momentum -> Bull/bear scenarios -> Risk management & DYOR disclaimer.',
        hookExamplesVi: [
          'TÍN HIỆU CẤU TRÚC GIÁ ĐÁNG CHÚ Ý TRÊN BIỂU ĐỒ HIỆN TẠI',
          'ĐỌC VỊ VÙNG THANH KHOẢN & PHẢN ỨNG GIÁ TRƯỚC KHI VÀO LỆNH',
          'KỊCH BẢN PHÂN TÍCH RỦI RO: ĐỪNG BỎ QUA MỐC KỸ THUẬT NÀY',
        ],
        hookExamplesEn: [
          'KEY LIQUIDITY ZONE & PRICE STRUCTURE SIGNAL TO WATCH NOW',
          'CHART BREAKDOWN: SCENARIOS & RISK LEVELS BEHIND THIS MOVE',
          'DO NOT OVERLOOK THIS TECHNICAL LEVEL BEFORE MANAGING RISK',
        ],
      };

    case 'normal':
      return {
        mode,
        personaRoleVi: 'Đạo Diễn Kể Chuyện Đời Sống & Biên Tập Vlog Sáng Tạo Tự Nhiên',
        personaRoleEn: 'Organic Storytelling & Lifestyle Video Director',
        policyRulesVi:
          'Giữ 100% chất đời thường, kể chuyện tự nhiên, chân thật. Tuyệt đối KHÔNG chèn lời kêu gọi chốt đơn hay quảng cáo thương mại.',
        policyRulesEn:
          'Keep it 100% authentic storytelling. Strictly NO commercial sales pitches, shopping carts, or affiliate calls-to-action.',
        closingDirectiveVi:
          'Hook mở đầu gợi tò mò -> Nhịp kể diễn biến chính -> Khoảnh khắc cảm xúc đắt giá -> Lời kết tương tác tự nhiên (bình luận chia sẻ trải nghiệm).',
        closingDirectiveEn:
          'Curiosity hook -> Story progression -> Emotional takeaway -> Organic community question (no sales CTA).',
        hookExamplesVi: [
          'KHOẢNH KHẮC ĐỜI THƯỜNG NÀY KHIẾN AI XEM CŨNG PHẢI DỪNG LẠI',
          'CÂU CHUYỆN THẬT ĐẰNG SAU KHUNG HÌNH MÀ ÍT AI ĐỂ Ý',
          'TRẢI NGHIỆM CHÂN THẬT TỪNG GIÂY TRONG HÀNH TRÌNH HÔM NAY',
        ],
        hookExamplesEn: [
          'THIS EVERYDAY MOMENT MAKES EVERYONE PAUSE AND WATCH',
          'THE REAL STORY BEHIND THIS FOOTAGE MOST PEOPLE MISS',
          'AN HONEST FRAME-BY-FRAME LOOK AT WHAT ACTUALLY HAPPENED',
        ],
      };

    case 'product':
    default:
      return {
        mode: 'product',
        personaRoleVi: 'Chuyên gia Sáng tạo Nội dung Thương mại Điện tử & TikTok Shop',
        personaRoleEn: 'Senior E-Commerce & TikTok Shop Creative Director',
        policyRulesVi:
          'Tuyệt đối tránh các từ bị cấm/phóng đại: "cam kết 100%", "trị dứt điểm", "vĩnh viễn", "chữa khỏi hoàn toàn", "số 1 thế giới", "rẻ nhất", "chính hãng 100%", "quốc dân", "inbox zalo".',
        policyRulesEn:
          'Strictly avoid prohibited claims: "100% cure", "guaranteed permanent", "#1 in the world", "cheapest on market", or off-platform DMs.',
        closingDirectiveVi:
          'Hook 3s đầu -> Trải nghiệm giác quan -> Công năng thực chiến -> CTA an toàn mời tham khảo chi tiết ở giỏ hàng.',
        closingDirectiveEn:
          '3s attention hook -> Sensory experience -> Practical benefits -> Platform-safe CTA.',
        hookExamplesVi: [
          'ĐỪNG VỘI MUA SẢN PHẨM NÀY NẾU CHƯA XEM ĐÁNH GIÁ THỰC TẾ!',
          'TRẢI NGHIỆM THẬT SAU KHI DÙNG: ĐIỂM KHEN VÀ ĐIỂM CẦN LƯU Ý',
          'KIỂM CHỨNG CHẤT LƯỢNG THỰC TẾ TRÊN TỪNG CHI TIẾT CẬN CẢNH',
        ],
        hookExamplesEn: [
          'WATCH THIS REAL-WORLD TEST BEFORE DECIDING',
          'HONEST HANDS-ON PROS AND CONS AFTER DAILY USE',
          'CLOSE-UP CHECK: DOES IT ACTUALLY DELIVER?',
        ],
      };
  }
}

const UUID_V4_OR_V5_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_V4_OR_V5_REGEX.test(value.trim());
}

/**
 * Extracts a balanced top-level JSON object or array substring from noisy model output.
 */
function extractBalancedJsonBlock(text: string): string | null {
  const startIdx = text.search(/[\{\[]/);
  if (startIdx < 0) return null;

  const openChar = text[startIdx];
  const closeChar = openChar === '{' ? '}' : ']';
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = startIdx; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === openChar) {
      depth += 1;
    } else if (ch === closeChar) {
      depth -= 1;
      if (depth === 0) {
        return text.slice(startIdx, i + 1);
      }
    }
  }
  return null;
}

/**
 * Parses Gemini JSON output safely even when wrapped in Markdown fences or surrounded by text.
 */
export function safeParseGeminiJson<T = Record<string, any>>(
  rawText: string | undefined | null,
  fallback?: T
): T {
  const normalized = typeof rawText === 'string' ? rawText.trim() : '';
  if (!normalized) {
    if (fallback !== undefined) return fallback;
    throw new Error('Mô hình AI trả về dữ liệu JSON rỗng.');
  }

  // Fast path: direct valid JSON
  try {
    return JSON.parse(normalized) as T;
  } catch {
    // Strip markdown code blocks (```json ... ``` or ``` ... ```)
    const stripped = normalized
      .replace(/^```(?:json|JSON)?\s*\r?\n?/i, '')
      .replace(/\r?\n?```\s*$/i, '')
      .trim();

    if (stripped) {
      try {
        return JSON.parse(stripped) as T;
      } catch {}

      const balanced = extractBalancedJsonBlock(stripped);
      if (balanced) {
        try {
          return JSON.parse(balanced) as T;
        } catch {}
      }
    }

    if (fallback !== undefined) return fallback;
    throw new Error('Dữ liệu JSON từ mô hình AI không đúng cấu trúc chuẩn.');
  }
}

export interface SanitizableSubtitleSegment {
  start?: number;
  end?: number;
  text?: string;
  translation?: string;
  sentenceIndex?: number;
  [key: string]: any;
}

/**
 * Normalizes AI-returned subtitle segments so timestamps remain finite, non-overlapping,
 * and strictly monotonic (`start >= prevEnd`, `end >= start + 0.15`), while preserving
 * `sentenceIndex` and `translation` metadata when matching input segments.
 */
export function sanitizeMonotonicSubtitles<T extends SanitizableSubtitleSegment>(
  rawSubtitles: T[],
  fallbackOriginals?: SanitizableSubtitleSegment[],
  maxDurationSec?: number
): Array<T & { start: number; end: number; text: string; translation?: string; sentenceIndex?: number }> {
  if (!Array.isArray(rawSubtitles) || rawSubtitles.length === 0) return [];

  const maxDur =
    typeof maxDurationSec === 'number' && Number.isFinite(maxDurationSec) && maxDurationSec > 0
      ? maxDurationSec
      : undefined;

  let prevEnd = 0;

  return rawSubtitles.map((sub, idx) => {
    const orig = Array.isArray(fallbackOriginals) ? fallbackOriginals[idx] : undefined;

    const rawStart =
      typeof sub?.start === 'number' && Number.isFinite(sub.start)
        ? sub.start
        : typeof orig?.start === 'number' && Number.isFinite(orig.start)
          ? orig.start
          : prevEnd;

    let safeStart = Math.max(prevEnd, Math.max(0, rawStart));
    if (maxDur !== undefined) {
      safeStart = Math.min(safeStart, Math.max(0, maxDur - 0.15));
    }

    const rawEnd =
      typeof sub?.end === 'number' && Number.isFinite(sub.end)
        ? sub.end
        : typeof orig?.end === 'number' && Number.isFinite(orig.end)
          ? orig.end
          : safeStart + 1.5;

    let safeEnd = Math.max(safeStart + 0.15, rawEnd);
    if (maxDur !== undefined) {
      safeEnd = Math.min(Math.max(safeStart + 0.15, safeEnd), Math.max(safeStart + 0.15, maxDur));
    }

    const roundedStart = Number(safeStart.toFixed(3));
    const roundedEnd = Number(Math.max(roundedStart + 0.15, safeEnd).toFixed(3));
    prevEnd = roundedEnd;

    const cleanedText = String(sub?.text ?? orig?.text ?? '').trim();
    const preservedTranslation =
      typeof sub?.translation === 'string' && sub.translation.trim().length > 0
        ? sub.translation
        : orig?.translation;
    const preservedSentenceIndex =
      typeof sub?.sentenceIndex === 'number'
        ? sub.sentenceIndex
        : orig?.sentenceIndex;

    return {
      ...sub,
      ...(preservedSentenceIndex !== undefined ? { sentenceIndex: preservedSentenceIndex } : {}),
      ...(preservedTranslation !== undefined ? { translation: preservedTranslation } : {}),
      start: roundedStart,
      end: roundedEnd,
      text: cleanedText,
    };
  });
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase().replace(/^\[|\]$/g, '');
  if (!normalized || normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA
  if (/^fe[89ab]/.test(normalized)) return true; // link-local fe80::/10
  if (normalized.startsWith('::ffff:')) {
    const mapped = normalized.slice('::ffff:'.length);
    if (net.isIPv4(mapped)) return isPrivateOrReservedIpv4(mapped);
    return true;
  }
  return false;
}

/**
 * Validates that an outbound URL uses safe HTTPS (or explicitly allowed HTTP),
 * contains no embedded credentials, and does not target loopback, link-local,
 * cloud metadata, or RFC1918 private network addresses.
 */
export function validateSafeExternalHttpsUrl(
  rawUrl: string,
  options: { requireHttps?: boolean; allowedHostSuffixes?: readonly string[] } = {}
): { valid: boolean; reason?: string; parsed?: URL } {
  const { requireHttps = true, allowedHostSuffixes } = options;
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, reason: 'URL trống hoặc không hợp lệ.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'Cú pháp URL không hợp lệ.' };
  }

  if (requireHttps) {
    if (parsed.protocol !== 'https:') {
      return { valid: false, reason: 'Chỉ cho phép giao thức HTTPS an toàn.' };
    }
  } else if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, reason: 'Chỉ cho phép giao thức HTTP/HTTPS.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'Không cho phép URL chứa thông tin xác thực nhúng.' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) {
    return { valid: false, reason: 'Thiếu tên miền đích.' };
  }
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return { valid: false, reason: 'Tên miền nội bộ không được phép truy cập.' };
  }

  const ipType = net.isIP(host);
  if (ipType === 4 && isPrivateOrReservedIpv4(host)) {
    return { valid: false, reason: 'Địa chỉ IPv4 nội bộ hoặc đặc biệt bị chặn.' };
  }
  if (ipType === 6 && isPrivateOrReservedIpv6(host)) {
    return { valid: false, reason: 'Địa chỉ IPv6 nội bộ hoặc đặc biệt bị chặn.' };
  }

  if (Array.isArray(allowedHostSuffixes) && allowedHostSuffixes.length > 0) {
    const allowed = allowedHostSuffixes.some((suffix) => {
      const clean = suffix.toLowerCase().replace(/^\./, '');
      return host === clean || host.endsWith(`.${clean}`);
    });
    if (!allowed) {
      return { valid: false, reason: 'Tên miền đích không nằm trong danh sách cho phép.' };
    }
  }

  return { valid: true, parsed };
}

/**
 * Resolves a single child filename inside `baseDir` and verifies strict containment
 * using `path.resolve` and a trailing `path.sep` boundary check.
 */
export function sanitizeAndResolveChildPath(baseDir: string, untrustedName: string): string {
  if (!untrustedName || typeof untrustedName !== 'string' || untrustedName.includes('\0')) {
    throw new Error('Tên tệp không hợp lệ.');
  }
  if (untrustedName.includes('/') || untrustedName.includes('\\') || untrustedName.includes('..')) {
    throw new Error('Đường dẫn tệp chứa ký tự thoát thư mục không hợp lệ.');
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, untrustedName);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error('Đường dẫn tệp vượt ra ngoài thư mục được phép.');
  }
  return resolvedTarget;
}

const DEFAULT_ALLOWED_VIDEO_EXTS = new Set(['.webm', '.mp4', '.mov', '.m4v', '.mkv']);

export function sanitizeAllowedVideoExt(
  fileName: string | undefined | null,
  allowedExts: ReadonlySet<string> = DEFAULT_ALLOWED_VIDEO_EXTS,
  fallback = '.webm'
): string {
  const rawExt = path.extname(String(fileName || '')).toLowerCase().replace(/[^.a-z0-9]/g, '');
  return allowedExts.has(rawExt) ? rawExt : fallback;
}

/**
 * Returns free bytes available on the filesystem hosting `targetDir`, or `null` if unavailable.
 */
export function checkAvailableDiskBytes(targetDir: string): number | null {
  try {
    const statfsFn = (fs as unknown as { statfsSync?: (p: string) => { bavail: number; bsize: number } }).statfsSync;
    if (typeof statfsFn !== 'function') return null;
    fs.mkdirSync(targetDir, { recursive: true });
    const stats = statfsFn(targetDir);
    const free = Number(stats.bavail) * Number(stats.bsize);
    return Number.isFinite(free) && free >= 0 ? free : null;
  } catch {
    return null;
  }
}

