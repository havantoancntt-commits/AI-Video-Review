import { ReviewAnalysisMode, TrendingProduct } from './types';

export type TrendPlatformFocus =
  | 'tiktok_shop'
  | 'reels_shorts'
  | 'binance_square'
  | 'youtube_shorts';

export type TrendSortMode = 'peak_interest' | 'velocity_30d' | 'low_competition';

export type TrendCompetitionFilter = 'all' | 'low_only';

export interface TrendCategoryOption {
  id: string;
  label: string;
}

export interface TrendWebSource {
  title: string;
  uri: string;
}

export interface TrendProductionBrief {
  reviewMode: ReviewAnalysisMode;
  productName: string;
  productDesc: string;
  suggestedTone: string;
  customPrompt: string;
}

export const TREND_CATEGORIES_BY_MODE: Record<ReviewAnalysisMode, TrendCategoryOption[]> = {
  product: [
    { id: 'all', label: 'Tất cả ngành hàng' },
    { id: 'tech', label: 'Công nghệ & Setup' },
    { id: 'cosmetics', label: 'Mỹ phẩm & Chăm sóc da' },
    { id: 'home', label: 'Gia dụng thông minh' },
    { id: 'lifestyle', label: 'Decor & Lối sống' },
    { id: 'fashion', label: 'Thời trang & Phụ kiện' },
  ],
  crypto: [
    { id: 'all', label: 'Toàn cảnh Crypto & FX' },
    { id: 'btc_eth', label: 'Bitcoin, ETH & ETF' },
    { id: 'altcoin_ai', label: 'Altcoin, AI & Layer-1' },
    { id: 'forex_gold', label: 'Vàng XAU/USD & DXY' },
    { id: 'onchain_risk', label: 'Thanh khoản & Quản trị vốn' },
  ],
  realestate: [
    { id: 'all', label: 'Toàn thị trường BĐS' },
    { id: 'apartment', label: 'Căn hộ & Penthouse' },
    { id: 'villa', label: 'Nhà phố & Biệt thự' },
    { id: 'legal_infra', label: 'Hạ tầng & Pháp lý' },
    { id: 'interior', label: 'Kiến trúc & Nội thất' },
  ],
  civic: [
    { id: 'all', label: 'Tin nóng & An toàn' },
    { id: 'traffic_law', label: 'An toàn giao thông' },
    { id: 'urban_order', label: 'Trật tự đô thị' },
    { id: 'consumer_alert', label: 'Cảnh báo cộng đồng' },
  ],
  normal: [
    { id: 'all', label: 'Xu hướng Đời sống' },
    { id: 'food_travel', label: 'Ẩm thực & Du lịch' },
    { id: 'daily_vlog', label: 'Vlog & Kể chuyện' },
    { id: 'self_growth', label: 'Kỹ năng & Thói quen' },
  ],
};

export const TREND_MODE_LABELS: Record<ReviewAnalysisMode, string> = {
  product: 'Thương mại & Sản phẩm',
  crypto: 'Crypto & Forex',
  realestate: 'Bất động sản',
  civic: 'Giao thông & Xã hội',
  normal: 'Vlog & Đời sống',
};

export const TREND_PLATFORM_LABELS: Record<TrendPlatformFocus, string> = {
  tiktok_shop: 'TikTok & TikTok Shop',
  reels_shorts: 'Reels & YouTube Shorts',
  binance_square: 'Binance Square',
  youtube_shorts: 'YouTube Review dài & Shorts',
};

const VALID_TONE_PRESETS = [
  'Thuyết phục & Truyền cảm',
  'Sôi nổi & Kích thích',
  'Phân tích chuyên sâu',
  'Hài hước & Gần gũi',
] as const;

export function getTrendLatestIndex(product: TrendingProduct): number {
  if (Array.isArray(product.interestTrend30d) && product.interestTrend30d.length > 0) {
    return Number(product.interestTrend30d[product.interestTrend30d.length - 1]?.interestIndex ?? 0);
  }
  if (Array.isArray(product.interestTrajectory) && product.interestTrajectory.length > 0) {
    return Number(product.interestTrajectory[product.interestTrajectory.length - 1] ?? 0);
  }
  return product.marketInterestLevel === 'Đột biến'
    ? 90
    : product.marketInterestLevel === 'Rất cao'
      ? 78
      : 65;
}

export function getTrendVelocity30d(product: TrendingProduct): number {
  const pts =
    Array.isArray(product.interestTrend30d) && product.interestTrend30d.length >= 2
      ? product.interestTrend30d.map((p) => Number(p.interestIndex || 0))
      : Array.isArray(product.interestTrajectory) && product.interestTrajectory.length >= 2
        ? product.interestTrajectory.map((v) => Number(v || 0))
        : [];
  if (pts.length < 2) return 0;
  return Math.round(pts[pts.length - 1] - pts[0]);
}

