import { useRef, useState } from 'react';
import { FileSpreadsheet, Loader2, UploadCloud, X } from 'lucide-react';
import type { DatasetState } from '../types/analytics';
import { formatBytes } from '../utils/profiler';

interface IngestionPanelProps {
  dataset: DatasetState | null;
  isParsing: boolean;
  onFileSelected: (file: File) => void;
  onReset: () => void;
  onLoadSample: (key: 'churn' | 'retail') => void;
}

export function IngestionPanel({
  dataset,
  isParsing,
  onFileSelected,
  onReset,
  onLoadSample,
}: IngestionPanelProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = (files: FileList | null) => {
    if (files && files[0]) {
      onFileSelected(files[0]);
    }
  };

  return (
    <section className="no-print bg-white rounded-xl border border-slate-200 p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900 text-balance">
            Dataset Ingestion
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Upload a structured tabular file (.csv, .xlsx, .xls) for instant
            client-side schema inspection and AI strategy generation.
          </p>
        </div>

        {dataset && (
          <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 shrink-0">
            <FileSpreadsheet className="w-4 h-4 text-indigo-600 shrink-0" />
            <span className="font-semibold text-slate-900 truncate max-w-[200px]">
              {dataset.fileName}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="font-mono tabular-nums text-slate-600 whitespace-nowrap">
              {formatBytes(dataset.fileSizeBytes)} ·{' '}
              {dataset.profile.totalRows.toLocaleString()} ×{' '}
              {dataset.profile.totalCols}
            </span>
            <button
              type="button"
              onClick={onReset}
              title="Clear dataset"
              aria-label="Clear dataset"
              className="ml-1 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {isParsing ? (
        <div className="py-10 text-center border border-slate-200 rounded-xl bg-slate-50/50">
          <Loader2 className="w-6 h-6 text-indigo-600 animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900">
            Running Automated Data Profiling Engine...
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Detecting column types, calculating distributions, scanning
            missingness and duplicates
          </p>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragEnter={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`border-2 border-dashed rounded-xl p-8 sm:p-10 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
            isDragging
              ? 'border-indigo-600 bg-indigo-50/60'
              : 'border-slate-300 hover:border-indigo-500 hover:bg-slate-50/70'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
          <div className="mx-auto w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
            <UploadCloud className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-slate-900">
            Drag &amp; drop your dataset here, or{' '}
            <span className="text-indigo-600 underline decoration-indigo-300 underline-offset-2">
              browse files
            </span>
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            Supports Comma-Separated Values (
            <code className="font-mono text-slate-700">.csv</code>) and Microsoft
            Excel (<code className="font-mono text-slate-700">.xlsx</code>,{' '}
            <code className="font-mono text-slate-700">.xls</code>). Processed
            locally in your browser.
          </p>

          {!dataset && (
            <div
              className="mt-5 pt-4 border-t border-slate-200/80 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-500"
              onClick={(e) => e.stopPropagation()}
            >
              <span>Or start with a benchmark dataset:</span>
              <button
                type="button"
                onClick={() => onLoadSample('churn')}
                className="px-3 py-1.5 font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                Customer Churn Data
              </button>
              <button
                type="button"
                onClick={() => onLoadSample('retail')}
                className="px-3 py-1.5 font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                Retail Sales Forecasting
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
