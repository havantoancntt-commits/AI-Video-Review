import React from 'react';
import { Heart, MessageCircle, Bookmark, Share2, Music2 } from 'lucide-react';

interface TikTokSafeZoneOverlayProps {
  visible: boolean;
  showHookBanner: boolean;
  showSubtitles: boolean;
}

export const TikTokSafeZoneOverlay: React.FC<TikTokSafeZoneOverlayProps> = ({
  visible,
  showHookBanner,
  showSubtitles,
}) => {
  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 z-35 pointer-events-none select-none overflow-hidden rounded-3xl"
    >
      {/* Top Safe Boundary (12% - Status bar & Following / For You Tabs) */}
      <div className="absolute top-0 inset-x-0 h-[12%] border-b border-dashed border-cyan-400/70 bg-cyan-950/30 flex items-end justify-center pb-1">
        <span className="text-[7px] font-mono font-semibold uppercase tracking-wider text-cyan-200 bg-black/70 px-1.5 py-0.5 rounded">
          Vùng UI TikTok Trên (12%)
        </span>
      </div>

      {/* Right Action Stack Safe Boundary (Like / Comment / Bookmark / Share / Disc) */}
      <div className="absolute right-0 bottom-[18%] w-[19%] h-[40%] border-l border-t border-b border-dashed border-rose-400/70 bg-rose-950/25 rounded-l-lg flex flex-col items-center justify-evenly py-2 text-white/70">
        <div className="w-5 h-5 rounded-full border border-white/60 bg-white/15" />
        <Heart className="w-3.5 h-3.5" />
        <MessageCircle className="w-3.5 h-3.5" />
        <Bookmark className="w-3.5 h-3.5" />
        <Share2 className="w-3.5 h-3.5" />
        <Music2 className="w-3.5 h-3.5" />
      </div>

      {/* Bottom Safe Boundary (18% - Creator Username, Description, Anchor) */}
      <div className="absolute bottom-0 inset-x-0 h-[18%] border-t border-dashed border-amber-400/70 bg-amber-950/35 px-3 pt-1.5 flex flex-col justify-between pb-2">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[7px] font-mono font-semibold uppercase tracking-wider text-amber-200 bg-black/75 px-1.5 py-0.5 rounded">
            Vùng Mô tả &amp; Giỏ hàng (18%)
          </span>
          <span className="text-[7px] font-mono text-emerald-300 bg-black/75 px-1.5 py-0.5 rounded">
            {showSubtitles ? 'Phụ đề an toàn ✓' : 'Phụ đề tắt'}
          </span>
        </div>
        <div className="space-y-1 opacity-60">
          <div className="h-1.5 w-20 bg-white/40 rounded" />
          <div className="h-1 w-32 bg-white/30 rounded" />
        </div>
      </div>

      {/* Safe Center Frame Guide */}
      <div className="absolute top-[12.5%] bottom-[18.5%] left-[3%] right-[19.5%] border border-emerald-400/45 rounded-xl flex items-start justify-end p-1">
        <span className="text-[6.5px] font-mono font-bold uppercase tracking-wider text-emerald-200 bg-black/75 px-1.5 py-0.5 rounded">
          Khung An Toàn {showHookBanner ? '• Hook OK' : ''}
        </span>
      </div>
    </div>
  );
};
