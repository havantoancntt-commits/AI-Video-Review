import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, installing, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Hide automatically when already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  // Android / Chrome / Edge / Desktop native 1-tap install flow
  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        disabled={installing}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60 text-[#090a0d] text-[11px] font-bold shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0"
        title="Cài đặt ReviewStudio AI như ứng dụng gốc trên thiết bị của bạn"
      >
        <Download className="w-3.5 h-3.5 stroke-[2.5]" />
        <span className="hidden sm:inline">Cài app</span>
        <span className="sm:hidden">Cài</span>
      </button>
    );
  }

  // iOS / iPadOS Safari guided install sheet
  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          title="Thêm ReviewStudio AI vào màn hình chính iPhone / iPad"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Cài iOS</span>
          <span className="sm:hidden">Cài</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-[#10131a] border border-white/15 p-5 shadow-2xl space-y-4 text-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/apple-touch-icon.png"
                    alt="ReviewStudio AI"
                    className="w-11 h-11 rounded-xl border border-amber-500/30 shrink-0"
                  />
                  <div>
                    <h3 className="text-sm font-bold text-white">Cài ReviewStudio AI</h3>
                    <p className="text-[11px] text-slate-400">
                      Trải nghiệm toàn màn hình trên iPhone / iPad
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Đóng hướng dẫn"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.04] border border-white/10">
                  <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/30 flex items-center justify-center shrink-0">
                    <Share className="w-4 h-4 text-sky-300" />
                  </div>
                  <p className="leading-relaxed">
                    <strong className="text-white">Bước 1:</strong> Chạm nút{' '}
                    <strong className="text-sky-300">Chia sẻ</strong> trên thanh công cụ Safari.
                  </p>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.04] border border-white/10">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                    <PlusSquare className="w-4 h-4 text-amber-300" />
                  </div>
                  <p className="leading-relaxed">
                    <strong className="text-white">Bước 2:</strong> Chọn{' '}
                    <strong className="text-amber-300">Thêm vào MH chính</strong> rồi nhấn{' '}
                    <strong className="text-white">Thêm</strong>.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#090a0d] text-xs font-bold cursor-pointer transition-colors"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
