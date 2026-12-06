import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FileCheck2,
  MapPin,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Siren,
} from 'lucide-react';
import { ReviewReport } from '../types';

interface CivicAnalysisCardProps {
  review: ReviewReport;
}

export const CivicAnalysisCard: React.FC<CivicAnalysisCardProps> = ({ review }) => {
  const [activeSubTab, setActiveSubTab] = useState<'dossier' | 'petition'>('dossier');
  const [copiedArticle, setCopiedArticle] = useState(false);
  const [copiedPetition, setCopiedPetition] = useState(false);

  useEffect(() => {
    setActiveSubTab('dossier');
    setCopiedArticle(false);
    setCopiedPetition(false);
  }, [review.id]);

  const civic = review.civicAnalysis;
  if (!civic) return null;

  const domainLabel =
    civic.domainType === 'PUBLIC_ORDER'
      ? 'An Ninh Trật Tự & Đô Thị'
      : civic.domainType === 'MIXED'
        ? 'Giao Thông & ANTT Xã Hội'
        : 'Trật Tự An Toàn Giao Thông';

  const severity = (civic.severityLevel || 'MODERATE').toUpperCase();
  const severityMeta =
    severity === 'CRITICAL'
      ? {
          textClass: 'text-rose-300 border-rose-500/35 bg-rose-500/10',
          icon: <Siren className="w-3.5 h-3.5 text-rose-400 shrink-0" />,
          label: civic.severityLabelVi || 'Mức Độ Nghiêm Trọng / Nguy Cơ Tai Nạn Cao',
        }
      : severity === 'HIGH'
        ? {
            textClass: 'text-amber-300 border-amber-500/35 bg-amber-500/10',
            icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />,
            label: civic.severityLabelVi || 'Cần Chấn Chỉnh Kịp Thời',
          }
        : severity === 'ADVISORY'
          ? {
              textClass: 'text-sky-300 border-sky-500/35 bg-sky-500/10',
              icon: <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />,
              label: civic.severityLabelVi || 'Nhắc Nhở Ý Thức Cộng Đồng',
            }
          : {
              textClass: 'text-amber-200 border-amber-400/30 bg-amber-500/10',
              icon: <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />,
              label: civic.severityLabelVi || 'Cần Xác Minh & Nhắc Nhở',
            };

  const handleCopyFullArticle = () => {
    const sections = [
      `# ${review.productName}`,
      `Chuyên mục: ${review.category} · Lĩnh vực: ${domainLabel} · Mức độ: ${severityMeta.label}`,
      civic.incidentCategory ? `Nhóm hành vi: ${civic.incidentCategory}` : '',
      civic.observedPlateOrId ? `Phương tiện / Nhận diện: ${civic.observedPlateOrId}` : '',
      civic.locationContext ? `Địa điểm / Thời điểm: ${civic.locationContext}` : '',
      `\n## Tóm Tắt Sự Việc\n${review.summary}`,
      civic.observedBehaviorFacts?.length
        ? `\n## Diễn Biến Khách Quan Ghi Nhận Từ Video\n${civic.observedBehaviorFacts.map((f) => `- ${f}`).join('\n')}`
        : '',
      civic.legalReferences?.length
        ? `\n## Đối Chiếu Quy Định Pháp Luật (Tham Khảo)\n${civic.legalReferences
            .map(
              (ref) =>
                `- **${ref.articleOrClause}**: ${ref.summary}${ref.estimatedPenaltyRange ? ` (Mức tham khảo: ${ref.estimatedPenaltyRange})` : ''}`
            )
            .join('\n')}`
        : '',
      civic.safetyRisksAndImpact?.length
        ? `\n## Nguy Cơ & Hệ Lụy Cộng Đồng\n${civic.safetyRisksAndImpact.map((r) => `- ${r}`).join('\n')}`
        : '',
      civic.reportingChannels?.length
        ? `\n## Kênh Tiếp Nhận Phản Ánh Chính Thống\n${civic.reportingChannels.map((c) => `- ${c}`).join('\n')}`
        : '',
      review.detailedReview ? `\n## Bài Phản Ánh Chi Tiết\n${review.detailedReview}` : '',
      civic.citizenPetitionDraft ? `\n## Mẫu Nội Dung Phản Ánh Hiện Trường\n${civic.citizenPetitionDraft}` : '',
      `\n---\n${civic.civicDisclaimer || 'Nội dung phản ánh dựa trên hình ảnh quan sát thực tế nhằm nâng cao ý thức giao thông và trật tự cộng đồng; kết luận xử lý thuộc thẩm quyền cơ quan chức năng.'}`,
    ]
      .filter(Boolean)
      .join('\n');

    navigator.clipboard.writeText(sections);
    setCopiedArticle(true);
    setTimeout(() => setCopiedArticle(false), 2000);
  };

  const handleCopyPetition = () => {
    if (!civic.citizenPetitionDraft) return;
    navigator.clipboard.writeText(civic.citizenPetitionDraft);
    setCopiedPetition(true);
    setTimeout(() => setCopiedPetition(false), 2000);
  };

  return (
    <div
      id="civic-intelligence-card"
      className="p-4 sm:p-5 rounded-2xl bg-[#0c0f15] border border-white/10 space-y-4"
    >
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="space-y-1.5 text-left">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-semibold text-amber-300 flex items-center gap-1.5">
              <Siren className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              Hồ Sơ Phản Ánh Hiện Trường
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-300">{domainLabel}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${severityMeta.textClass}`}
            >
              {severityMeta.icon}
              <span>{severityMeta.label}</span>
            </span>
            <span className="text-xs text-slate-300 font-medium">{civic.incidentCategory}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyFullArticle}
          className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 self-start sm:self-center whitespace-nowrap"
        >
          {copiedArticle ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" strokeWidth={2.5} />
              <span className="text-emerald-300">Đã chép hồ sơ phản ánh!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-amber-400" />
              <span>Sao chép bài phản ánh</span>
            </>
          )}
        </button>
      </div>

      {/* Interactive View Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-black/40 border border-white/10 w-fit">
        <button
          type="button"
          onClick={() => setActiveSubTab('dossier')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
            activeSubTab === 'dossier'
              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <Scale className="w-3.5 h-3.5 shrink-0" />
          <span>Hiện trường &amp; Quy định</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('petition')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
            activeSubTab === 'petition'
              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
          <span>Mẫu đơn gửi VNeID / CSGT</span>
        </button>
      </div>

      {activeSubTab === 'dossier' ? (
        <div className="space-y-4 text-left">
          {/* Scene Key Metadata Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-white/[0.02] border border-white/10 space-y-0.5">
              <span className="text-[11px] font-medium text-slate-400 block">Nhóm hành vi ghi nhận</span>
              <p className="text-xs font-semibold text-white">{civic.incidentCategory || 'Chưa phân loại'}</p>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.02] border border-white/10 space-y-0.5">
              <span className="text-[11px] font-medium text-slate-400 block">Biển kiểm soát / Phương tiện</span>
              <p className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                {civic.observedPlateOrId || 'Chưa đọc rõ trên khung hình'}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.02] border border-white/10 space-y-0.5">
              <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                Địa điểm / Thời điểm
              </span>
              <p className="text-xs font-semibold text-slate-200 tabular-nums">
                {civic.locationContext || 'Theo ghi nhận video tải lên'}
              </p>
            </div>
          </div>

          {/* Objective Facts */}
          {civic.observedBehaviorFacts && civic.observedBehaviorFacts.length > 0 && (
            <div className="pt-2 border-t border-white/10 space-y-2">
              <h4 className="text-xs font-semibold text-slate-200">Diễn biến khách quan quan sát trực tiếp</h4>
              <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                {civic.observedBehaviorFacts.map((fact, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-[11px] text-amber-400 font-bold tabular-nums mt-0.5">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span>{fact}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Legal References */}
          {civic.legalReferences && civic.legalReferences.length > 0 && (
            <div className="pt-3 border-t border-white/10 space-y-2">
              <h4 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Đối chiếu quy định pháp luật (Tham khảo)</span>
              </h4>
              <div className="space-y-2">
                {civic.legalReferences.map((ref, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-white/[0.02] border border-white/10 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-amber-300">{ref.articleOrClause}</p>
                      <p className="text-xs text-slate-300 leading-relaxed">{ref.summary}</p>
                    </div>
                    {ref.estimatedPenaltyRange && (
                      <span className="text-[11px] font-mono text-rose-300 shrink-0 tabular-nums sm:text-right">
                        {ref.estimatedPenaltyRange}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Safety Risks & Official Reporting Channels */}
          <div className="pt-3 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-3">
            {civic.safetyRisksAndImpact && civic.safetyRisksAndImpact.length > 0 && (
              <div className="p-3 rounded-xl bg-rose-500/[0.04] border border-rose-500/20 space-y-1.5">
                <span className="text-xs font-semibold text-rose-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  Nguy cơ an toàn &amp; hệ lụy cộng đồng
                </span>
                <ul className="space-y-1 text-xs text-slate-300 leading-relaxed">
                  {civic.safetyRisksAndImpact.map((risk, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-rose-400 mt-0.5">·</span>
                      <span>{risk}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {civic.reportingChannels && civic.reportingChannels.length > 0 && (
              <div className="p-3 rounded-xl bg-emerald-500/[0.04] border border-emerald-500/20 space-y-1.5">
                <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  Kênh tiếp nhận phản ánh chính thống
                </span>
                <ul className="space-y-1 text-xs text-slate-300 leading-relaxed">
                  {civic.reportingChannels.map((ch, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-emerald-400 mt-0.5">·</span>
                      <span>{ch}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Privacy & Evidence Preservation Checklist */}
          {civic.privacyAndSafetyChecklist && civic.privacyAndSafetyChecklist.length > 0 && (
            <div className="pt-3 border-t border-white/10 space-y-1.5">
              <span className="text-xs font-semibold text-slate-300 block">
                Nguyên tắc bảo mật danh tính &amp; lưu giữ bằng chứng
              </span>
              <ul className="space-y-1 text-xs text-slate-400 leading-relaxed">
                {civic.privacyAndSafetyChecklist.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-slate-500">-</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3 text-left">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-xs text-slate-300">
              Văn bản soạn sẵn theo chuẩn hành chính. Vui lòng điền bổ sung thông tin trong dấu ngoặc vuông <span className="font-mono text-amber-300">[...]</span> trước khi gửi qua <strong>VNeID</strong>, <strong>Cổng 1022</strong> hoặc <strong>CSGT địa phương</strong>.
            </p>
            <button
              type="button"
              onClick={handleCopyPetition}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap self-start"
            >
              {copiedPetition ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" strokeWidth={2.5} />
                  <span>Đã sao chép đơn!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Sao chép đơn phản ánh</span>
                </>
              )}
            </button>
          </div>

          <pre className="p-4 rounded-xl bg-black/50 border border-white/10 text-xs text-slate-200 font-sans whitespace-pre-wrap leading-relaxed overflow-x-auto">
            {civic.citizenPetitionDraft}
          </pre>
        </div>
      )}

      {/* Civic & Legal Objectivity Disclaimer */}
      <div className="p-3 rounded-xl bg-amber-500/[0.05] border border-amber-500/20 flex items-start gap-2 text-xs text-amber-200/90 text-left">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <span className="leading-relaxed">
          {civic.civicDisclaimer ||
            'Thông tin phản ánh được tổng hợp khách quan từ dữ liệu khung hình video nhằm nâng cao ý thức giao thông và trật tự cộng đồng; việc xác minh và ra quyết định xử phạt thuộc thẩm quyền cơ quan chức năng.'}
        </span>
      </div>
    </div>
  );
};