export function normalizeCompetitionTier(raw?: string): 'low' | 'medium' | 'high' {
  const val = String(raw || '').toLowerCase();
  if (/(thấp|ít|đại dương xanh|low|niche)/i.test(val)) return 'low';
  if (/(cao|đông|gắt|high|saturated)/i.test(val)) return 'high';
  return 'medium';
}

export function filterAndSortTrends(
  items: TrendingProduct[],
  options: {
    searchText?: string;
    competitionFilter?: TrendCompetitionFilter;
    sortBy?: TrendSortMode;
  } = {}
): TrendingProduct[] {
  const { searchText = '', competitionFilter = 'all', sortBy = 'peak_interest' } = options;
  const query = searchText.trim().toLowerCase();

  const filtered = (items || []).filter((item) => {
    if (competitionFilter === 'low_only' && normalizeCompetitionTier(item.competitionLevel) !== 'low') {
      return false;
    }
    if (!query) return true;
    const haystack = [
      item.name,
      item.category,
      item.shortDesc,
      item.viralHook,
      item.targetAudience,
      item.recommendedAngle,
      ...(item.hashtags || []),
      ...(item.searchKeywords || []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'velocity_30d') {
      return getTrendVelocity30d(b) - getTrendVelocity30d(a);
    }
    if (sortBy === 'low_competition') {
      const rank = { low: 0, medium: 1, high: 2 };
      const diff = rank[normalizeCompetitionTier(a.competitionLevel)] - rank[normalizeCompetitionTier(b.competitionLevel)];
      if (diff !== 0) return diff;
      return getTrendLatestIndex(b) - getTrendLatestIndex(a);
    }
    return getTrendLatestIndex(b) - getTrendLatestIndex(a);
  });

  return sorted;
}

export function sanitizeWebSources(rawChunks: unknown): TrendWebSource[] {
  if (!Array.isArray(rawChunks)) return [];
  const seen = new Set<string>();
  const sources: TrendWebSource[] = [];

  for (const chunk of rawChunks) {
    const web = (chunk as { web?: { uri?: unknown; title?: unknown } })?.web;
    const uri = typeof web?.uri === 'string' ? web.uri.trim() : '';
    if (!/^https?:\/\//i.test(uri)) continue;
    if (seen.has(uri)) continue;
    seen.add(uri);
    const title =
      typeof web?.title === 'string' && web.title.trim()
        ? web.title.trim().slice(0, 120)
        : uri.replace(/^https?:\/\//i, '').split('/')[0] || 'Nguồn tham khảo';
    sources.push({ title, uri });
    if (sources.length >= 6) break;
  }
  return sources;
}

export function buildTrendProductionBrief(
  prod: TrendingProduct,
  fallbackMode: ReviewAnalysisMode = 'product'
): TrendProductionBrief {
  const mode: ReviewAnalysisMode = prod.reviewMode || fallbackMode;
  const matchedTone = (VALID_TONE_PRESETS as readonly string[]).includes(prod.suggestedTone)
    ? prod.suggestedTone
    : mode === 'crypto' || mode === 'realestate' || mode === 'civic'
      ? 'Phân tích chuyên sâu'
      : 'Sôi nổi & Kích thích';

  const cleanTags = (prod.hashtags || [])
    .map((h) => (h.startsWith('#') ? h : `#${h}`))
    .slice(0, 5)
    .join(' ');
  const angleHint = prod.recommendedAngle ? ` Góc tiếp cận: ${prod.recommendedAngle}.` : '';
  const shotHint =
    Array.isArray(prod.executionChecklist) && prod.executionChecklist.length > 0
      ? ` Gợi ý khung hình: ${prod.executionChecklist[0]}.`
      : '';

  if (mode === 'crypto') {
    return {
      reviewMode: mode,
      productName: prod.name,
      productDesc: prod.shortDesc,
      suggestedTone: matchedTone,
      customPrompt: `Phân tích khách quan 2 chiều dựa trên dữ liệu thực tế trên biểu đồ/tin tức về ${prod.name}.${angleHint}${shotHint} Tuyệt đối không cam kết lợi nhuận hay xúi giục all-in.${cleanTags ? ` Tag: ${cleanTags}` : ''}`,
    };
  }

  if (mode === 'realestate') {
    return {
      reviewMode: mode,
      productName: prod.name,
      productDesc: prod.shortDesc,
      suggestedTone: matchedTone,
      customPrompt: `Thẩm định không gian kiến trúc, ánh sáng, công năng và điểm cần kiểm tra pháp lý thực địa cho ${prod.name}.${angleHint}${shotHint} Không cam kết sinh lời ảo.${cleanTags ? ` Tag: ${cleanTags}` : ''}`,
    };
  }

  if (mode === 'civic') {
    return {
      reviewMode: mode,
      productName: prod.name,
      productDesc: prod.shortDesc,
      suggestedTone: matchedTone,
      customPrompt: `Tường thuật khách quan sự việc trên khung hình, nêu rõ rủi ro an toàn và nhắc nhở ý thức thượng tôn pháp luật.${angleHint}${shotHint} Tuyệt đối không kích động hay truy tìm danh tính cá nhân.${cleanTags ? ` Tag: ${cleanTags}` : ''}`,
    };
  }

  if (mode === 'normal') {
    return {
      reviewMode: mode,
      productName: prod.name,
      productDesc: prod.shortDesc,
      suggestedTone: matchedTone,
      customPrompt: `Kể chuyện tự nhiên, chân thật xoay quanh trải nghiệm ${prod.name}.${angleHint}${shotHint} Không chèn ngôn từ ép bán hàng.${cleanTags ? ` Tag: ${cleanTags}` : ''}`,
    };
  }

  return {
    reviewMode: 'product',
    productName: prod.name,
    productDesc: prod.shortDesc,
    suggestedTone: matchedTone,
    customPrompt: `Làm nổi bật trải nghiệm sử dụng thực tế, chất liệu và giá trị sử dụng rõ ràng cho ${prod.name}.${angleHint}${shotHint}${cleanTags ? ` Hashtags: ${cleanTags}` : ''}`,
  };
}

export function buildTrendScoutMarkdownReport(
  items: TrendingProduct[],
  meta: {
    reviewMode: ReviewAnalysisMode;
    category: string;
    nicheQuery?: string;
    platformFocus?: TrendPlatformFocus;
    webSources?: TrendWebSource[];
  }
): string {
  const lines: string[] = [
    `# Báo Cáo Radar Xu Hướng Nội Dung`,
    ``,
    `- **Lĩnh vực:** ${TREND_MODE_LABELS[meta.reviewMode] || meta.reviewMode}`,
    `- **Nhóm chủ đề:** ${meta.category}`,
    ...(meta.nicheQuery ? [`- **Từ khóa ngách:** ${meta.nicheQuery}`] : []),
    ...(meta.platformFocus
      ? [`- **Nền tảng mục tiêu:** ${TREND_PLATFORM_LABELS[meta.platformFocus]}`]
      : []),
    `- **Lưu ý minh bạch:** Chỉ số mức độ quan tâm (0–100) là giả thuyết phân tích xu hướng do AI tổng hợp để tham khảo định hướng nội dung (chưa xác minh doanh số thương mại điện tử thực tế).`,
    ``,
  ];

  items.forEach((item, idx) => {
    const endIdx = getTrendLatestIndex(item);
    const vel = getTrendVelocity30d(item);
    const velText = vel >= 0 ? `+${vel}` : `${vel}`;
    lines.push(`## ${idx + 1}. ${item.name}`);
    lines.push(
      `- **Nhóm:** ${item.category} · **Mức quan tâm:** ${item.marketInterestLevel} (${endIdx}/100, biến động 30 ngày: ${velText})`
    );
    if (item.competitionLevel || item.trendMomentum) {
      lines.push(
        `- **Độ cạnh tranh:** ${item.competitionLevel || 'Vừa'} · **Nhịp sóng:** ${item.trendMomentum || 'Tăng trưởng'}`
      );
    }
    lines.push(`- **Mô tả:** ${item.shortDesc}`);
    lines.push(`- **Hook 3s gợi ý:** "${item.viralHook}"`);
    if (item.recommendedAngle) {
      lines.push(`- **Góc quay & khai thác:** ${item.recommendedAngle}`);
    }
    if (item.executionChecklist?.length) {
      lines.push(`- **Checklist quay dựng:** ${item.executionChecklist.join(' | ')}`);
    }
    if (item.searchKeywords?.length) {
      lines.push(`- **Từ khóa tìm kiếm:** ${item.searchKeywords.join(', ')}`);
    }
    lines.push(``);
  });

  if (meta.webSources && meta.webSources.length > 0) {
    lines.push(`## Nguồn tham chiếu Web Search trực tiếp`);
    meta.webSources.forEach((s) => {
      lines.push(`- [${s.title}](${s.uri})`);
    });
    lines.push(``);
  }

  return lines.join('\n');
}
