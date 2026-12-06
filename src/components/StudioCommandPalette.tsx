import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  X,
  Command,
  Zap,
  Sparkles,
  Volume2,
  FileVideo,
  Sun,
  Moon,
  ShieldCheck,
  Music,
  TrendingUp,
  Eye,
  Keyboard,
  Download,
  RefreshCw,
  Camera,
} from 'lucide-react';

export interface StudioCommandAction {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  keywords?: string;
  disabled?: boolean;
  icon: 'zap' | 'sparkles' | 'voice' | 'export' | 'theme' | 'qa' | 'sfx' | 'trend' | 'safezone' | 'keys' | 'download' | 'sync' | 'camera' | 'shield';
  run: () => void;
}

interface StudioCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  actions: StudioCommandAction[];
  theme: 'dark' | 'light';
}

export const StudioCommandPalette: React.FC<StudioCommandPaletteProps> = ({
  isOpen,
  onClose,
  actions,
  theme,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((a) => {
      const hay = `${a.label} ${a.category} ${a.keywords || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [actions, query]);

  useEffect(() => {
    if (selectedIndex >= filtered.length) {
      setSelectedIndex(Math.max(0, filtered.length - 1));
    }
  }, [filtered.length, selectedIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter') {
        const picked = filtered[selectedIndex];
        if (picked && !picked.disabled) {
          e.preventDefault();
          onClose();
          picked.run();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, filtered, selectedIndex, onClose]);

  if (!isOpen) return null;

  const renderIcon = (kind: StudioCommandAction['icon']) => {
    const cls = 'w-4 h-4 shrink-0 text-amber-400';
    switch (kind) {
      case 'zap':
        return <Zap className={cls} />;
      case 'sparkles':
        return <Sparkles className={cls} />;
      case 'voice':
        return <Volume2 className={cls} />;
      case 'export':
        return <FileVideo className={cls} />;
      case 'theme':
        return theme === 'dark' ? <Sun className={cls} /> : <Moon className={cls} />;
      case 'qa':
        return <ShieldCheck className={cls} />;
      case 'sfx':
        return <Music className={cls} />;
      case 'trend':
        return <TrendingUp className={cls} />;
      case 'safezone':
        return <Eye className={cls} />;
      case 'keys':
        return <Keyboard className={cls} />;
      case 'download':
        return <Download className={cls} />;
      case 'sync':
        return <RefreshCw className={cls} />;
      case 'camera':
        return <Camera className={cls} />;
      case 'shield':
        return <ShieldCheck className={cls} />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Bảng lệnh Studio nhanh"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[#0d0d0d] border border-amber-500/25 rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
          <Search className="w-4 h-4 text-amber-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Tìm nhanh tác vụ Studio (ví dụ: giọng Sài Gòn, xuất MP4, Safe-Zone, TikTok preset)..."
            className="flex-1 bg-transparent border-0 text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Đóng bảng lệnh"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[52vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Không tìm thấy lệnh phù hợp với &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((action, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={action.id}
                  type="button"
                  disabled={action.disabled}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    if (action.disabled) return;
                    onClose();
                    action.run();
                  }}
                  className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                    action.disabled
                      ? 'opacity-40 cursor-not-allowed'
                      : active
                        ? 'bg-amber-500/15 border border-amber-500/35 text-white cursor-pointer'
                        : 'border border-transparent text-slate-300 hover:bg-white/5 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                      {renderIcon(action.icon)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{action.label}</p>
                      <p className="text-[10px] text-slate-500 truncate">{action.category}</p>
                    </div>
                  </div>
                  {action.shortcut && (
                    <kbd className="px-2 py-0.5 rounded bg-black/60 border border-white/15 text-[10px] font-mono text-slate-300 shrink-0">
                      {action.shortcut}
                    </kbd>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-white/10 bg-black/40 flex items-center justify-between text-[10px] font-mono text-slate-500">
          <span className="flex items-center gap-1.5">
            <Command className="w-3 h-3 text-amber-400" />
            Điều hướng nhanh ↑ ↓ · Enter chọn · Esc đóng
          </span>
          <span>ReviewStudio Command</span>
        </div>
      </div>
    </div>
  );
};
