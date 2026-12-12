import { Download, Printer, X } from 'lucide-react';
import type { AiAnalyticsStrategy, DatasetState } from '../types/analytics';
import { formatBytes, formatNumber } from '../utils/profiler';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  dataset: DatasetState;
  aiStrategy: AiAnalyticsStrategy | null;
  customGoal: string;
  onDownloadHtml: () => void;
}

export function ReportModal({
  isOpen,
  onClose,
  dataset,
  aiStrategy,
  customGoal,
  onDownloadHtml,
}: ReportModalProps) {
  if (!isOpen) return null;

  const { profile, fileName, fileSizeBytes } = dataset;
  const generatedAt = new Date().toLocaleString();

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-start justify-center p-4 sm:p-6 print-only-container"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-4xl overflow-hidden print-only-container">
        {/* Modal Toolbar (Hidden when printing) */}
        <div className="no-print px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-10">
          <div>
            <h2
              id="report-modal-title"
              className="text-sm font-semibold text-slate-900"
            >
              Executive Advisory Report Preview
            </h2>
            <p className="text-xs text-slate-500">
              {fileName} · Generated {generatedAt}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDownloadHtml}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download HTML</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save as PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close report preview"
              className="p-2 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Report Document Body */}
        <div className="p-6 sm:p-8 space-y-6 text-slate-900">
          <div className="pb-4 border-b-2 border-indigo-600 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Data Analytics Advisory Report
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Dataset: <strong className="text-slate-800">{fileName}</strong>{' '}
                ({formatBytes(fileSizeBytes)})
              </p>
            </div>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              {generatedAt}
            </div>
          </div>

          {/* 1. Overview & KPIs */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1.5">
              1. Dataset Overview &amp; Schema Profile
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                <div className="text-xs text-slate-500">Total Rows</div>
                <div className="text-base font-bold font-mono tabular-nums">
                  {profile.totalRows.toLocaleString()}
                </div>
              </div>
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                <div className="text-xs text-slate-500">Total Columns</div>
                <div className="text-base font-bold font-mono tabular-nums">
                  {profile.totalCols}
                </div>
              </div>
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                <div className="text-xs text-slate-500">Missing Cells</div>
                <div className="text-base font-bold font-mono tabular-nums">
                  {profile.totalMissingCells} ({profile.missingCellsPct.toFixed(1)}
                  %)
                </div>
              </div>
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                <div className="text-xs text-slate-500">Duplicate Rows</div>
                <div className="text-base font-bold font-mono tabular-nums">
                  {profile.duplicateRowCount}
                </div>
              </div>
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                <div className="text-xs text-slate-500">Memory Footprint</div>
                <div className="text-base font-bold font-mono tabular-nums">
                  {formatBytes(profile.memoryBytes)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="min-w-full divide-y divide-slate-200 text-xs text-left">
                <thead className="bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Column</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Missing</th>
                    <th className="px-3 py-2">Unique</th>
                    <th className="px-3 py-2">Summary Stats</th>
                    <th className="px-3 py-2">Quality Flag</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {profile.columnProfiles.map((c) => (
                    <tr key={c.name}>
                      <td className="px-3 py-2 font-mono font-semibold">
                        {c.name}
                      </td>
                      <td className="px-3 py-2">{c.type}</td>
                      <td className="px-3 py-2 font-mono tabular-nums">
                        {c.missingCount} ({c.missingPct.toFixed(1)}%)
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums">
                        {c.uniqueCount}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums">
                        {c.type === 'Numeric' && c.numericStats
                          ? `Min ${formatNumber(c.numericStats.min)} · Mean ${formatNumber(c.numericStats.mean)} · Max ${formatNumber(c.numericStats.max)}`
                          : `Top: ${c.topValue} (${c.topCount}×)`}
                      </td>
                      <td className="px-3 py-2">{c.qualityFlag.label}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {aiStrategy ? (
            <>
              <section className="space-y-2">
                <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1.5">
                  2. Executive Domain &amp; Business Context
                </h2>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {aiStrategy.dataset_domain_summary}
                </p>
                {customGoal.trim() && (
                  <p className="text-xs text-slate-700">
                    <strong>Custom Business Goal:</strong> {customGoal.trim()}
                  </p>
                )}
              </section>

              <section className="space-y-2">
                <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1.5">
                  3. AI-Tailored Preprocessing &amp; Feature Engineering
                </h2>
                <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-5">
                  {(aiStrategy.preprocessing_recommendations || []).map(
                    (step, i) => (
                      <li key={i}>
                        <strong>{step.step_title}</strong> [
                        {(step.target_columns || []).join(', ')}]:{' '}
                        {step.action_details}{' '}
                        <em className="text-slate-500">
                          (Rationale: {step.rationale})
                        </em>
                      </li>
                    )
                  )}
                </ul>
              </section>

              <section className="space-y-3">
                <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1.5">
                  4. Analytical Objectives &amp; Ranked ML Algorithms
                </h2>
                {(aiStrategy.analytical_objectives || []).map((obj, idx) => (
                  <div
                    key={idx}
                    className="border border-slate-200 rounded-lg p-4 space-y-2"
                  >
                    <h3 className="text-xs font-bold text-slate-900">
                      Objective {idx + 1}: {obj.objective_title} (
                      {obj.problem_type})
                    </h3>
                    <p className="text-xs text-slate-700">
                      <strong>Target Variable:</strong>{' '}
                      <code className="font-mono">{obj.target_variable}</code>
                    </p>
                    <p className="text-xs text-slate-700">
                      <strong>Best-Suited Algorithm:</strong>{' '}
                      {obj.best_suited_algorithm?.algorithm_name} —{' '}
                      {obj.best_suited_algorithm?.technical_justification}
                    </p>
                    <table className="min-w-full divide-y divide-slate-200 text-xs text-left border border-slate-200">
                      <thead className="bg-slate-50 font-semibold">
                        <tr>
                          <th className="px-2.5 py-1.5">Rank</th>
                          <th className="px-2.5 py-1.5">Algorithm</th>
                          <th className="px-2.5 py-1.5">Suitability</th>
                          <th className="px-2.5 py-1.5">
                            Justification for This Data
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {[...(obj.ranked_algorithms || [])]
                          .sort((a, b) => a.rank - b.rank)
                          .map((a) => (
                            <tr key={a.rank}>
                              <td className="px-2.5 py-1.5 font-mono">
                                #{a.rank}
                              </td>
                              <td className="px-2.5 py-1.5 font-semibold">
                                {a.algorithm_name}
                              </td>
                              <td className="px-2.5 py-1.5 font-mono tabular-nums">
                                {a.suitability_score}/100
                              </td>
                              <td className="px-2.5 py-1.5">
                                {a.pros_for_this_data}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </section>

              <section className="space-y-2">
                <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1.5">
                  5. Statistical &amp; Exploratory Analysis Techniques
                </h2>
                <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-5">
                  {(aiStrategy.statistical_and_analytical_techniques || []).map(
                    (t, i) => (
                      <li key={i}>
                        <strong>{t.technique_name}</strong> (
                        {(t.columns_to_test || []).join(', ')}):{' '}
                        {t.insight_revealed}
                      </li>
                    )
                  )}
                </ul>
              </section>

              <section className="space-y-3">
                <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1.5">
                  6. Business Applications, KPI Outcomes &amp; Limitations
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-700">
                  <div>
                    <h3 className="font-bold text-slate-900 mb-1">
                      Business Applications
                    </h3>
                    <ul className="list-disc pl-4 space-y-1">
                      {(
                        aiStrategy.business_impact_analysis
                          ?.potential_business_applications || []
                      ).map((x, i) => (
                        <li key={i}>{x}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 mb-1">
                      Expected KPI Outcomes
                    </h3>
                    <ul className="list-disc pl-4 space-y-1">
                      {(
                        aiStrategy.business_impact_analysis
                          ?.expected_outcomes || []
                      ).map((x, i) => (
                        <li key={i}>{x}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 mb-1">
                      Analytical Limitations &amp; Risks
                    </h3>
                    <ul className="list-disc pl-4 space-y-1">
                      {(
                        aiStrategy.business_impact_analysis
                          ?.limitations_and_risks || []
                      ).map((x, i) => (
                        <li key={i}>{x}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            </>
          ) : (
            <p className="text-xs text-slate-500 italic">
              AI strategy recommendations are not yet populated for this report.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
