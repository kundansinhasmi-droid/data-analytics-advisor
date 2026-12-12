import { useMemo, useState } from 'react';
import { Check, Compass, Copy, Search, Sparkles } from 'lucide-react';
import type {
  AiAnalyticsStrategy,
  ColumnType,
  DatasetState,
  QualitySeverity,
} from '../types/analytics';
import { formatBytes, formatNumber } from '../utils/profiler';
import { OverviewCharts } from './OverviewCharts';

interface ProfileTabProps {
  dataset: DatasetState;
  aiStrategy: AiAnalyticsStrategy | null;
  onCopySuccess: (msg: string) => void;
}

const FILTER_OPTIONS: Array<'All' | ColumnType | 'Flagged'> = [
  'All',
  'Numeric',
  'Categorical',
  'Boolean',
  'DateTime',
  'Flagged',
];

const SEVERITY_TEXT_STYLES: Record<QualitySeverity, string> = {
  clean: 'text-emerald-700',
  info: 'text-sky-700',
  warning: 'text-amber-700',
  critical: 'text-rose-700',
};

const PRIORITY_STYLES: Record<'High' | 'Medium' | 'Low', string> = {
  High: 'text-rose-700',
  Medium: 'text-amber-700',
  Low: 'text-emerald-700',
};

export function ProfileTab({
  dataset,
  aiStrategy,
  onCopySuccess,
}: ProfileTabProps) {
  const { profile, rows, columns } = dataset;
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | ColumnType | 'Flagged'>(
    'All'
  );
  const [selectedColumnName, setSelectedColumnName] = useState<string>(
    profile.columnProfiles[0]?.name ?? ''
  );
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeInspectorCol = profile.columnProfiles.some(
    (c) => c.name === selectedColumnName
  )
    ? selectedColumnName
    : (profile.columnProfiles[0]?.name ?? '');

  const filteredColumns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return profile.columnProfiles.filter((col) => {
      const matchesType =
        typeFilter === 'All'
          ? true
          : typeFilter === 'Flagged'
            ? col.qualityFlag.label !== 'Clean'
            : col.type === typeFilter;
      if (!matchesType) return false;
      if (!q) return true;
      return (
        col.name.toLowerCase().includes(q) ||
        col.type.toLowerCase().includes(q) ||
        col.qualityFlag.label.toLowerCase().includes(q)
      );
    });
  }, [profile.columnProfiles, searchQuery, typeFilter]);

  const numCols = profile.columnProfiles.filter(
    (c) => c.type === 'Numeric'
  ).length;
  const catCols = profile.columnProfiles.filter(
    (c) => c.type === 'Categorical' || c.type === 'Boolean'
  ).length;
  const otherCols = profile.totalCols - numCols - catCols;

  const previewRows = rows.slice(0, 10);
  const maxPreviewCols = 60;
  const visibleCols = columns.slice(0, maxPreviewCols);
  const omittedCols = columns.length - visibleCols.length;

  const reviewedCount = profile.checklist.filter(
    (item) => checkedSteps[item.id]
  ).length;

  const handleCopySnippet = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      onCopySuccess('Python snippet copied to clipboard.');
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onCopySuccess('Unable to copy automatically — select the snippet manually.');
    }
  };

  return (
    <div className="space-y-6">
      {/* AI Domain Identification Callout */}
      {aiStrategy?.dataset_domain_summary && (
        <div className="rounded-xl bg-indigo-50/60 border border-indigo-200 p-4 flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 mt-0.5">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-indigo-700">
              Domain &amp; Process Identification
            </div>
            <p className="text-sm text-slate-800 mt-0.5 leading-relaxed">
              {aiStrategy.dataset_domain_summary}
            </p>
          </div>
        </div>
      )}

      {/* 5 KPI Overview Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-slate-50/70 rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Total Rows</div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {profile.totalRows.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-1">Observed records</div>
        </div>

        <div className="bg-slate-50/70 rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">
            Total Columns
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {profile.totalCols.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-1 truncate tabular-nums">
            {numCols} Numeric · {catCols} Categorical
            {otherCols > 0 ? ` · ${otherCols} Other` : ''}
          </div>
        </div>

        <div className="bg-slate-50/70 rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">
            Missing Cells
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {profile.totalMissingCells.toLocaleString()}
            </span>
            <span
              className={`text-xs font-mono font-semibold tabular-nums ${
                profile.missingCellsPct > 5
                  ? 'text-rose-700'
                  : profile.missingCellsPct > 0
                    ? 'text-amber-700'
                    : 'text-emerald-700'
              }`}
            >
              {profile.missingCellsPct.toFixed(1)}%
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Null, NaN, or empty
          </div>
        </div>

        <div className="bg-slate-50/70 rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">
            Duplicate Rows
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {profile.duplicateRowCount.toLocaleString()}
            </span>
            <span
              className={`text-xs font-mono font-semibold tabular-nums ${
                profile.duplicateRowCount > 0
                  ? 'text-rose-700'
                  : 'text-emerald-700'
              }`}
            >
              {profile.duplicateRowsPct.toFixed(1)}%
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1">Exact row matches</div>
        </div>

        <div className="bg-slate-50/70 rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">
            Memory Estimate
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {formatBytes(profile.memoryBytes)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            In-memory JS footprint
          </div>
        </div>
      </div>

      {/* Interactive Charts: Schema Composition + Column Distribution Inspector */}
      <OverviewCharts
        columnProfiles={profile.columnProfiles}
        selectedColumnName={activeInspectorCol}
        onSelectColumn={setSelectedColumnName}
        activeTypeFilter={typeFilter}
        onFilterByType={setTypeFilter}
      />

      {/* Section A: Column-by-Column Schema & Quality Audit */}
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
        <div className="p-4 bg-slate-50/70 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Column-by-Column Schema &amp; Quality Audit
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {profile.totalCols > 100
                ? `Showing ${filteredColumns.length} of ${profile.totalCols} columns (top 60 prioritized for AI synthesis)`
                : `Click any row to inspect its distribution chart · Showing ${filteredColumns.length} of ${profile.totalCols} columns`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Segmented Type/Flag Filter */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {FILTER_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setTypeFilter(option)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    typeFilter === option
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>

            {/* Keyword Filter Input */}
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter columns or flags..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[520px]">
          <table className="min-w-full divide-y divide-slate-200 text-left">
            <thead className="bg-slate-50 sticky top-0 z-10 text-slate-600 text-xs font-semibold">
              <tr>
                <th scope="col" className="px-5 py-3">
                  Column Name
                </th>
                <th scope="col" className="px-4 py-3">
                  Detected Type
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Missing
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Unique
                </th>
                <th scope="col" className="px-4 py-3">
                  Summary Statistics / Top Value
                </th>
                <th scope="col" className="px-5 py-3">
                  Quality Assessment
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white text-sm">
              {filteredColumns.length > 0 ? (
                filteredColumns.map((col) => {
                  const isSelected = col.name === activeInspectorCol;
                  const missingBarColor =
                    col.missingPct >= 20
                      ? 'bg-rose-500'
                      : col.missingPct > 0
                        ? 'bg-amber-500'
                        : 'bg-emerald-500';

                  return (
                    <tr
                      key={col.name}
                      onClick={() => setSelectedColumnName(col.name)}
                      className={`transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-50/50'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="px-5 py-3 font-mono font-semibold text-slate-900 text-xs sm:text-sm whitespace-nowrap">
                        {col.name}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {col.type}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="font-mono tabular-nums text-xs text-slate-800">
                          {col.missingCount.toLocaleString()}{' '}
                          <span className="text-slate-400">
                            ({col.missingPct.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="w-20 ml-auto h-1 bg-slate-100 rounded-full overflow-hidden mt-1">
                          <div
                            className={`h-full ${missingBarColor}`}
                            style={{
                              width: `${Math.min(100, col.missingPct)}%`,
                            }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap font-mono tabular-nums text-xs text-slate-700">
                        {col.uniqueCount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        {col.type === 'Numeric' && col.numericStats ? (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-700">
                            <span>
                              <span className="text-slate-400">Min</span>{' '}
                              {formatNumber(col.numericStats.min)}
                            </span>
                            <span>
                              <span className="text-slate-400">Mean</span>{' '}
                              {formatNumber(col.numericStats.mean)}
                            </span>
                            <span>
                              <span className="text-slate-400">Max</span>{' '}
                              {formatNumber(col.numericStats.max)}
                            </span>
                          </div>
                        ) : (
                          <div className="text-xs text-slate-700 flex items-center gap-1.5">
                            <span className="text-slate-400">Top:</span>
                            <span
                              className="font-mono font-medium text-slate-900 truncate max-w-[180px]"
                              title={col.topValue}
                            >
                              {col.topValue}
                            </span>
                            <span className="text-slate-400 font-mono tabular-nums">
                              ({col.topCount}×)
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <div
                          className={`text-xs font-semibold ${
                            SEVERITY_TEXT_STYLES[col.qualityFlag.severity]
                          }`}
                        >
                          {col.qualityFlag.label}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {col.qualityFlag.reason}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-8 text-center text-xs text-slate-500"
                  >
                    No columns match the current filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section B: Data Quality & Preprocessing Report */}
      <div className="border border-slate-200 rounded-xl p-5 bg-white space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Data Quality &amp; Preprocessing Report
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Actionable cleaning, imputation, encoding, and AI feature
              engineering recommendations · {profile.checklist.length} automated
              steps
            </p>
          </div>
          <span className="text-xs font-medium text-indigo-700 font-mono tabular-nums">
            {reviewedCount} of {profile.checklist.length} steps reviewed
          </span>
        </div>

        {/* AI Feature Engineering & Cleaning Recommendations */}
        {aiStrategy?.preprocessing_recommendations &&
          aiStrategy.preprocessing_recommendations.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Feature Engineering &amp; Cleaning Insights</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {aiStrategy.preprocessing_recommendations.map((step, i) => (
                  <div
                    key={`${step.step_title}-${i}`}
                    className="bg-slate-50/70 rounded-xl border border-slate-200 p-4"
                  >
                    <h4 className="text-sm font-semibold text-slate-900">
                      {step.step_title}
                    </h4>
                    {step.target_columns && step.target_columns.length > 0 && (
                      <div className="text-xs font-mono text-indigo-700 mt-1">
                        {step.target_columns.join(' · ')}
                      </div>
                    )}
                    <p className="text-xs text-slate-700 leading-relaxed mt-2">
                      {step.action_details}
                    </p>
                    <p className="text-xs text-slate-500 mt-1.5">
                      Rationale: {step.rationale}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

        {/* Deterministic Python Checklist */}
        <div className="space-y-3">
          {profile.checklist.map((item) => {
            const isChecked = !!checkedSteps[item.id];
            const isCopied = copiedId === item.id;
            return (
              <div
                key={item.id}
                className="border border-slate-200 rounded-xl p-4 bg-white flex items-start gap-3.5"
              >
                <input
                  id={`chk-${item.id}`}
                  type="checkbox"
                  checked={isChecked}
                  onChange={(e) =>
                    setCheckedSteps((prev) => ({
                      ...prev,
                      [item.id]: e.target.checked,
                    }))
                  }
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
                    <span className="font-semibold text-indigo-700">
                      {item.category}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={`font-semibold ${PRIORITY_STYLES[item.priority]}`}
                    >
                      {item.priority} Priority
                    </span>
                  </div>
                  <label
                    htmlFor={`chk-${item.id}`}
                    className={`text-sm font-semibold cursor-pointer block ${
                      isChecked
                        ? 'line-through text-slate-400'
                        : 'text-slate-900'
                    }`}
                  >
                    {item.title}
                  </label>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {item.description}
                  </p>
                  <div className="mt-2.5 bg-slate-900 text-slate-100 rounded-lg px-3 py-2 text-xs font-mono overflow-x-auto flex items-center justify-between gap-2">
                    <code className="whitespace-pre">{item.codeHint}</code>
                    <button
                      type="button"
                      onClick={() => handleCopySnippet(item.id, item.codeHint)}
                      title="Copy Python snippet"
                      className="text-slate-400 hover:text-white shrink-0 p-1 transition-colors cursor-pointer"
                    >
                      {isCopied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section C: 10-Row Sample Preview */}
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
        <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between gap-3 text-xs">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Dataset Sample Preview
            </h3>
            <p className="text-slate-500 mt-0.5 tabular-nums">
              Displaying first{' '}
              <strong className="text-slate-800">{previewRows.length}</strong>{' '}
              rows of{' '}
              <strong className="text-slate-800">
                {rows.length.toLocaleString()}
              </strong>{' '}
              total records
              {omittedCols > 0
                ? ` · showing first ${maxPreviewCols} of ${columns.length} columns`
                : ''}
            </p>
          </div>
          <span className="font-mono text-xs text-slate-400 whitespace-nowrap">
            Scroll horizontally
          </span>
        </div>

        <div className="overflow-x-auto max-h-[420px]">
          <table className="min-w-full divide-y divide-slate-200 text-left">
            <thead className="bg-slate-50 sticky top-0 z-10 text-slate-600 text-xs font-semibold">
              <tr>
                <th className="px-4 py-3 text-slate-400 font-mono w-12">#</th>
                {visibleCols.map((col) => (
                  <th
                    key={col}
                    className="px-4 py-3 whitespace-nowrap border-l border-slate-200/70"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white text-xs font-mono tabular-nums">
              {previewRows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-2.5 text-slate-400">{rIdx + 1}</td>
                  {visibleCols.map((col) => {
                    const val = row[col];
                    if (val === null || val === undefined) {
                      return (
                        <td
                          key={col}
                          className="px-4 py-2.5 whitespace-nowrap border-l border-slate-100 text-rose-600 italic"
                        >
                          null
                        </td>
                      );
                    }
                    const strVal = String(val);
                    return (
                      <td
                        key={col}
                        title={strVal}
                        className="px-4 py-2.5 whitespace-nowrap border-l border-slate-100 text-slate-700 max-w-[240px] truncate"
                      >
                        {strVal}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
