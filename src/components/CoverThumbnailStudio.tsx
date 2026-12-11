import React, { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Download, Camera, Sparkles, Type as TypeIcon } from 'lucide-react';
import { OmnichannelCoverIdea, ReviewReport } from '../types';

export type CoverAspectRatio = '9:16' | '16:9' | '1:1';
export type CoverPaletteKey = 'amber' | 'cyan' | 'emerald' | 'rose';
export type CoverLayoutMode = 'bottom' | 'center';

interface CoverThumbnailStudioProps {
  activeReview: ReviewReport;
  videoUrl: string;
  currentTime: number;
  durationSec: number;
  hookBannerText: string;
  coverIdeas?: OmnichannelCoverIdea[];
}

const ASPECT_DIMENSIONS: Record<CoverAspectRatio, { width: number; height: number; label: string }> = {
  '9:16': { width: 1080, height: 1920, label: '9:16 TikTok / Reels' },
  '16:9': { width: 1280, height: 720, label: '16:9 YouTube / X' },
  '1:1': { width: 1080, height: 1080, label: '1:1 Vuông Feed' },
};

const PALETTES: Record<CoverPaletteKey, { label: string; accent: string; badgeText: string; swatch: string }> = {
  amber: { label: 'Amber Editorial', accent: '#f59e0b', badgeText: '#09090b', swatch: 'bg-amber-400' },
  cyan: { label: 'Cyan Terminal', accent: '#22d3ee', badgeText: '#041219', swatch: 'bg-cyan-400' },
  emerald: { label: 'Emerald Clean', accent: '#34d399', badgeText: '#041b11', swatch: 'bg-emerald-400' },
  rose: { label: 'Rose Signal', accent: '#fb7185', badgeText: '#ffffff', swatch: 'bg-rose-500' },
};

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let line = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${line} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      lines.push(line);
      line = words[i];
    }
  }
  lines.push(line);
  return lines;
}

