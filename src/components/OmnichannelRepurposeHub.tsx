import React, { useState } from 'react';
import {
  Share2,
  Sparkles,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  Clock,
  Youtube,
  MessageSquareText,
  Globe,
  Hash,
} from 'lucide-react';
import { OmnichannelCoverIdea, OmnichannelRepurposeResult, ReviewAnalysisMode, ReviewReport } from '../types';
import { fetchWithWarmupRetry, safeParseJSON } from '../apiClient';

interface OmnichannelRepurposeHubProps {
  activeReview: ReviewReport;
  editedScript: string;
  durationSec: number;
  reviewType: ReviewAnalysisMode;
  reviewLanguage: 'vi' | 'en';
  repurposeData: OmnichannelRepurposeResult | null;
  onRepurposeGenerated: (result: OmnichannelRepurposeResult) => void;
  onApplyCoverIdeas?: (ideas: OmnichannelCoverIdea[]) => void;
  onSeekToTime?: (seconds: number) => void;
}

type PlatformTab = 'tiktok' | 'youtube' | 'x_thread' | 'facebook';

function parseTimecodeToSeconds(tc: string): number {
  const parts = tc.trim().split(':').map((n) => parseInt(n, 10));
  if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
    return parts[0] * 60 + parts[1];
  }
  return 0;
}

