import React, { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  CheckSquare,
  Compass,
  Copy,
  FileCheck2,
  Landmark,
  MapPin,
  ShieldAlert,
  Sparkles,
  Square,
  Users,
} from 'lucide-react';
import { ReviewReport } from '../types';

interface RealEstateAnalysisCardProps {
  review: ReviewReport;
}

export const RealEstateAnalysisCard: React.FC<RealEstateAnalysisCardProps> = ({ review }) => {
  const [activeSubTab, setActiveSubTab] = useState<'architecture' | 'appraisal'>('architecture');
  const [copiedDossier, setCopiedDossier] = useState(false);
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setActiveSubTab('architecture');
    setCheckedItems({});
    setCopiedDossier(false);
  }, [review.id]);

  const re = review.realEstateAnalysis;
  if (!re) return null;

  const propertyTypeLabel =
    re.propertyType === 'PENTHOUSE_DUPLEX'
      ? 'Penthouse / Duplex'
      : re.propertyType === 'VILLA_TOWNHOUSE'
        ? 'Biệt Thự / Nhà Phố'
        : re.propertyType === 'LAND_COMMERCIAL'
          ? 'Shophouse / Đất Nền'
          : re.propertyType === 'RESORT_HOSPITALITY'
            ? 'BĐS Nghỉ Dưỡng'
            : 'Căn Hộ Cao Cấp';

  const metrics = [
    { label: 'Diện tích thực tế', value: re.keyMetrics?.areaSqm || 'Chưa hiển thị trong video' },
    { label: 'Mức giá chào', value: re.keyMetrics?.listedPrice || 'Chưa hiển thị trong video' },
    { label: 'Đơn giá / m²', value: re.keyMetrics?.pricePerSqm || 'Chưa hiển thị trong video' },
    { label: 'Cấu trúc / Phòng', value: re.keyMetrics?.bedroomsOrConfig || 'Chưa hiển thị trong video' },
    { label: 'Pháp lý ghi nhận', value: re.keyMetrics?.legalStatus || 'Cần kiểm tra hồ sơ gốc' },
    { label: 'Hướng & Tầm nhìn', value: re.keyMetrics?.facingOrView || 'Chưa hiển thị trong video' },
  ];

  const toggleChecklistItem = (index: number) => {
    setCheckedItems((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  const handleCopyFullDossier = () => {
    const sections = [
      `# ${review.productName}`,
      `Phân khúc: ${re.segmentLabelVi || propertyTypeLabel} · Loại hình: ${propertyTypeLabel}`,
      re.projectOrDeveloper ? `Dự án / Chủ đầu tư: ${re.projectOrDeveloper}` : '',
      re.locationSummary ? `Vị trí / Tầm nhìn: ${re.locationSummary}` : '',
      `\n## Thông Số Cốt Lõi\n${metrics.map((m) => `- ${m.label}: ${m.value}`).join('\n')}`,
      `\n## Tóm Tắt Thẩm Định\n${review.summary}`,
      re.architecturalHighlights?.length
        ? `\n## Điểm Đắt Giá Về Kiến Trúc & Không Gian\n${re.architecturalHighlights.map((item) => `- ${item}`).join('\n')}`
        : '',
      re.interiorAndFinishingObserved?.length
        ? `\n## Chất Liệu & Hoàn Thiện Quan Sát\n${re.interiorAndFinishingObserved.map((item) => `- ${item}`).join('\n')}`
        : '',
      re.surroundingAmenities?.length
        ? `\n## Tiện Ích & Hạ Tầng Kết Nối\n${re.surroundingAmenities.map((item) => `- ${item}`).join('\n')}`
        : '',
      re.investmentAndLivabilityPros?.length
        ? `\n## Giá Trị An Cư & Khai Thác Dài Hạn\n${re.investmentAndLivabilityPros.map((item) => `- ${item}`).join('\n')}`
        : '',
      re.dueDiligenceRisks?.length
        ? `\n## Đầu Mục Cần Thẩm Định Thêm (Due Diligence)\n${re.dueDiligenceRisks.map((item) => `- ${item}`).join('\n')}`
        : '',
      re.buyerPersonaFit ? `\n## Chân Dung Chủ Nhân Phù Hợp\n${re.buyerPersonaFit}` : '',
      re.inspectionChecklist?.length
        ? `\n## Checklist Đi Xem Nhà Thực Địa\n${re.inspectionChecklist.map((item, idx) => `${idx + 1}. [ ] ${item}`).join('\n')}`
        : '',
      review.detailedReview ? `\n## Bài Review Chi Tiết\n${review.detailedReview}` : '',
      `\n---\n${re.realEstateDisclaimer || 'Thông tin thẩm định dựa trên hình ảnh thực tế quan sát được trong video; người mua cần đối chiếu hồ sơ pháp lý và hiện trạng trực tiếp trước khi giao dịch.'}`,
    ]
      .filter(Boolean)
      .join('\n');

    navigator.clipboard.writeText(sections);
    setCopiedDossier(true);
    setTimeout(() => setCopiedDossier(false), 2000);
  };

  return (
    <div
      id="realestate-intelligence-card"
      className="p-4 sm:p-5 rounded-2xl bg-[#0c0f15] border border-white/10 space-y-4"
    >
      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="space-y-1 text-left">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-semibold text-amber-300 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              Hồ Sơ Thẩm Định Bất Động Sản
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-200 font-medium">{re.segmentLabelVi || propertyTypeLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400">{propertyTypeLabel}</span>
          </div>

          {(re.projectOrDeveloper || re.locationSummary) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
              {re.projectOrDeveloper && (
                <span className="flex items-center gap-1.5 text-slate-300">
                  <Landmark className="w-3.5 h-3.5 text-amber-300/80 shrink-0" />
                  {re.projectOrDeveloper}
                </span>
              )}
              {re.locationSummary && (
                <span className="flex items-center gap-1.5 text-slate-400">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400/80 shrink-0" />
                  {re.locationSummary}
                </span>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleCopyFullDossier}
          className="px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 text-xs font-medium border border-amber-500/25 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          {copiedDossier ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              Đã sao chép hồ sơ
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 shrink-0" />
              Sao chép hồ sơ BĐS
            </>
          )}
        </button>
      </div>

      {/* Interactive View Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3">
        <button
          type="button"
          onClick={() => setActiveSubTab('architecture')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 border ${
            activeSubTab === 'architecture'
              ? 'bg-amber-500/15 text-amber-200 border-amber-500/35'
              : 'bg-white/[0.03] text-slate-400 border-white/10 hover:text-slate-200'
          }`}
        >
          <Compass className="w-3.5 h-3.5 shrink-0" />
          Tổng quan & Kiến trúc
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('appraisal')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 border ${
            activeSubTab === 'appraisal'
              ? 'bg-amber-500/15 text-amber-200 border-amber-500/35'
              : 'bg-white/[0.03] text-slate-400 border-white/10 hover:text-slate-200'
          }`}
        >
          <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
          Pháp lý & Checklist xem nhà
        </button>
      </div>

      {activeSubTab === 'architecture' ? (
        <div className="space-y-4">
          {/* 6-Metric Architectural Specification Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {metrics.map((metric) => (
              <div
                key={metric.label}
                className="p-3 rounded-xl bg-white/[0.025] border border-white/10 space-y-1 text-left"
              >
                <div className="text-[11px] font-medium text-slate-400">{metric.label}</div>
                <div className="text-xs sm:text-sm font-semibold text-slate-100 tabular-nums leading-snug">
                  {metric.value}
                </div>
              </div>
            ))}
          </div>

          {/* Architectural Highlights + Interior Finishing */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/10 space-y-2.5 text-left">
              <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                Kiến Trúc, Bố Cục & Ánh Sáng
              </div>
              <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                {(re.architecturalHighlights || []).map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-amber-400 font-semibold tabular-nums shrink-0">{String(idx + 1).padStart(2, '0')}.</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/10 space-y-2.5 text-left">
              <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                Vật Liệu & Hoàn Thiện Quan Sát
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                {(re.interiorAndFinishingObserved || []).map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-slate-500 shrink-0">·</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Surrounding Amenities & Buyer Persona */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {re.surroundingAmenities && re.surroundingAmenities.length > 0 && (
              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/10 space-y-2 text-left">
                <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  Tiện Ích & Hạ Tầng Kết Nối
                </div>
                <ul className="space-y-1 text-xs text-slate-300 leading-relaxed">
                  {re.surroundingAmenities.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-emerald-400 shrink-0">·</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/10 space-y-2 text-left">
              <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                Chân Dung Chủ Nhân Phù Hợp
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{re.buyerPersonaFit}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Investment & Livability Pros vs Due Diligence Risks */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/10 space-y-2 text-left">
              <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                Giá Trị An Cư & Khai Thác
              </div>
              <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                {(re.investmentAndLivabilityPros || []).map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-emerald-400 shrink-0">+</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/10 space-y-2 text-left">
              <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                Điểm Cần Thẩm Định Kỹ (Due Diligence)
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                {(re.dueDiligenceRisks || []).map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-amber-400 shrink-0">!</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Interactive Field Inspection Checklist */}
          <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/10 space-y-2.5 text-left">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                <FileCheck2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                Checklist Kiểm Tra Khi Đi Xem Nhà Thực Địa
              </div>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {Object.values(checkedItems).filter(Boolean).length}/{(re.inspectionChecklist || []).length} đã kiểm
              </span>
            </div>
            <div className="space-y-1.5">
              {(re.inspectionChecklist || []).map((item, idx) => {
                const isDone = Boolean(checkedItems[idx]);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleChecklistItem(idx)}
                    className={`w-full flex items-start gap-2.5 p-2 rounded-lg text-left text-xs transition-colors cursor-pointer border ${
                      isDone
                        ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
                        : 'bg-white/[0.015] border-white/5 text-slate-300 hover:bg-white/[0.04]'
                    }`}
                  >
                    {isDone ? (
                      <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    )}
                    <span className={isDone ? 'line-through opacity-80' : ''}>{item}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Disclaimer Footer */}
      <div className="pt-2 border-t border-white/10 text-[11px] text-slate-400 leading-relaxed text-left">
        {re.realEstateDisclaimer}
      </div>
    </div>
  );
};
