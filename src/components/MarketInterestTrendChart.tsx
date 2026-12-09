import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { MarketInterestPoint, TrendingProduct } from '../types';

const SERIES_COLORS = [
  '#f59e0b', // Amber
  '#10b981', // Emerald
  '#38bdf8', // Sky
  '#a78bfa', // Violet
  '#fb7185', // Rose
];

export function buildFallback30DaySeries(product: TrendingProduct): MarketInterestPoint[] {
  const levelRanges: Record<string, [number, number]> = {
    'Cao': [44, 74],
    'Rất cao': [52, 88],
    'Đột biến': [46, 97],
  };
  const [minFloor, maxCap] = levelRanges[product.marketInterestLevel] || [45, 80];

  const checkpoints =
    Array.isArray(product.interestTrajectory) && product.interestTrajectory.length >= 3
      ? product.interestTrajectory.map((n) => Math.max(10, Math.min(100, Math.round(Number(n) || minFloor))))
      : [
          minFloor,
          Math.round(minFloor + (maxCap - minFloor) * 0.2),
          Math.round(minFloor + (maxCap - minFloor) * 0.4),
          Math.round(minFloor + (maxCap - minFloor) * 0.6),
          Math.round(minFloor + (maxCap - minFloor) * 0.78),
          Math.round(minFloor + (maxCap - minFloor) * 0.91),
          maxCap,
        ];

  const seedStr = `${product.id || ''}_${product.name || ''}`;
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) % 997;
  }

  const totalDays = 30;
  const now = new Date();
  const points: MarketInterestPoint[] = [];

  for (let dayIdx = 0; dayIdx < totalDays; dayIdx++) {
    const t = dayIdx / (totalDays - 1);
    const scaled = t * (checkpoints.length - 1);
    const lo = Math.floor(scaled);
    const hi = Math.min(checkpoints.length - 1, lo + 1);
    const frac = scaled - lo;
    const smoothFrac = (1 - Math.cos(frac * Math.PI)) / 2;
    const baseVal = checkpoints[lo] + (checkpoints[hi] - checkpoints[lo]) * smoothFrac;
    const wave = Math.sin((dayIdx + seed) * 0.85) * 2.1;
    const clamped = Math.max(8, Math.min(100, Math.round(baseVal + wave)));

    const d = new Date(now);
    d.setDate(now.getDate() - (totalDays - 1 - dayIdx));
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');

    points.push({
      date: `${yyyy}-${mm}-${dd}`,
      dayLabel: `${dd}/${mm}`,
      interestIndex: clamped,
    });
  }

  return points;
}

interface MarketInterestTrendChartProps {
  products: TrendingProduct[];
  highlightedProductId?: string | null;
  onHighlightProduct?: (productId: string | null) => void;
}

interface ChartDatum {
  date: string;
  dayLabel: string;
  [seriesKey: string]: string | number;
}

