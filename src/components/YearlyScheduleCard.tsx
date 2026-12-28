import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Download, FileSpreadsheet, Pencil, RotateCcw, Sparkles, X } from 'lucide-react';
import { DEFAULT_YEARLY_SCHEDULE } from '../data/seedData';
import { getCurrentCalendarInfo } from '../lib/scheduleUtils';
import { ShareLinkButton } from './ShareLinkButton';
import type { YearlyScheduleData, YearlyScheduleMonth } from '../types/akrmna';

interface YearlyScheduleCardProps {
  data?: YearlyScheduleData;
  onSave: (next: YearlyScheduleData) => void;
  onRequireAuth?: () => boolean;
}

function cloneYearly(src?: YearlyScheduleData): YearlyScheduleData {
  const base = src && Array.isArray(src.months) && src.months.length === 12 ? src : DEFAULT_YEARLY_SCHEDULE;
  return {
    title: base.title || DEFAULT_YEARLY_SCHEDULE.title,
    months: base.months.map((m) => ({
      ...m,
      hijriEvents: [...(m.hijriEvents || [])],
      gregorianEvents: [...(m.gregorianEvents || [])],
    })),
  };
}

function seasonBadgeStyle(season: string): string {
  const s = season.trim().toLowerCase();
  if (s.includes('winter')) return 'bg-sky-100 text-sky-900 border-sky-300';
  if (s.includes('spring')) return 'bg-emerald-100 text-emerald-900 border-emerald-300';
  if (s.includes('summer')) return 'bg-amber-100 text-amber-900 border-amber-300';
  if (s.includes('fall') || s.includes('autumn')) return 'bg-orange-100 text-orange-900 border-orange-300';
  return 'bg-neutral-100 text-neutral-800 border-neutral-300';
}