export const CoverThumbnailStudio: React.FC<CoverThumbnailStudioProps> = ({
  activeReview,
  videoUrl,
  currentTime,
  durationSec,
  hookBannerText,
  coverIdeas = [],
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [aspectRatio, setAspectRatio] = useState<CoverAspectRatio>('9:16');
  const [paletteKey, setPaletteKey] = useState<CoverPaletteKey>(
    activeReview.reviewMode === 'civic'
      ? 'rose'
      : activeReview.reviewMode === 'crypto'
        ? 'cyan'
        : 'amber'
  );
  const [layoutMode, setLayoutMode] = useState<CoverLayoutMode>('bottom');
  const [enableScrim, setEnableScrim] = useState<boolean>(true);
  const [headline, setHeadline] = useState<string>(
    hookBannerText || activeReview.productName || 'Review Thực Tế Đáng Chú Ý'
  );
  const [subKicker, setSubKicker] = useState<string>(
    activeReview.category ||
      (activeReview.reviewMode === 'realestate'
        ? 'BẤT ĐỘNG SẢN HẠNG SANG'
        : activeReview.reviewMode === 'civic'
          ? 'HIỆN TRƯỜNG & ATGT'
          : activeReview.reviewMode === 'crypto'
            ? 'CRYPTO BRIEF'
            : 'REVIEW STUDIO')
  );
  const [channelTag, setChannelTag] = useState<string>('ReviewStudio AI');
  const [captureTimeSec, setCaptureTimeSec] = useState<number>(Math.max(0.5, currentTime || 1));
  const [capturedImage, setCapturedImage] = useState<HTMLImageElement | null>(null);
  const [isCapturingFrame, setIsCapturingFrame] = useState<boolean>(false);
  const [captureError, setCaptureError] = useState<string | null>(null);

  const lastReviewIdRef = useRef<string | null>(activeReview.id);
  const captureSeqRef = useRef<number>(0);

  useEffect(() => {
    setPaletteKey(
      activeReview.reviewMode === 'civic'
        ? 'rose'
        : activeReview.reviewMode === 'crypto'
          ? 'cyan'
          : 'amber'
    );
    const defaultSubKicker =
      activeReview.category ||
      (activeReview.reviewMode === 'realestate'
        ? 'BẤT ĐỘNG SẢN HẠNG SANG'
        : activeReview.reviewMode === 'civic'
          ? 'HIỆN TRƯỜNG & ATGT'
          : activeReview.reviewMode === 'crypto'
            ? 'CRYPTO BRIEF'
            : 'REVIEW STUDIO');

    if (lastReviewIdRef.current !== activeReview.id) {
      lastReviewIdRef.current = activeReview.id;
      setHeadline(hookBannerText || activeReview.productName || 'Review Thực Tế Đáng Chú Ý');
      setSubKicker(defaultSubKicker);
    } else if (hookBannerText && (!headline || headline === 'Review Thực Tế Đáng Chú Ý')) {
      setHeadline(hookBannerText);
    }
  }, [activeReview.id, activeReview.reviewMode, activeReview.productName, activeReview.category, hookBannerText]);

  const captureVideoFrame = async (targetSec: number) => {
    const seq = ++captureSeqRef.current;
    if (!videoUrl) {
      setCapturedImage(null);
      setIsCapturingFrame(false);
      return;
    }
    setIsCapturingFrame(true);
    setCaptureError(null);
    setCaptureTimeSec(targetSec);

    let tempVideo: HTMLVideoElement | null = null;
    try {
      tempVideo = document.createElement('video');
      tempVideo.crossOrigin = 'anonymous';
      tempVideo.muted = true;
      tempVideo.playsInline = true;
      tempVideo.src = videoUrl;

      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error('Quá thời gian giải mã khung hình.')), 6000);
        tempVideo!.onloadedmetadata = () => {
          const safeDur = Math.max(0.2, tempVideo!.duration || durationSec || 5);
          tempVideo!.currentTime = Math.max(0.05, Math.min(safeDur - 0.05, targetSec));
        };
        tempVideo!.onseeked = () => {
          window.clearTimeout(timeout);
          resolve();
        };
        tempVideo!.onerror = () => {
          window.clearTimeout(timeout);
          reject(new Error('Không thể đọc khung hình từ video này (CORS hoặc định dạng chưa hỗ trợ).'));
        };
      });

      if (seq !== captureSeqRef.current) return;

      const frameCanvas = document.createElement('canvas');
      frameCanvas.width = tempVideo.videoWidth || 1080;
      frameCanvas.height = tempVideo.videoHeight || 1920;
      const fCtx = frameCanvas.getContext('2d');
      if (fCtx) {
        fCtx.drawImage(tempVideo, 0, 0, frameCanvas.width, frameCanvas.height);
        const dataUrl = frameCanvas.toDataURL('image/jpeg', 0.92);
        const img = new Image();
        img.onload = () => {
          if (seq === captureSeqRef.current) {
            setCapturedImage(img);
          }
        };
        img.src = dataUrl;
      }
    } catch (err: any) {
      if (seq === captureSeqRef.current) {
        setCaptureError(err?.message || 'Không thể chụp khung hình video.');
      }
    } finally {
      if (tempVideo) {
        try {
          tempVideo.pause();
          tempVideo.removeAttribute('src');
          tempVideo.load();
        } catch {}
      }
      if (seq === captureSeqRef.current) {
        setIsCapturingFrame(false);
      }
    }
  };

  // Auto-capture initial keyframe when videoUrl changes
  useEffect(() => {
    if (videoUrl) {
      void captureVideoFrame(Math.min(Math.max(0.8, (durationSec || 12) * 0.2), 4));
    } else {
      captureSeqRef.current += 1;
      setCapturedImage(null);
      setCaptureError(null);
      setIsCapturingFrame(false);
    }
  }, [videoUrl]);

  // Render Cover Composition onto Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dims = ASPECT_DIMENSIONS[aspectRatio];
    canvas.width = dims.width;
    canvas.height = dims.height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = PALETTES[paletteKey];
    ctx.clearRect(0, 0, dims.width, dims.height);

    // 1. Background image (cover-cropped) or editorial dark fallback gradient
    if (capturedImage && capturedImage.width > 0 && capturedImage.height > 0) {
      const imgAspect = capturedImage.width / capturedImage.height;
      const canvasAspect = dims.width / dims.height;
      let drawW = dims.width;
      let drawH = dims.height;
      let offsetX = 0;
      let offsetY = 0;

      if (imgAspect > canvasAspect) {
        drawH = dims.height;
        drawW = drawH * imgAspect;
        offsetX = (dims.width - drawW) / 2;
      } else {
        drawW = dims.width;
        drawH = drawW / imgAspect;
        offsetY = (dims.height - drawH) / 2;
      }
      ctx.drawImage(capturedImage, offsetX, offsetY, drawW, drawH);
    } else {
      const bgGrad = ctx.createLinearGradient(0, 0, dims.width, dims.height);
      bgGrad.addColorStop(0, '#090b10');
      bgGrad.addColorStop(0.55, '#111622');
      bgGrad.addColorStop(1, '#060709');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, dims.width, dims.height);

      // Subtle atmospheric accent glow
      const rad = ctx.createRadialGradient(
        dims.width * 0.82,
        dims.height * 0.18,
        20,
        dims.width * 0.82,
        dims.height * 0.18,
        dims.width * 0.65
      );
      rad.addColorStop(0, `${palette.accent}28`);
      rad.addColorStop(1, 'transparent');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, dims.width, dims.height);
    }

    // 2. Editorial Scrim Overlay for high contrast typography
    if (enableScrim) {
      const scrim = ctx.createLinearGradient(0, 0, 0, dims.height);
      if (layoutMode === 'center') {
        scrim.addColorStop(0, 'rgba(5, 6, 9, 0.52)');
        scrim.addColorStop(0.5, 'rgba(5, 6, 9, 0.72)');
        scrim.addColorStop(1, 'rgba(5, 6, 9, 0.65)');
      } else {
        scrim.addColorStop(0, 'rgba(5, 6, 9, 0.35)');
        scrim.addColorStop(0.45, 'rgba(5, 6, 9, 0.25)');
        scrim.addColorStop(1, 'rgba(5, 6, 9, 0.94)');
      }
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, dims.width, dims.height);
    }

    // 3. Outer subtle border frame
    const padX = Math.round(dims.width * 0.075);
    const padY = Math.round(dims.height * 0.075);

    // Top Channel Watermark + Score Tag
    ctx.font = `700 ${Math.round(dims.width * 0.026)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    if (channelTag.trim()) {
      ctx.fillText(channelTag.trim().toUpperCase(), padX, padY);
    }

    // Accent Top-Right Indicator
    const scoreText = `${activeReview.rating.toFixed(1)} ★`;
    ctx.font = `800 ${Math.round(dims.width * 0.026)}px "JetBrains Mono", monospace`;
    const scoreW = ctx.measureText(scoreText).width + 36;
    const scoreH = Math.round(dims.width * 0.048);
    ctx.fillStyle = 'rgba(9, 10, 14, 0.78)';
    ctx.strokeStyle = `${palette.accent}99`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(dims.width - padX - scoreW, padY - 6, scoreW, scoreH, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = palette.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(scoreText, dims.width - padX - scoreW / 2, padY - 6 + scoreH / 2);

    // 4. Main Typography Block (Sub-kicker + Display Headline)
    const headlineSize =
      aspectRatio === '9:16'
        ? Math.round(dims.width * 0.072)
        : aspectRatio === '16:9'
          ? Math.round(dims.width * 0.056)
          : Math.round(dims.width * 0.066);

    ctx.font = `900 ${headlineSize}px "Outfit", "Be Vietnam Pro", sans-serif`;
    const maxTextWidth = dims.width - padX * 2;
    const wrappedHeadline = wrapCanvasLines(ctx, headline || activeReview.productName, maxTextWidth).slice(0, 4);
    const lineHeight = Math.round(headlineSize * 1.15);
    const headlineBlockHeight = wrappedHeadline.length * lineHeight;

    const kickerFontSize = Math.round(dims.width * 0.026);
    const kickerH = Math.round(kickerFontSize * 1.9);

    const anchorY =
      layoutMode === 'center'
        ? Math.round(dims.height / 2 - headlineBlockHeight / 2)
        : Math.round(dims.height - padY - headlineBlockHeight - 24);

    // Sub-kicker pill
    if (subKicker.trim()) {
      ctx.font = `800 ${kickerFontSize}px "JetBrains Mono", monospace`;
      const kickerLabel = subKicker.trim().toUpperCase();
      const kickerW = Math.min(maxTextWidth, ctx.measureText(kickerLabel).width + 40);
      const kickerX = layoutMode === 'center' ? (dims.width - kickerW) / 2 : padX;
      const kickerY = anchorY - kickerH - 22;

      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.roundRect(kickerX, kickerY, kickerW, kickerH, 10);
      ctx.fill();

      ctx.fillStyle = palette.badgeText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(kickerLabel, kickerX + kickerW / 2, kickerY + kickerH / 2 + 1);
    }

    // Headline lines with crisp legibility shadow
    ctx.font = `900 ${headlineSize}px "Outfit", "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = layoutMode === 'center' ? 'center' : 'left';
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;

    wrappedHeadline.forEach((lineText, idx) => {
      const y = anchorY + idx * lineHeight;
      const x = layoutMode === 'center' ? dims.width / 2 : padX;
      ctx.fillStyle = idx === 0 && wrappedHeadline.length > 1 ? '#ffffff' : idx === wrappedHeadline.length - 1 ? palette.accent : '#f8fafc';
      ctx.fillText(lineText, x, y);
    });

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
  }, [aspectRatio, paletteKey, layoutMode, enableScrim, headline, subKicker, channelTag, capturedImage, activeReview]);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = (activeReview.productName || 'reviewstudio-cover')
        .toLowerCase()
        .replace(/[^a-z0-9]+/gi, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 36);
      a.href = url;
      a.download = `${slug || 'cover'}-${aspectRatio.replace(':', 'x')}.png`;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      window.setTimeout(() => {
        try {
          if (a.parentNode) a.parentNode.removeChild(a);
        } catch {}
        try {
          URL.revokeObjectURL(url);
        } catch {}
      }, 1500);
    }, 'image/png');
  };

  const quickSeekPositions = [
    { label: 'Mở đầu', sec: 0.6 },
    { label: '25%', sec: Math.max(1, (durationSec || 20) * 0.25) },
    { label: '50%', sec: Math.max(1.5, (durationSec || 20) * 0.5) },
    { label: '75%', sec: Math.max(2, (durationSec || 20) * 0.75) },
  ];

  return (
    <div
      id="cover_thumbnail_studio"
      className="bg-studio-surface bg-[#0c0d11] border border-white/10 rounded-3xl p-4 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-display font-bold text-white tracking-tight">
              Studio Ảnh Bìa &amp; Cover Poster PNG
            </h3>
          </div>
          <p className="text-xs text-slate-400">
            Trích xuất khung hình thật từ video và xuất ảnh bìa nét căng chuẩn 9:16, 16:9 hoặc 1:1.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadPng}
          className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Tải Ảnh Bìa (.PNG)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls Column */}
        <div className="lg:col-span-7 space-y-4">
          {/* Aspect Ratio Switcher */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-slate-300 block">
              Khung hình xuất bản
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['9:16', '16:9', '1:1'] as CoverAspectRatio[]).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setAspectRatio(ratio)}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    aspectRatio === ratio
                      ? 'bg-amber-500/15 border-amber-400 text-amber-300'
                      : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {ASPECT_DIMENSIONS[ratio].label}
                </button>
              ))}
            </div>
          </div>

          {/* Frame Extraction Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-amber-400" />
                <span>Lấy khung hình nền từ video</span>
              </label>
              {videoUrl && (
                <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                  Đang dùng mốc {captureTimeSec.toFixed(1)}s
                </span>
              )}
            </div>

            {videoUrl ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void captureVideoFrame(Math.max(0.2, currentTime || 0.5))}
                  disabled={isCapturingFrame}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[11px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  {isCapturingFrame ? 'Đang lấy frame...' : `Lấy tại giây đang phát (${currentTime.toFixed(1)}s)`}
                </button>
                {quickSeekPositions.map((pos) => (
                  <button
                    key={pos.label}
                    type="button"
                    onClick={() => void captureVideoFrame(pos.sec)}
                    disabled={isCapturingFrame}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/10 border border-white/10 text-slate-300 text-[11px] font-mono cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-400 bg-white/[0.02] border border-white/5 rounded-xl p-2.5">
                Chưa có file video nguồn — studio đang dựng nền tối cao cấp. Tải video lên để trích khung hình thật.
              </p>
            )}

            {captureError && (
              <p className="text-[11px] text-rose-300">{captureError}</p>
            )}
          </div>

          {/* Headline + Quick AI Cover Ideas */}
          <div className="space-y-2">
            <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
              <TypeIcon className="w-3.5 h-3.5 text-amber-400" />
              <span>Tiêu đề lớn trên ảnh bìa</span>
            </label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Nhập 4-6 từ nổi bật nhất..."
              className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 focus:border-amber-400 text-xs text-white focus:outline-none"
            />
            {coverIdeas.length > 0 && (
              <div className="space-y-1 pt-0.5">
                <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-400" /> Gợi ý tiêu đề CTR cao từ AI:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {coverIdeas.map((idea, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setHeadline(idea.headline);
                        if (idea.subKicker) setSubKicker(idea.subKicker);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/40 text-[11px] text-slate-200 transition-colors cursor-pointer text-left"
                    >
                      {idea.headline}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sub-kicker & Channel Watermark */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300 block">Nhãn phụ nổi bật</label>
              <input
                type="text"
                value={subKicker}
                onChange={(e) => setSubKicker(e.target.value)}
                placeholder="REVIEW THỰC TẾ"
                className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 focus:border-amber-400 text-xs text-white focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300 block">Thương hiệu / Kênh</label>
              <input
                type="text"
                value={channelTag}
                onChange={(e) => setChannelTag(e.target.value)}
                placeholder="ReviewStudio AI"
                className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 focus:border-amber-400 text-xs text-white focus:outline-none"
              />
            </div>
          </div>

          {/* Palette & Layout Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-slate-300 block">Bảng màu nhấn</span>
              <div className="flex items-center gap-2">
                {(Object.keys(PALETTES) as CoverPaletteKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPaletteKey(key)}
                    title={PALETTES[key].label}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-all cursor-pointer ${
                      paletteKey === key ? 'border-white scale-105' : 'border-white/15 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <span className={`w-4 h-4 rounded-sm ${PALETTES[key].swatch}`} />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-slate-300 block">Bố cục chữ &amp; độ tương phản</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setLayoutMode('bottom')}
                  className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    layoutMode === 'bottom'
                      ? 'bg-white/10 border-white/30 text-white'
                      : 'bg-white/[0.02] border-white/10 text-slate-400'
                  }`}
                >
                  Đặt dưới
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('center')}
                  className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    layoutMode === 'center'
                      ? 'bg-white/10 border-white/30 text-white'
                      : 'bg-white/[0.02] border-white/10 text-slate-400'
                  }`}
                >
                  Giữa khung
                </button>
                <button
                  type="button"
                  onClick={() => setEnableScrim((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    enableScrim
                      ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                      : 'bg-white/[0.02] border-white/10 text-slate-400'
                  }`}
                >
                  Tối nền
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Live Canvas Preview */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center bg-[#060709] border border-white/10 rounded-2xl p-4">
          <div className="w-full flex items-center justify-between mb-2.5 text-[10px] font-mono text-slate-400 tabular-nums">
            <span>BẢN XEM TRƯỚC PNG</span>
            <span>
              {ASPECT_DIMENSIONS[aspectRatio].width}×{ASPECT_DIMENSIONS[aspectRatio].height}px
            </span>
          </div>
          <canvas
            ref={canvasRef}
            className="max-h-[380px] w-auto max-w-full rounded-xl border border-white/10 shadow-2xl"
          />
        </div>
      </div>
    </div>
  );
};