export const MarketInterestTrendChart: React.FC<MarketInterestTrendChartProps> = ({
  products,
  highlightedProductId,
  onHighlightProduct,
}) => {
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const visibleProducts = useMemo(() => products.slice(0, 5), [products]);

  const seriesMeta = useMemo(() => {
    return visibleProducts.map((prod, idx) => {
      const id = prod.id || `trend_${idx}`;
      const points =
        Array.isArray(prod.interestTrend30d) && prod.interestTrend30d.length >= 2
          ? prod.interestTrend30d
          : buildFallback30DaySeries(prod);
      const latestVal = points[points.length - 1]?.interestIndex ?? 0;
      const startVal = points[0]?.interestIndex ?? 0;
      const delta = latestVal - startVal;
      return {
        id,
        key: `p_${idx}`,
        name: prod.name,
        level: prod.marketInterestLevel || 'Cao',
        color: SERIES_COLORS[idx % SERIES_COLORS.length],
        points,
        latestVal,
        delta,
      };
    });
  }, [visibleProducts]);

  const chartData = useMemo<ChartDatum[]>(() => {
    if (seriesMeta.length === 0) return [];
    const basePoints = seriesMeta[0].points;
    return basePoints.map((pt, dayIdx) => {
      const row: ChartDatum = {
        date: pt.date,
        dayLabel: pt.dayLabel,
      };
      for (const s of seriesMeta) {
        const match = s.points[dayIdx];
        row[s.key] = match ? match.interestIndex : 0;
      }
      return row;
    });
  }, [seriesMeta]);

  const activeFocusId = highlightedProductId ?? focusedId;

  const leader = useMemo(() => {
    if (seriesMeta.length === 0) return null;
    return [...seriesMeta].sort((a, b) => b.latestVal - a.latestVal)[0];
  }, [seriesMeta]);

  const dateWindowLabel = useMemo(() => {
    if (chartData.length === 0) return '30 ngày gần nhất';
    return `${chartData[0].dayLabel} – ${chartData[chartData.length - 1].dayLabel}`;
  }, [chartData]);

  if (seriesMeta.length === 0 || chartData.length === 0) {
    return null;
  }

  return (
    <div className="bg-zinc-950/90 border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-xs font-bold text-white tracking-wide">
            <TrendingUp className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Biểu đồ xu hướng mức độ quan tâm (30 ngày gần nhất)</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
            <span>Khung thời gian: {dateWindowLabel}</span>
            <span aria-hidden="true">·</span>
            <span>Thang chỉ số tương đối: 0–100</span>
            {leader && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300 font-medium truncate max-w-[260px]">
                  Cao nhất cuối kỳ: {leader.name} ({leader.latestVal}/100)
                </span>
              </>
            )}
          </div>
        </div>

        {focusedId && (
          <button
            type="button"
            onClick={() => {
              setFocusedId(null);
              onHighlightProduct?.(null);
            }}
            className="self-start px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-medium text-slate-200 transition-colors cursor-pointer border border-white/10 whitespace-nowrap"
          >
            Hiện tất cả ({seriesMeta.length})
          </button>
        )}
      </div>

      {/* Interactive series focus controls */}
      <div className="flex flex-wrap items-center gap-1.5">
        {seriesMeta.map((s) => {
          const isFocused = activeFocusId === s.id;
          const isDimmed = activeFocusId !== null && !isFocused;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                const next = focusedId === s.id ? null : s.id;
                setFocusedId(next);
                onHighlightProduct?.(next);
              }}
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] transition-all cursor-pointer border text-left max-w-[230px] ${
                isFocused
                  ? 'bg-white/10 border-white/25 text-white font-semibold'
                  : isDimmed
                  ? 'bg-transparent border-white/5 text-slate-500 hover:text-slate-300'
                  : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.07] hover:text-white'
              }`}
              title={`${s.name} — Mức quan tâm: ${s.level} (${s.latestVal}/100)`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: s.color, opacity: isDimmed ? 0.35 : 1 }}
              />
              <span className="truncate">{s.name}</span>
              <span className="text-[10px] font-mono text-slate-400 shrink-0 tabular-nums">
                {s.latestVal}
                <span className={s.delta >= 0 ? ' text-emerald-400' : ' text-rose-400'}>
                  {' '}({s.delta >= 0 ? `+${s.delta}` : s.delta})
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Recharts 30-Day Time-Series Line Chart */}
      <div className="w-full h-[240px] sm:h-[260px] min-w-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <LineChart data={chartData} margin={{ top: 10, right: 16, left: -18, bottom: 2 }}>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="dayLabel"
              tick={{ fill: '#94a3b8', fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
              interval={4}
              minTickGap={16}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tick={{ fill: '#94a3b8', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
            />
            <ReferenceLine
              y={60}
              stroke="rgba(148,163,184,0.22)"
              strokeDasharray="4 4"
              label={{ value: 'Cao', position: 'insideTopRight', fill: '#64748b', fontSize: 9 }}
            />
            <ReferenceLine
              y={78}
              stroke="rgba(245,158,11,0.28)"
              strokeDasharray="4 4"
              label={{ value: 'Rất cao', position: 'insideTopRight', fill: '#d97706', fontSize: 9 }}
            />
            <ReferenceLine
              y={90}
              stroke="rgba(251,113,133,0.32)"
              strokeDasharray="4 4"
              label={{ value: 'Đột biến', position: 'insideTopRight', fill: '#fb7185', fontSize: 9 }}
            />
            <Tooltip
              cursor={{ stroke: 'rgba(255,255,255,0.18)', strokeWidth: 1 }}
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null;
                const row = payload[0]?.payload as ChartDatum | undefined;
                if (!row) return null;
                const sorted = [...payload].sort((a, b) => Number(b.value || 0) - Number(a.value || 0));
                return (
                  <div className="bg-[#0b0b0e]/95 border border-white/15 rounded-xl p-3 shadow-2xl text-[11px] space-y-2 max-w-[290px]">
                    <div className="font-mono font-semibold text-slate-200 border-b border-white/10 pb-1">
                      Ngày {row.date}
                    </div>
                    <div className="space-y-1.5">
                      {sorted.map((entry) => {
                        const meta = seriesMeta.find((s) => s.key === entry.dataKey);
                        if (!meta) return null;
                        return (
                          <div key={meta.key} className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: meta.color }}
                              />
                              <span className="text-slate-200 truncate">{meta.name}</span>
                            </div>
                            <span className="font-mono font-bold text-white tabular-nums shrink-0">
                              {entry.value}/100
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              }}
            />
            {seriesMeta.map((s) => {
              const isFocused = activeFocusId === s.id;
              const isDimmed = activeFocusId !== null && !isFocused;
              return (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.name}
                  stroke={s.color}
                  strokeWidth={isFocused ? 3 : 2}
                  strokeOpacity={isDimmed ? 0.22 : 0.95}
                  dot={false}
                  activeDot={{ r: 4.5, strokeWidth: 0, fill: s.color }}
                  isAnimationActive={false}
                />
              );
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <p className="text-[10px] text-slate-500 leading-relaxed">
        Đường xu hướng phản ánh chỉ số mức độ quan tâm ước tính tương đối (0–100) do AI mô hình hóa cho từng chủ đề trong 30 ngày gần nhất — dùng để tham khảo thời điểm lên nội dung, không phải doanh số hay lượt mua thực tế.
      </p>
    </div>
  );
};
