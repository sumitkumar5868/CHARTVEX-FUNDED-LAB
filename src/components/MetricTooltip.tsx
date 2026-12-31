import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { METRIC_EDUCATION } from '../data/education';

interface MetricTooltipProps {
  metricId: keyof typeof METRIC_EDUCATION;
  size?: 'sm' | 'md';
}

export const MetricTooltip: React.FC<MetricTooltipProps> = ({ metricId, size = 'sm' }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);
  const info = METRIC_EDUCATION[metricId];

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!info) return null;

  return (
    <span ref={containerRef} className="relative inline-flex items-center align-middle ml-1">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={`Explain ${info.title}`}
        className="text-[#6b7280] dark:text-[#8b96a7] hover:text-[#111827] dark:hover:text-[#f1f5f9] transition-colors cursor-pointer"
      >
        <HelpCircle className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={info.title}
          className="fixed inset-x-4 bottom-4 sm:inset-auto sm:fixed sm:bottom-6 sm:right-6 z-50 w-auto sm:w-[360px] rounded-lg border border-[#e2e5ea] dark:border-[#252d3a] bg-white dark:bg-[#131820] shadow-xl p-4 text-left animate-panel"
        >
          <div className="flex items-start justify-between gap-3 mb-2">
            <h4 className="text-sm font-semibold text-[#111827] dark:text-[#f1f5f9]">
              {info.title}
            </h4>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close explanation"
              className="text-[#6b7280] hover:text-[#111827] dark:hover:text-[#f1f5f9] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[13px] leading-relaxed text-[#4b5563] dark:text-[#cbd5e1] mb-2">
            {info.short}
          </p>
          {info.formula && (
            <div className="font-mono text-[12px] text-[#111827] dark:text-[#f1f5f9] bg-[#f7f8fa] dark:bg-[#0c0f14] border border-[#e2e5ea] dark:border-[#252d3a] rounded px-2.5 py-1.5 mb-2">
              {info.formula}
            </div>
          )}
          <p className="text-[12.5px] leading-relaxed text-[#5b6472] dark:text-[#8b96a7]">
            {info.interpretation}
          </p>
        </div>
      )}
    </span>
  );
};
