import React from 'react';
import { Calendar } from 'lucide-react';
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  startOfYear,
  endOfYear,
  subDays,
} from 'date-fns';

export interface DateRange {
  start: string;
  end: string;
}

interface DateRangeFilterProps {
  dateRange: DateRange;
  onChange: (range: DateRange) => void;
  includeYear?: boolean;
  includeAllTime?: boolean;
  includeThirtyDays?: boolean;
  extraActions?: React.ReactNode;
}

/** Reusable date-range selector with quick period presets. */
export default function DateRangeFilter({
  dateRange,
  onChange,
  includeYear = false,
  includeAllTime = true,
  includeThirtyDays = true,
  extraActions,
}: DateRangeFilterProps) {
  const now = new Date();
  const todayStr = format(now, 'yyyy-MM-dd');

  const presets: { label: string; range: DateRange }[] = [
    {
      label: 'Hoje',
      range: { start: todayStr, end: todayStr },
    },
    {
      label: 'Esta Semana',
      range: {
        start: format(startOfWeek(now, { weekStartsOn: 0 }), 'yyyy-MM-dd'),
        end: format(endOfWeek(now, { weekStartsOn: 0 }), 'yyyy-MM-dd'),
      },
    },
    {
      label: 'Este Mês',
      range: {
        start: format(startOfMonth(now), 'yyyy-MM-dd'),
        end: format(endOfMonth(now), 'yyyy-MM-dd'),
      },
    },
  ];

  if (includeThirtyDays) {
    presets.push({
      label: 'Últimos 30 Dias',
      range: {
        start: format(subDays(now, 30), 'yyyy-MM-dd'),
        end: todayStr,
      },
    });
  }

  if (includeYear) {
    presets.push({
      label: 'Este Ano',
      range: {
        start: format(startOfYear(now), 'yyyy-MM-dd'),
        end: format(endOfYear(now), 'yyyy-MM-dd'),
      },
    });
  }

  if (includeAllTime) {
    presets.push({
      label: 'Tempo Total',
      range: {
        start: '2000-01-01',
        end: todayStr,
      },
    });
  }

  const handleStartChange = (newStart: string) => {
    if (!newStart) return;
    onChange({
      start: newStart,
      end: newStart > dateRange.end ? newStart : dateRange.end,
    });
  };

  const handleEndChange = (newEnd: string) => {
    if (!newEnd) return;
    onChange({
      start: newEnd < dateRange.start ? newEnd : dateRange.start,
      end: newEnd,
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {presets.map((preset) => {
          const isActive =
            dateRange.start === preset.range.start &&
            dateRange.end === preset.range.end;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => onChange(preset.range)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                isActive
                  ? 'bg-orange-600 text-white shadow-sm'
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3 bg-white p-2 rounded-2xl shadow-sm border border-orange-100">
        <div className="flex items-center gap-2 px-3 py-2 bg-orange-50 rounded-xl border border-orange-100">
          <Calendar className="w-4 h-4 text-orange-600" />
          <input
            type="date"
            value={dateRange.start}
            onChange={(e) => handleStartChange(e.target.value)}
            className="bg-transparent border-none text-sm font-bold text-orange-900 focus:ring-0 p-0 outline-none"
          />
        </div>
        <span className="text-gray-400 font-bold text-sm">até</span>
        <div className="flex items-center gap-2 px-3 py-2 bg-orange-50 rounded-xl border border-orange-100">
          <Calendar className="w-4 h-4 text-orange-600" />
          <input
            type="date"
            value={dateRange.end}
            onChange={(e) => handleEndChange(e.target.value)}
            className="bg-transparent border-none text-sm font-bold text-orange-900 focus:ring-0 p-0 outline-none"
          />
        </div>
        {extraActions}
      </div>
    </div>
  );
}