export const YearlyScheduleCard: React.FC<YearlyScheduleCardProps> = ({
  data,
  onSave,
  onRequireAuth,
}) => {
  const currentCal = useMemo(() => getCurrentCalendarInfo(), []);
  const activeSchedule = useMemo(() => cloneYearly(data), [data]);

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<YearlyScheduleData>(() => cloneYearly(data));
  const [selectedEditMonth, setSelectedEditMonth] = useState<number>(currentCal.hijriMonth);

  useEffect(() => {
    if (!isEditing) {
      setDraft(cloneYearly(data));
    }
  }, [data, isEditing]);

  const startEditing = (focusMonth?: number) => {
    if (onRequireAuth && !onRequireAuth()) return;
    setDraft(cloneYearly(data));
    if (focusMonth) setSelectedEditMonth(focusMonth);
    setIsEditing(true);
  };

  const updateMonth = (monthNumber: number, updater: (m: YearlyScheduleMonth) => YearlyScheduleMonth) => {
    setDraft((prev) => ({
      ...prev,
      months: prev.months.map((m) => (m.monthNumber === monthNumber ? updater(m) : m)),
    }));
  };

  const handleSave = () => {
    const cleaned: YearlyScheduleData = {
      title: draft.title.trim() || DEFAULT_YEARLY_SCHEDULE.title,
      months: draft.months.map((m) => ({
        ...m,
        hijriName: m.hijriName.trim(),
        hijriEvents: m.hijriEvents.map((e) => e.trim()).filter(Boolean),
        hijriMidEvent: m.hijriMidEvent.trim(),
        gregorianLabel: m.gregorianLabel.trim(),
        gregorianEvents: m.gregorianEvents.map((e) => e.trim()).filter(Boolean),
        gregorianMonthlyNote: m.gregorianMonthlyNote.trim(),
        season: m.season.trim(),
      })),
    };
    onSave(cleaned);
    setIsEditing(false);
  };

  const handleResetDefault = () => {
    if (onRequireAuth && !onRequireAuth()) return;
    const fresh = cloneYearly(DEFAULT_YEARLY_SCHEDULE);
    setDraft(fresh);
    onSave(fresh);
    setIsEditing(false);
  };

  const getSeasonCanvasColors = (season: string): { bg: string; text: string; border: string } => {
    const s = season.trim().toLowerCase();
    if (s.includes('winter')) return { bg: '#E0F2FE', text: '#0C4A6E', border: '#7DD3FC' };
    if (s.includes('spring')) return { bg: '#D1FAE5', text: '#064E3B', border: '#6EE7B7' };
    if (s.includes('summer')) return { bg: '#FEF3C7', text: '#78350F', border: '#FCD34D' };
    if (s.includes('fall') || s.includes('autumn')) return { bg: '#FFEDD5', text: '#7C2D12', border: '#FDBA74' };
    return { bg: '#F3F4F6', text: '#1F2937', border: '#D1D5DB' };
  };

  const wrapCanvasText = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] => {
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    const lines: string[] = [];
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
    return lines;
  };

  const downloadYearlyPng = () => {
    const src = isEditing ? draft : activeSchedule;
    const months = src.months;
    const width = 2200;
    const height = 1140;
    const padX = 56;
    const tableX = padX;
    const tableW = width - padX * 2;
    const colW = tableW / Math.max(1, months.length);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background & outer gold border
    ctx.fillStyle = '#FDFBF7';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#C5A059';
    ctx.lineWidth = 6;
    ctx.strokeRect(20, 20, width - 40, height - 40);

    // Header Title
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#1A1610';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText(src.title || 'Yearly Schedule', padX, 88);

    // Live Dual-Calendar Badges
    ctx.font = '600 21px system-ui, -apple-system, sans-serif';
    const hijriText = `Hijri Now: ${currentCal.hijriFormatted} (Month #${currentCal.hijriMonth})`;
    const gregText = `Gregorian Now: ${currentCal.gregorianFormatted} (Month #${currentCal.gregorianMonth})`;

    const hW = ctx.measureText(hijriText).width + 32;
    ctx.fillStyle = '#D1FAE5';
    ctx.fillRect(padX, 110, hW, 42);
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, 110, hW, 42);
    ctx.fillStyle = '#064E3B';
    ctx.fillText(hijriText, padX + 16, 138);

    const gX = padX + hW + 18;
    const gW = ctx.measureText(gregText).width + 32;
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(gX, 110, gW, 42);
    ctx.strokeStyle = '#F59E0B';
    ctx.strokeRect(gX, 110, gW, 42);
    ctx.fillStyle = '#78350F';
    ctx.fillText(gregText, gX + 16, 138);

    // Right legend
    ctx.textAlign = 'right';
    ctx.fillStyle = '#6B5A38';
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('Green = Current Hijri Month   ·   Gold = Current Gregorian Month', width - padX, 138);

    // Table Rows
    const rowDefs = [
      { key: 'num', h: 96 },
      { key: 'hijriName', h: 86 },
      { key: 'hijriEvents', h: 205 },
      { key: 'hijriMid', h: 86 },
      { key: 'gregName', h: 86 },
      { key: 'gregEvents', h: 175 },
      { key: 'gregNote', h: 78 },
      { key: 'season', h: 76 },
    ] as const;

    let cursorY = 182;
    for (const r of rowDefs) {
      for (let i = 0; i < months.length; i++) {
        const m = months[i];
        const x = tableX + i * colW;
        const y = cursorY;
        const isHijriNow = m.monthNumber === currentCal.hijriMonth;
        const isGregNow = m.monthNumber === currentCal.gregorianMonth;

        // Cell fill
        let bg = '#FFFFFF';
        if (r.key === 'num') {
          if (isHijriNow && isGregNow) bg = '#059669';
          else if (isHijriNow) bg = '#059669';
          else if (isGregNow) bg = '#F59E0B';
          else bg = '#F3EAD5';
        } else if (r.key === 'hijriName') {
          bg = isHijriNow ? '#D1FAE5' : '#ECFDF5';
        } else if (r.key === 'hijriEvents') {
          bg = isHijriNow ? '#ECFDF5' : '#FFFFFF';
        } else if (r.key === 'hijriMid') {
          bg = isHijriNow ? '#D1FAE5' : '#F8F6F1';
        } else if (r.key === 'gregName') {
          bg = isGregNow ? '#FDE68A' : '#FFFBEB';
        } else if (r.key === 'gregEvents') {
          bg = isGregNow ? '#FFFBEB' : '#FFFFFF';
        } else if (r.key === 'gregNote') {
          bg = isGregNow ? '#FEF3C7' : '#F8F6F1';
        } else if (r.key === 'season') {
          bg = isGregNow ? '#FFFBEB' : '#FFFFFF';
        }

        ctx.fillStyle = bg;
        ctx.fillRect(x, y, colW, r.h);

        // Cell border
        ctx.strokeStyle = '#C5A059';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, colW, r.h);

        // Highlight side border for current months
        const isHijriRow = r.key === 'hijriName' || r.key === 'hijriEvents' || r.key === 'hijriMid';
        const isGregRow = r.key === 'gregName' || r.key === 'gregEvents' || r.key === 'gregNote' || r.key === 'season';
        if (isHijriNow && isHijriRow) {
          ctx.strokeStyle = '#10B981';
          ctx.lineWidth = 3.5;
          ctx.strokeRect(x + 1.5, y + 1.5, colW - 3, r.h - 3);
        }
        if (isGregNow && isGregRow) {
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 3.5;
          ctx.strokeRect(x + 1.5, y + 1.5, colW - 3, r.h - 3);
        }

        // Cell text
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const cx = x + colW / 2;

        if (r.key === 'num') {
          ctx.fillStyle = isHijriNow ? '#FFFFFF' : '#1A1610';
          ctx.font = 'bold 28px ui-monospace, SFMono-Regular, monospace';
          const numY = isHijriNow || isGregNow ? y + 32 : y + r.h / 2;
          ctx.fillText(String(m.monthNumber), cx, numY);
          if (isHijriNow && isGregNow) {
            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 13px system-ui, sans-serif';
            ctx.fillText('HIJRI · GREG NOW', cx, y + 68);
          } else if (isHijriNow) {
            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 14px system-ui, sans-serif';
            ctx.fillText('HIJRI NOW', cx, y + 68);
          } else if (isGregNow) {
            ctx.fillStyle = '#1A1610';
            ctx.font = 'bold 14px system-ui, sans-serif';
            ctx.fillText('GREG NOW', cx, y + 68);
          }
        } else if (r.key === 'hijriName') {
          ctx.direction = 'rtl';
          ctx.fillStyle = isHijriNow ? '#064E3B' : '#1A1610';
          ctx.font = 'bold 22px system-ui, "Segoe UI", Tahoma, Arial, sans-serif';
          const hLines = wrapCanvasText(ctx, m.hijriName || '—', colW - 18).slice(0, 2);
          const lineH = 26;
          const startY = y + r.h / 2 - ((hLines.length - 1) * lineH) / 2;
          hLines.forEach((line, li) => ctx.fillText(line, cx, startY + li * lineH));
          ctx.direction = 'ltr';
        } else if (r.key === 'hijriEvents') {
          const events = m.hijriEvents.map((e) => e.trim()).filter(Boolean);
          ctx.font = '600 17px system-ui, -apple-system, sans-serif';
          let ey = y + 26;
          if (events.length === 0) {
            ctx.fillStyle = '#9CA3AF';
            ctx.fillText('—', cx, y + r.h / 2);
          } else {
            for (const ev of events) {
              const lines = wrapCanvasText(ctx, ev, colW - 24);
              const boxH = lines.length * 21 + 12;
              if (ey + boxH > y + r.h - 6) break;
              ctx.fillStyle = isHijriNow ? '#A7F3D0' : '#ECFDF5';
              ctx.fillRect(x + 8, ey - 10, colW - 16, boxH);
              ctx.fillStyle = '#065F46';
              lines.forEach((ln, li) => {
                ctx.fillText(ln, cx, ey + 6 + li * 21);
              });
              ey += boxH + 8;
            }
          }
        } else if (r.key === 'hijriMid') {
          ctx.fillStyle = isHijriNow ? '#064E3B' : '#1A1610';
          ctx.font = isHijriNow ? 'bold 17px system-ui, sans-serif' : '600 16px system-ui, sans-serif';
          const lines = wrapCanvasText(ctx, m.hijriMidEvent || '—', colW - 16).slice(0, 2);
          const startY = y + r.h / 2 - ((lines.length - 1) * 20) / 2;
          lines.forEach((ln, li) => ctx.fillText(ln, cx, startY + li * 20));
        } else if (r.key === 'gregName') {
          ctx.fillStyle = isGregNow ? '#78350F' : '#1A1610';
          ctx.font = 'bold 21px system-ui, -apple-system, sans-serif';
          const lines = wrapCanvasText(ctx, m.gregorianLabel || '—', colW - 16).slice(0, 2);
          const startY = y + r.h / 2 - ((lines.length - 1) * 24) / 2;
          lines.forEach((ln, li) => ctx.fillText(ln, cx, startY + li * 24));
        } else if (r.key === 'gregEvents') {
          const events = m.gregorianEvents.map((e) => e.trim()).filter(Boolean);
          ctx.font = '600 17px system-ui, -apple-system, sans-serif';
          let ey = y + 26;
          if (events.length === 0) {
            ctx.fillStyle = '#9CA3AF';
            ctx.fillText('—', cx, y + r.h / 2);
          } else {
            for (const ev of events) {
              const lines = wrapCanvasText(ctx, ev, colW - 24);
              const boxH = lines.length * 21 + 12;
              if (ey + boxH > y + r.h - 6) break;
              ctx.fillStyle = isGregNow ? '#FDE68A' : '#FEF3C7';
              ctx.fillRect(x + 8, ey - 10, colW - 16, boxH);
              ctx.fillStyle = '#78350F';
              lines.forEach((ln, li) => {
                ctx.fillText(ln, cx, ey + 6 + li * 21);
              });
              ey += boxH + 8;
            }
          }
        } else if (r.key === 'gregNote') {
          ctx.fillStyle = isGregNow ? '#78350F' : '#1A1610';
          ctx.font = isGregNow ? 'bold 17px system-ui, sans-serif' : '600 16px system-ui, sans-serif';
          ctx.fillText(m.gregorianMonthlyNote || '—', cx, y + r.h / 2);
        } else if (r.key === 'season') {
          const sc = getSeasonCanvasColors(m.season);
          ctx.fillStyle = sc.bg;
          ctx.fillRect(x + 10, y + 16, colW - 20, r.h - 32);
          ctx.strokeStyle = sc.border;
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 10, y + 16, colW - 20, r.h - 32);
          ctx.fillStyle = sc.text;
          ctx.font = 'bold 16px system-ui, sans-serif';
          ctx.fillText((m.season || '—').toUpperCase(), cx, y + r.h / 2);
        }
      }
      cursorY += r.h;
    }

    // Footer
    ctx.textAlign = 'left';
    ctx.fillStyle = '#6B5A38';
    ctx.font = '500 16px system-ui, sans-serif';
    ctx.fillText('Akrmna — Yearly Schedule (Hijri & Gregorian Dual Calendar)', padX, height - 38);

    const slug = (src.title || 'yearly-schedule').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const link = document.createElement('a');
    link.download = `akrmna-${slug || 'yearly-schedule'}.png`;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const escapeCsvCell = (value: string): string => {
    const clean = value.replace(/\r?\n/g, ' | ');
    if (/[",]/.test(clean)) {
      return `"${clean.replace(/"/g, '""')}"`;
    }
    return clean;
  };

  const downloadYearlyCsv = () => {
    const src = isEditing ? draft : activeSchedule;
    const months = src.months;
    const rows: string[][] = [
      [src.title || 'Yearly Schedule', ...Array(Math.max(0, months.length - 1)).fill('')],
      months.map((m) => String(m.monthNumber)),
      months.map((m) => m.hijriName),
      months.map((m) => m.hijriEvents.filter((e) => e.trim()).join(' / ')),
      months.map((m) => m.hijriMidEvent),
      months.map((m) => m.gregorianLabel),
      months.map((m) => m.gregorianEvents.filter((e) => e.trim()).join(' / ')),
      months.map((m) => m.gregorianMonthlyNote),
      months.map((m) => m.season),
    ];

    const csvBody = '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csvBody], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const slug = (src.title || 'yearly-schedule').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const link = document.createElement('a');
    link.href = url;
    link.download = `akrmna-${slug || 'yearly-schedule'}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const currentHijriEntry = activeSchedule.months.find((m) => m.monthNumber === currentCal.hijriMonth);
  const currentGregEntry = activeSchedule.months.find((m) => m.monthNumber === currentCal.gregorianMonth);
  const focusedMonthDraft = draft.months.find((m) => m.monthNumber === selectedEditMonth) || draft.months[0];

  return (
    <div
      data-share-id="yearly-schedule"
      className="rounded-2xl border border-[#C5A059]/70 bg-[var(--ak-surface)] p-4 sm:p-5 space-y-4"
    >
      {/* Header & Live Dual-Calendar Indicator */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[var(--ak-border)] pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Calendar className="w-5 h-5 text-[#C5A059]" />
            <h2 className="font-cinzel font-bold text-lg sm:text-xl">
              {activeSchedule.title}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-400 font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Hijri Now: <strong>{currentCal.hijriFormatted}</strong> (Month #{currentCal.hijriMonth}
              {currentHijriEntry?.hijriName ? ` · ${currentHijriEntry.hijriName}` : ''})
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-950 border border-amber-400 font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Gregorian Now: <strong>{currentCal.gregorianFormatted}</strong> (Month #{currentCal.gregorianMonth}
              {currentGregEntry?.gregorianLabel ? ` · ${currentGregEntry.gregorianLabel}` : ''})
            </span>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2 text-xs">
          {!isEditing ? (
            <button
              type="button"
              onClick={() => startEditing(currentCal.hijriMonth)}
              className="ak-gold-btn px-3.5 py-2 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" /> Edit Yearly Schedule
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleSave}
                className="ak-gold-btn px-3.5 py-2 rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" /> Save Changes
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft(cloneYearly(data));
                  setIsEditing(false);
                }}
                className="px-3 py-2 rounded-lg border border-[var(--ak-border)] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Cancel
              </button>
            </>
          )}
          <button
            type="button"
            onClick={downloadYearlyPng}
            className="px-3 py-2 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#C5A059]/10"
            title="Download Yearly Schedule as a high-resolution PNG image"
          >
            <Download className="w-3.5 h-3.5" /> Download PNG
          </button>
          <button
            type="button"
            onClick={downloadYearlyCsv}
            className="px-3 py-2 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#C5A059]/10"
            title="Download Yearly Schedule as a UTF-8 CSV spreadsheet (Excel / Sheets compatible)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Download CSV
          </button>
          <button
            type="button"
            onClick={handleResetDefault}
            className="px-3 py-2 rounded-lg border border-[#C5A059] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#C5A059]/10"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Yearly Default
          </button>
          <ShareLinkButton
            section="schedule"
            tab="schedule"
            itemId="yearly-schedule"
            title={activeSchedule.title || 'Yearly Schedule'}
            label="Share Card"
            variant="gold"
          />
        </div>
      </div>

      {/* Inline Month & Title Editor Panel */}
      {isEditing && focusedMonthDraft && (
        <div className="no-print ak-gold-container rounded-xl p-4 space-y-3 text-xs text-[#1A1610]">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <label className="space-y-1 block flex-1 min-w-[200px]">
              <span className="font-bold block">Schedule Title</span>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#C5A059]"
              />
            </label>
            <label className="space-y-1 block min-w-[220px]">
              <span className="font-bold block">Select Month Column to Edit (12 → 1)</span>
              <select
                value={selectedEditMonth}
                onChange={(e) => setSelectedEditMonth(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#C5A059] font-semibold"
              >
                {draft.months.map((m) => (
                  <option key={m.monthNumber} value={m.monthNumber}>
                    #{m.monthNumber} — {m.hijriName || `Hijri ${m.monthNumber}`} / {m.gregorianLabel || `Greg ${m.monthNumber}`}
                    {m.monthNumber === currentCal.hijriMonth ? ' ★ Hijri Now' : ''}
                    {m.monthNumber === currentCal.gregorianMonth ? ' ★ Greg Now' : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="bg-white/95 rounded-xl p-3.5 border border-[#C5A059]/60 grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Hijri Half Editor */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold uppercase tracking-wider text-emerald-800 text-[11px]">
                  Hijri Month #{focusedMonthDraft.monthNumber}
                </span>
                {focusedMonthDraft.monthNumber === currentCal.hijriMonth && (
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-400 text-[10px] font-bold">
                    Current Hijri Month
                  </span>
                )}
              </div>
              <label className="space-y-1 block">
                <span className="font-semibold block">Hijri Month Name</span>
                <input
                  type="text"
                  dir="auto"
                  value={focusedMonthDraft.hijriName}
                  onChange={(e) =>
                    updateMonth(focusedMonthDraft.monthNumber, (m) => ({ ...m, hijriName: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold block">Hijri Events (one per line)</span>
                <textarea
                  rows={3}
                  value={focusedMonthDraft.hijriEvents.join('\n')}
                  onChange={(e) =>
                    updateMonth(focusedMonthDraft.monthNumber, (m) => ({
                      ...m,
                      hijriEvents: e.target.value.split('\n'),
                    }))
                  }
                  placeholder="e.g., 5-10 Pilgrimage&#10;10-16 Holiday"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold block">Hijri Mid-Month / Special Row</span>
                <input
                  type="text"
                  value={focusedMonthDraft.hijriMidEvent}
                  onChange={(e) =>
                    updateMonth(focusedMonthDraft.monthNumber, (m) => ({ ...m, hijriMidEvent: e.target.value }))
                  }
                  placeholder="e.g., 14 -15 Vacation"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                />
              </label>
            </div>

            {/* Gregorian Half Editor */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold uppercase tracking-wider text-amber-800 text-[11px]">
                  Gregorian Month #{focusedMonthDraft.monthNumber}
                </span>
                {focusedMonthDraft.monthNumber === currentCal.gregorianMonth && (
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-950 border border-amber-400 text-[10px] font-bold">
                    Current Gregorian Month
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="space-y-1 block">
                  <span className="font-semibold block">Gregorian Month Label</span>
                  <input
                    type="text"
                    value={focusedMonthDraft.gregorianLabel}
                    onChange={(e) =>
                      updateMonth(focusedMonthDraft.monthNumber, (m) => ({ ...m, gregorianLabel: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-semibold block">Season</span>
                  <input
                    type="text"
                    list="ak-yearly-season-options"
                    value={focusedMonthDraft.season}
                    onChange={(e) =>
                      updateMonth(focusedMonthDraft.monthNumber, (m) => ({ ...m, season: e.target.value }))
                    }
                    placeholder="winter / spring / summer / fall"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                  />
                  <datalist id="ak-yearly-season-options">
                    <option value="winter" />
                    <option value="spring" />
                    <option value="summer" />
                    <option value="fall" />
                  </datalist>
                </label>
              </div>
              <label className="space-y-1 block">
                <span className="font-semibold block">Gregorian Events (one per line)</span>
                <textarea
                  rows={3}
                  value={focusedMonthDraft.gregorianEvents.join('\n')}
                  onChange={(e) =>
                    updateMonth(focusedMonthDraft.monthNumber, (m) => ({
                      ...m,
                      gregorianEvents: e.target.value.split('\n'),
                    }))
                  }
                  placeholder="e.g., 26 Chrismas"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="font-semibold block">Gregorian Monthly Vacation / Note</span>
                <input
                  type="text"
                  value={focusedMonthDraft.gregorianMonthlyNote}
                  onChange={(e) =>
                    updateMonth(focusedMonthDraft.monthNumber, (m) => ({ ...m, gregorianMonthlyNote: e.target.value }))
                  }
                  placeholder="e.g., 1 Vacation"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C5A059]"
                />
              </label>
            </div>
          </div>

          <p className="text-[11px] opacity-80">
            Tip: Click any column in the table below to switch straight to editing that month. Press <strong>Save Changes</strong> to save to your profile and cloud.
          </p>
        </div>
      )}

      {/* 12 -> 1 Yearly Schedule Table */}
      <div className="overflow-x-auto rounded-xl border border-[#C5A059]/60">
        <table className="w-full min-w-[1040px] border-collapse text-center text-[11px]">
          <tbody>
            {/* Row 1: Month Numbers (12 down to 1) */}
            <tr>
              {(isEditing ? draft.months : activeSchedule.months).map((m) => {
                const isHijriNow = m.monthNumber === currentCal.hijriMonth;
                const isGregNow = m.monthNumber === currentCal.gregorianMonth;
                const isSelectedEdit = isEditing && selectedEditMonth === m.monthNumber;
                return (
                  <th
                    key={`num-${m.monthNumber}`}
                    onClick={() => (isEditing ? setSelectedEditMonth(m.monthNumber) : startEditing(m.monthNumber))}
                    title="Click to edit this month"
                    className={`border border-[#C5A059]/40 px-1.5 py-2 font-mono-num font-bold text-xs cursor-pointer transition-colors ${
                      isSelectedEdit
                        ? 'bg-[#C5A059] text-[#1A1610]'
                        : isHijriNow && isGregNow
                          ? 'bg-gradient-to-r from-emerald-500 to-amber-500 text-white'
                          : isHijriNow
                            ? 'bg-emerald-600 text-white'
                            : isGregNow
                              ? 'bg-amber-500 text-[#1A1610]'
                              : 'bg-[#C5A059]/20'
                    }`}
                  >
                    <div>{m.monthNumber}</div>
                    {isHijriNow && (
                      <div className="text-[9px] font-bold uppercase tracking-wide mt-0.5 bg-white/90 text-emerald-900 rounded px-1">
                        Hijri Now
                      </div>
                    )}
                    {isGregNow && (
                      <div className="text-[9px] font-bold uppercase tracking-wide mt-0.5 bg-white/90 text-amber-950 rounded px-1">
                        Greg Now
                      </div>
                    )}
                  </th>
                );
              })}
            </tr>

            {/* Row 2: Hijri Month Names */}
            <tr>
              {(isEditing ? draft.months : activeSchedule.months).map((m) => {
                const isHijriNow = m.monthNumber === currentCal.hijriMonth;
                return (
                  <td
                    key={`hn-${m.monthNumber}`}
                    dir="rtl"
                    onClick={() => (isEditing ? setSelectedEditMonth(m.monthNumber) : startEditing(m.monthNumber))}
                    className={`border border-[#C5A059]/40 px-1.5 py-2 font-bold text-xs cursor-pointer align-middle ${
                      isHijriNow
                        ? 'bg-emerald-100 text-emerald-950 ring-2 ring-inset ring-emerald-500'
                        : 'bg-emerald-50/40 dark:bg-emerald-950/15'
                    }`}
                  >
                    {m.hijriName || '—'}
                  </td>
                );
              })}
            </tr>

            {/* Row 3: Hijri Events */}
            <tr>
              {(isEditing ? draft.months : activeSchedule.months).map((m) => {
                const isHijriNow = m.monthNumber === currentCal.hijriMonth;
                const cleanEvents = m.hijriEvents.filter((e) => e.trim());
                return (
                  <td
                    key={`he-${m.monthNumber}`}
                    onClick={() => (isEditing ? setSelectedEditMonth(m.monthNumber) : startEditing(m.monthNumber))}
                    className={`border border-[#C5A059]/40 px-1.5 py-2 align-top cursor-pointer min-h-[54px] ${
                      isHijriNow
                        ? 'bg-emerald-50 text-emerald-950 border-x-2 border-x-emerald-500 font-semibold'
                        : ''
                    }`}
                  >
                    <div className="space-y-1 min-h-[38px]">
                      {cleanEvents.length > 0 ? (
                        cleanEvents.map((ev, idx) => (
                          <div
                            key={idx}
                            className={`rounded px-1 py-0.5 text-[10px] leading-tight ${
                              isHijriNow
                                ? 'bg-emerald-200/80 text-emerald-950'
                                : 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                            }`}
                          >
                            {ev}
                          </div>
                        ))
                      ) : (
                        <span className="opacity-30">—</span>
                      )}
                    </div>
                  </td>
                );
              })}
            </tr>

            {/* Row 4: Hijri Mid-Month / Special Row */}
            <tr>
              {(isEditing ? draft.months : activeSchedule.months).map((m) => {
                const isHijriNow = m.monthNumber === currentCal.hijriMonth;
                return (
                  <td
                    key={`hm-${m.monthNumber}`}
                    onClick={() => (isEditing ? setSelectedEditMonth(m.monthNumber) : startEditing(m.monthNumber))}
                    className={`border border-[#C5A059]/40 px-1.5 py-1.5 font-medium cursor-pointer ${
                      isHijriNow
                        ? 'bg-emerald-100/90 text-emerald-950 border-x-2 border-b-2 border-emerald-500 font-bold'
                        : 'bg-black/[0.02] dark:bg-white/[0.03]'
                    }`}
                  >
                    {m.hijriMidEvent || '—'}
                  </td>
                );
              })}
            </tr>

            {/* Row 5: Gregorian Month Names */}
            <tr>
              {(isEditing ? draft.months : activeSchedule.months).map((m) => {
                const isGregNow = m.monthNumber === currentCal.gregorianMonth;
                return (
                  <td
                    key={`gn-${m.monthNumber}`}
                    onClick={() => (isEditing ? setSelectedEditMonth(m.monthNumber) : startEditing(m.monthNumber))}
                    className={`border border-[#C5A059]/40 px-1.5 py-2 font-bold text-xs cursor-pointer ${
                      isGregNow
                        ? 'bg-amber-200 text-amber-950 ring-2 ring-inset ring-amber-500'
                        : 'bg-amber-50/50 dark:bg-amber-950/15'
                    }`}
                  >
                    {m.gregorianLabel || '—'}
                  </td>
                );
              })}
            </tr>

            {/* Row 6: Gregorian Events */}
            <tr>
              {(isEditing ? draft.months : activeSchedule.months).map((m) => {
                const isGregNow = m.monthNumber === currentCal.gregorianMonth;
                const cleanEvents = m.gregorianEvents.filter((e) => e.trim());
                return (
                  <td
                    key={`ge-${m.monthNumber}`}
                    onClick={() => (isEditing ? setSelectedEditMonth(m.monthNumber) : startEditing(m.monthNumber))}
                    className={`border border-[#C5A059]/40 px-1.5 py-2 align-top cursor-pointer ${
                      isGregNow
                        ? 'bg-amber-50 text-amber-950 border-x-2 border-x-amber-500 font-semibold'
                        : ''
                    }`}
                  >
                    <div className="space-y-1 min-h-[28px]">
                      {cleanEvents.length > 0 ? (
                        cleanEvents.map((ev, idx) => (
                          <div
                            key={idx}
                            className={`rounded px-1 py-0.5 text-[10px] leading-tight ${
                              isGregNow
                                ? 'bg-amber-200/90 text-amber-950'
                                : 'bg-amber-500/10 text-amber-900 dark:text-amber-200'
                            }`}
                          >
                            {ev}
                          </div>
                        ))
                      ) : (
                        <span className="opacity-30">—</span>
                      )}
                    </div>
                  </td>
                );
              })}
            </tr>

            {/* Row 7: Gregorian Monthly Vacation */}
            <tr>
              {(isEditing ? draft.months : activeSchedule.months).map((m) => {
                const isGregNow = m.monthNumber === currentCal.gregorianMonth;
                return (
                  <td
                    key={`gm-${m.monthNumber}`}
                    onClick={() => (isEditing ? setSelectedEditMonth(m.monthNumber) : startEditing(m.monthNumber))}
                    className={`border border-[#C5A059]/40 px-1.5 py-1.5 font-medium cursor-pointer ${
                      isGregNow
                        ? 'bg-amber-100/90 text-amber-950 border-x-2 border-x-amber-500 font-bold'
                        : 'bg-black/[0.02] dark:bg-white/[0.03]'
                    }`}
                  >
                    {m.gregorianMonthlyNote || '—'}
                  </td>
                );
              })}
            </tr>

            {/* Row 8: Seasons */}
            <tr>
              {(isEditing ? draft.months : activeSchedule.months).map((m) => {
                const isGregNow = m.monthNumber === currentCal.gregorianMonth;
                return (
                  <td
                    key={`se-${m.monthNumber}`}
                    onClick={() => (isEditing ? setSelectedEditMonth(m.monthNumber) : startEditing(m.monthNumber))}
                    className={`border border-[#C5A059]/40 px-1 py-1.5 cursor-pointer ${
                      isGregNow ? 'border-x-2 border-b-2 border-amber-500 bg-amber-50' : ''
                    }`}
                  >
                    <span
                      className={`inline-block w-full rounded border px-1 py-0.5 text-[10px] font-bold uppercase tracking-wide ${seasonBadgeStyle(
                        m.season
                      )}`}
                    >
                      {m.season || '—'}
                    </span>
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>

      {/* Subtle Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] ak-text-muted">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-emerald-500 inline-block" /> Current Hijri Month (#{currentCal.hijriMonth})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-amber-500 inline-block" /> Current Gregorian Month (#{currentCal.gregorianMonth})
          </span>
        </div>
        <span>Click any month column to edit its events, names, vacations, or season.</span>
      </div>
    </div>
  );
};