export const OmnichannelRepurposeHub: React.FC<OmnichannelRepurposeHubProps> = ({
  activeReview,
  editedScript,
  durationSec,
  reviewType,
  reviewLanguage,
  repurposeData,
  onRepurposeGenerated,
  onApplyCoverIdeas,
  onSeekToTime,
}) => {
  const [activeTab, setActiveTab] = useState<PlatformTab>('tiktok');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const response = await fetchWithWarmupRetry('/api/studio/repurpose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          review: activeReview,
          editedScript: editedScript || activeReview.marketingScript,
          durationSec,
          reviewType,
          language: reviewLanguage,
        }),
      });
      const data = await safeParseJSON(response, 'Không thể khởi tạo nội dung đa nền tảng.');
      if (!response.ok || !data?.repurpose) {
        throw new Error(data?.error || 'Không thể khởi tạo nội dung đa nền tảng.');
      }
      onRepurposeGenerated(data.repurpose);
      if (data.repurpose.coverHeadlines?.length && onApplyCoverIdeas) {
        onApplyCoverIdeas(data.repurpose.coverHeadlines);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi kết nối dịch vụ AI.');
    } finally {
      setIsGenerating(false);
    }
  };

  const buildFullMarkdownBundle = (): string => {
    if (!repurposeData) return '';
    return [
      `# Bộ Nội Dung Đa Nền Tảng — ${activeReview.productName}`,
      `\n## 1. TikTok / Reels / Shorts`,
      `**Hook 3s:** ${repurposeData.tiktokReels.hookLine}`,
      `\n${repurposeData.tiktokReels.caption}`,
      `\n**Hashtags:** ${repurposeData.tiktokReels.hashtags.join(' ')}`,
      `\n**Bình luận ghim:** ${repurposeData.tiktokReels.pinnedComment}`,
      `\n## 2. YouTube SEO & Chapters`,
      `**Gợi ý tiêu đề:**\n${repurposeData.youtubeSeo.titleVariants.map((t, i) => `${i + 1}. ${t}`).join('\n')}`,
      `\n**Mô tả:**\n${repurposeData.youtubeSeo.description}`,
      `\n**Chapters:**\n${repurposeData.youtubeSeo.chapters.map((c) => `${c.timecode} ${c.title}`).join('\n')}`,
      `\n## 3. X (Twitter) Thread`,
      repurposeData.xThread.join('\n\n'),
      `\n## 4. Facebook / LinkedIn`,
      `**${repurposeData.facebookLinkedIn.headline}**\n\n${repurposeData.facebookLinkedIn.postBody}`,
    ].join('\n');
  };

  return (
    <div
      id="omnichannel_repurpose_hub"
      className="bg-studio-surface bg-[#0c0d11] border border-white/10 rounded-3xl p-4 sm:p-6 space-y-5"
    >
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-display font-bold text-white tracking-tight">
              Phân Phối Đa Nền Tảng (Omnichannel Matrix)
            </h3>
          </div>
          <p className="text-xs text-slate-400">
            Chuyển thể nội dung đã xác thực từ video sang TikTok/Reels, YouTube SEO &amp; Chapters, X Thread và Facebook/LinkedIn.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {repurposeData && (
            <button
              type="button"
              onClick={() => handleCopy('full-bundle', buildFullMarkdownBundle())}
              className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedKey === 'full-bundle' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Đã chép bộ</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Chép Tất Cả</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={isGenerating}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>AI Đang Biên Tập...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>{repurposeData ? 'Tạo Lại Đa Nền Tảng' : 'Tạo Bộ Nội Dung Đa Nền Tảng'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Error State */}
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-rose-200">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleGenerate()}
            className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Empty State before Generation */}
      {!repurposeData && !isGenerating && (
        <div className="p-6 rounded-2xl bg-white/[0.02] border border-dashed border-white/10 text-center space-y-3">
          <p className="text-xs text-slate-300 max-w-xl mx-auto leading-relaxed">
            Bấm <strong>Tạo Bộ Nội Dung Đa Nền Tảng</strong> để hệ thống Gemini biên tập đồng bộ bài đăng chuẩn từng thuật toán dựa 100% trên dữ liệu video vừa phân tích.
          </p>
        </div>
      )}

      {/* Loading Skeleton */}
      {isGenerating && !repurposeData && (
        <div className="space-y-3 animate-pulse">
          <div className="h-9 rounded-xl bg-white/[0.05] w-2/3" />
          <div className="h-28 rounded-2xl bg-white/[0.04]" />
          <div className="h-20 rounded-2xl bg-white/[0.04]" />
        </div>
      )}

      {/* Result Matrix */}
      {repurposeData && (
        <div className="space-y-4">
          {/* Platform Switcher Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none border-b border-white/10">
            {[
              { id: 'tiktok' as PlatformTab, label: 'TikTok / Reels', icon: <Hash className="w-3.5 h-3.5" /> },
              { id: 'youtube' as PlatformTab, label: 'YouTube SEO & Chapters', icon: <Youtube className="w-3.5 h-3.5" /> },
              { id: 'x_thread' as PlatformTab, label: `X Thread (${repurposeData.xThread.length})`, icon: <MessageSquareText className="w-3.5 h-3.5" /> },
              { id: 'facebook' as PlatformTab, label: 'Facebook / LinkedIn', icon: <Globe className="w-3.5 h-3.5" /> },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-t-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                  activeTab === tab.id
                    ? 'text-amber-300 border-amber-400 bg-amber-500/10'
                    : 'text-slate-400 border-transparent hover:text-slate-200 hover:bg-white/[0.03]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Tab 1: TikTok / Reels */}
          {activeTab === 'tiktok' && (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-semibold">
                    Hook Mở Đầu &amp; Caption Chính
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        'tt-caption',
                        `${repurposeData.tiktokReels.hookLine}\n\n${repurposeData.tiktokReels.caption}\n\n${repurposeData.tiktokReels.hashtags.join(' ')}`
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'tt-caption' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === 'tt-caption' ? 'Đã chép' : 'Sao chép'}</span>
                  </button>
                </div>
                <p className="text-xs font-semibold text-amber-200">{repurposeData.tiktokReels.hookLine}</p>
                <p className="text-xs text-slate-200 whitespace-pre-line leading-relaxed">
                  {repurposeData.tiktokReels.caption}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {repurposeData.tiktokReels.hashtags.map((tag, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/10 text-[11px] font-mono text-slate-300"
                    >
                      {tag.startsWith('#') ? tag : `#${tag}`}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/10 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-emerald-400 block">
                    Bình luận ghim kích thích tương tác
                  </span>
                  <p className="text-xs text-slate-300">{repurposeData.tiktokReels.pinnedComment}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('tt-comment', repurposeData.tiktokReels.pinnedComment)}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-200 cursor-pointer shrink-0"
                >
                  {copiedKey === 'tt-comment' ? 'Đã chép' : 'Chép'}
                </button>
              </div>
            </div>
          )}

          {/* Tab 2: YouTube SEO & Chapters */}
          {activeTab === 'youtube' && (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-semibold block">
                  3 Biến Thể Tiêu Đề YouTube CTR Cao
                </span>
                <div className="space-y-1.5">
                  {repurposeData.youtubeSeo.titleVariants.map((title, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-black/30 border border-white/5"
                    >
                      <span className="text-xs text-slate-100 font-medium">{title}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(`yt-title-${idx}`, title)}
                        className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 cursor-pointer shrink-0"
                      >
                        {copiedKey === `yt-title-${idx}` ? 'Đã chép' : 'Chép'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-300">Mô tả chuẩn SEO</span>
                    <button
                      type="button"
                      onClick={() => handleCopy('yt-desc', repurposeData.youtubeSeo.description)}
                      className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 cursor-pointer"
                    >
                      {copiedKey === 'yt-desc' ? 'Đã chép' : 'Chép'}
                    </button>
                  </div>
                  <p className="text-xs text-slate-300 whitespace-pre-line leading-relaxed">
                    {repurposeData.youtubeSeo.description}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-400" /> Phân đoạn Video (Chapters)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          'yt-chapters',
                          repurposeData.youtubeSeo.chapters.map((c) => `${c.timecode} ${c.title}`).join('\n')
                        )
                      }
                      className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 cursor-pointer"
                    >
                      {copiedKey === 'yt-chapters' ? 'Đã chép' : 'Chép'}
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {repurposeData.youtubeSeo.chapters.map((ch, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onSeekToTime?.(parseTimecodeToSeconds(ch.timecode))}
                        className="w-full text-left flex items-center gap-2 p-2 rounded-lg bg-black/30 hover:bg-amber-500/10 border border-white/5 transition-colors cursor-pointer"
                      >
                        <span className="text-[11px] font-mono font-bold text-amber-400 tabular-nums shrink-0">
                          {ch.timecode}
                        </span>
                        <span className="text-xs text-slate-200">{ch.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: X Thread */}
          {activeTab === 'x_thread' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  Chuỗi bài đăng ngắn gọn tối ưu tương tác trên X (Twitter)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('x-all', repurposeData.xThread.join('\n\n'))}
                  className="px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-200 cursor-pointer"
                >
                  {copiedKey === 'x-all' ? 'Đã chép cả chuỗi' : 'Chép cả Thread'}
                </button>
              </div>
              {repurposeData.xThread.map((post, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/10 flex items-start justify-between gap-3"
                >
                  <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">{post}</p>
                  <button
                    type="button"
                    onClick={() => handleCopy(`x-post-${idx}`, post)}
                    className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 cursor-pointer shrink-0"
                  >
                    {copiedKey === `x-post-${idx}` ? 'Đã chép' : 'Chép'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Tab 4: Facebook / LinkedIn */}
          {activeTab === 'facebook' && (
            <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <h4 className="text-sm font-display font-bold text-amber-300">
                  {repurposeData.facebookLinkedIn.headline}
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      'fb-post',
                      `${repurposeData.facebookLinkedIn.headline}\n\n${repurposeData.facebookLinkedIn.postBody}`
                    )
                  }
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-slate-200 cursor-pointer shrink-0"
                >
                  {copiedKey === 'fb-post' ? 'Đã chép' : 'Sao chép'}
                </button>
              </div>
              <p className="text-xs text-slate-200 whitespace-pre-line leading-relaxed">
                {repurposeData.facebookLinkedIn.postBody}
              </p>
            </div>
          )}

          {repurposeData.complianceNotes && (
            <p className="text-[11px] text-slate-400 bg-white/[0.02] border border-white/5 rounded-xl px-3 py-2">
              {repurposeData.complianceNotes}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
