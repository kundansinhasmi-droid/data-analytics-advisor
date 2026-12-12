import { useCallback, useRef, useState } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  CheckCircle2,
  FileJson,
  FileText,
  Layers,
  Loader2,
  Sparkles,
  Target,
} from 'lucide-react';
import { SAMPLE_DATASETS } from './data/samples';
import type { AiAnalyticsStrategy, DatasetState } from './types/analytics';
import {
  buildCompactAiPayload,
  formatBytes,
  formatNumber,
  normalizeExcelDates,
  runDataProfilingEngine,
  sanitizeHeadersAndRows,
  type CleanRow,
} from './utils/profiler';
import { TopBar, type AdvisorTab } from './components/TopBar';
import { IngestionPanel } from './components/IngestionPanel';
import { ProfileTab } from './components/ProfileTab';
import { ObjectivesTab } from './components/ObjectivesTab';
import { StatisticsTab } from './components/StatisticsTab';
import { BusinessTab } from './components/BusinessTab';
import { ReportModal } from './components/ReportModal';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

export default function App() {
  const [dataset, setDataset] = useState<DatasetState | null>(null);
  const workbookRef = useRef<XLSX.WorkBook | null>(null);
  const [isParsing, setIsParsing] = useState(false);

  const [activeTab, setActiveTab] = useState<AdvisorTab>('profile');
  const [customGoal, setCustomGoal] = useState('');
  const [lastAnalyzedGoal, setLastAnalyzedGoal] = useState('');

  const [aiStrategy, setAiStrategy] = useState<AiAnalyticsStrategy | null>(null);
  const [activeModel, setActiveModel] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (text: string, tone: 'success' | 'error' | 'info' = 'info') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, text, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const runAiStrategy = useCallback(
    async (
      targetDataset: DatasetState,
      goalText: string,
      isAutoTriggered: boolean
    ) => {
      setIsAnalyzing(true);
      setAiError(null);

      try {
        const payload = buildCompactAiPayload(targetDataset, goalText);
        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(payload),
        });

        const contentType = res.headers.get('content-type') || '';
        const rawBody = await res.text();
        let data: {
          model?: string;
          strategy?: AiAnalyticsStrategy;
          error?: string;
        } = {};

        if (contentType.includes('application/json') || rawBody.trim().startsWith('{')) {
          data = JSON.parse(rawBody) as {
            model?: string;
            strategy?: AiAnalyticsStrategy;
            error?: string;
          };
        } else {
          throw new Error(
            `Server returned an unexpected non-JSON response (${res.status}). Please retry in a moment.`
          );
        }

        if (!res.ok || !data.strategy) {
          throw new Error(
            data.error || `Request failed with status ${res.status}`
          );
        }

        setAiStrategy(data.strategy);
        setActiveModel(data.model || 'gemini-4-hydrogen');
        setLastAnalyzedGoal(goalText.trim());

        if (!isAutoTriggered) {
          pushToast('AI analytics strategy updated.', 'success');
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to generate AI analytics strategy.';
        setAiError(message);
      } finally {
        setIsAnalyzing(false);
      }
    },
    [pushToast]
  );

  const finalizeParsedDataset = useCallback(
    (params: {
      fileName: string;
      fileSizeBytes: number;
      fileFormat: string;
      rawRows: Array<Record<string, unknown>>;
      rawColumns: string[];
      sheetNames: string[];
      activeSheet: string;
    }) => {
      const { cleanRows, cleanColumns } = sanitizeHeadersAndRows(
        params.rawRows,
        params.rawColumns
      );
      normalizeExcelDates(cleanRows, cleanColumns);

      const profile = runDataProfilingEngine(cleanRows, cleanColumns);
      const nextDataset: DatasetState = {
        fileName: params.fileName,
        fileSizeBytes: params.fileSizeBytes,
        fileFormat: params.fileFormat,
        sheetNames: params.sheetNames,
        activeSheet: params.activeSheet,
        rows: cleanRows,
        columns: cleanColumns,
        profile,
      };

      setDataset(nextDataset);
      setAiStrategy(null);
      setAiError(null);
      setIsParsing(false);
      setActiveTab('profile');
      void runAiStrategy(nextDataset, customGoal, true);
    },
    [customGoal, runAiStrategy]
  );

  const handleFileUpload = useCallback(
    (file: File) => {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      if (!['csv', 'xlsx', 'xls'].includes(ext)) {
        pushToast(
          'Unsupported file format. Please upload a .csv, .xlsx, or .xls file.',
          'error'
        );
        return;
      }

      setIsParsing(true);

      setTimeout(() => {
        if (ext === 'csv') {
          workbookRef.current = null;
          Papa.parse<Record<string, unknown>>(file, {
            header: true,
            skipEmptyLines: 'greedy',
            complete: (results) => {
              if (!results.data || results.data.length === 0) {
                setIsParsing(false);
                pushToast('The uploaded CSV file appears to be empty.', 'error');
                return;
              }
              const rawFields =
                results.meta.fields || Object.keys(results.data[0]);
              finalizeParsedDataset({
                fileName: file.name,
                fileSizeBytes: file.size,
                fileFormat: 'CSV',
                rawRows: results.data,
                rawColumns: rawFields,
                sheetNames: [],
                activeSheet: '',
              });
            },
            error: (err) => {
              setIsParsing(false);
              pushToast(`CSV parsing error: ${err.message}`, 'error');
            },
          });
        } else {
          const reader = new FileReader();
          reader.onload = (e) => {
            try {
              const buffer = e.target?.result;
              if (!(buffer instanceof ArrayBuffer)) {
                throw new Error('Could not read Excel file buffer.');
              }
              const workbook = XLSX.read(new Uint8Array(buffer), {
                type: 'array',
                cellDates: false,
              });
              const sheetNames = workbook.SheetNames || [];
              if (sheetNames.length === 0) {
                setIsParsing(false);
                pushToast(
                  'No worksheets found in the Excel workbook.',
                  'error'
                );
                return;
              }

              let selectedSheet = sheetNames[0];
              let jsonRows: Array<Record<string, unknown>> = [];
              for (const sName of sheetNames) {
                const ws = workbook.Sheets[sName];
                const candidate = XLSX.utils.sheet_to_json<
                  Record<string, unknown>
                >(ws, { defval: null });
                if (candidate && candidate.length > 0) {
                  selectedSheet = sName;
                  jsonRows = candidate;
                  break;
                }
              }

              if (jsonRows.length === 0) {
                setIsParsing(false);
                pushToast(
                  'All worksheets in the Excel file appear to be empty.',
                  'error'
                );
                return;
              }

              workbookRef.current = workbook;
              finalizeParsedDataset({
                fileName: file.name,
                fileSizeBytes: file.size,
                fileFormat: ext.toUpperCase(),
                rawRows: jsonRows,
                rawColumns: Object.keys(jsonRows[0]),
                sheetNames,
                activeSheet: selectedSheet,
              });
            } catch (err) {
              setIsParsing(false);
              const msg = err instanceof Error ? err.message : 'Invalid file';
              pushToast(`Excel parsing error: ${msg}`, 'error');
            }
          };
          reader.readAsArrayBuffer(file);
        }
      }, 150);
    },
    [finalizeParsedDataset, pushToast]
  );

  const handleSwitchExcelSheet = useCallback(
    (sheetName: string) => {
      if (!dataset || !workbookRef.current) return;
      const ws = workbookRef.current.Sheets[sheetName];
      if (!ws) return;

      setIsParsing(true);
      setTimeout(() => {
        const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
          defval: null,
        });
        if (!jsonRows || jsonRows.length === 0) {
          setIsParsing(false);
          pushToast(`Worksheet "${sheetName}" is empty.`, 'error');
          return;
        }
        finalizeParsedDataset({
          fileName: dataset.fileName,
          fileSizeBytes: dataset.fileSizeBytes,
          fileFormat: dataset.fileFormat,
          rawRows: jsonRows,
          rawColumns: Object.keys(jsonRows[0]),
          sheetNames: dataset.sheetNames,
          activeSheet: sheetName,
        });
        pushToast(`Switched to worksheet: ${sheetName}`, 'info');
      }, 120);
    },
    [dataset, finalizeParsedDataset, pushToast]
  );

  const handleLoadSample = useCallback(
    (key: 'churn' | 'retail') => {
      const sample = SAMPLE_DATASETS[key];
      workbookRef.current = null;
      setIsParsing(true);

      setTimeout(() => {
        const byteSize = new Blob([sample.csv]).size;
        Papa.parse<Record<string, unknown>>(sample.csv, {
          header: true,
          skipEmptyLines: 'greedy',
          complete: (results) => {
            const rawFields =
              results.meta.fields || Object.keys(results.data[0] ?? {});
            finalizeParsedDataset({
              fileName: sample.fileName,
              fileSizeBytes: byteSize,
              fileFormat: sample.format,
              rawRows: results.data,
              rawColumns: rawFields,
              sheetNames: [],
              activeSheet: '',
            });
            pushToast(`Loaded sample dataset: ${sample.fileName}`, 'success');
          },
        });
      }, 150);
    },
    [finalizeParsedDataset, pushToast]
  );

  const handleResetDataset = () => {
    workbookRef.current = null;
    setDataset(null);
    setAiStrategy(null);
    setAiError(null);
    setActiveModel('');
    pushToast('Dataset cleared.', 'info');
  };

  const handleExportJson = () => {
    if (!dataset) return;
    const exportObj = {
      generatedAt: new Date().toISOString(),
      fileName: dataset.fileName,
      fileSizeBytes: dataset.fileSizeBytes,
      customBusinessGoal: lastAnalyzedGoal || null,
      profile: dataset.profile,
      aiAnalyticsStrategy: aiStrategy,
    };
    const blob = new Blob([JSON.stringify(exportObj, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${dataset.fileName.replace(/\.[^/.]+$/, '')}_profile.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Exported JSON profiling report.', 'success');
  };

  const handleDownloadReportHtml = () => {
    if (!dataset) return;
    const p = dataset.profile;
    const s = aiStrategy;
    const goal = lastAnalyzedGoal || customGoal.trim();
    const escapeHtml = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');

    const schemaRowsHtml = p.columnProfiles
      .map((c) => {
        const stats =
          c.type === 'Numeric' && c.numericStats
            ? `Min: ${formatNumber(c.numericStats.min)} | Mean: ${formatNumber(
                c.numericStats.mean
              )} | Max: ${formatNumber(c.numericStats.max)}`
            : `Top: ${escapeHtml(String(c.topValue))} (${c.topCount}x)`;
        return `<tr>
          <td><strong>${escapeHtml(c.name)}</strong></td>
          <td>${escapeHtml(c.type)}</td>
          <td>${c.missingCount} (${c.missingPct.toFixed(1)}%)</td>
          <td>${c.uniqueCount}</td>
          <td>${stats}</td>
          <td>${escapeHtml(c.qualityFlag.label)}</td>
        </tr>`;
      })
      .join('');

    const aiSectionHtml = s
      ? `<h2>2. Executive Domain &amp; Business Context</h2>
         <p>${escapeHtml(s.dataset_domain_summary || '')}</p>
         ${goal ? `<p><strong>Custom Business Goal:</strong> ${escapeHtml(goal)}</p>` : ''}
         <h2>3. AI-Tailored Preprocessing &amp; Feature Engineering</h2>
         <ul>${(s.preprocessing_recommendations || [])
           .map(
             (step) =>
               `<li><strong>${escapeHtml(step.step_title)}</strong> [${(
                 step.target_columns || []
               )
                 .map(escapeHtml)
                 .join(', ')}]: ${escapeHtml(
                 step.action_details
               )} <em>(Rationale: ${escapeHtml(step.rationale)})</em></li>`
           )
           .join('')}</ul>
         <h2>4. Analytical Objectives &amp; Ranked ML Algorithms</h2>
         ${(s.analytical_objectives || [])
           .map(
             (obj, i) => `<div class="card">
               <h3>Objective ${i + 1}: ${escapeHtml(
                 obj.objective_title
               )} (${escapeHtml(obj.problem_type)})</h3>
               <p><strong>Target Variable:</strong> <code>${escapeHtml(
                 obj.target_variable
               )}</code></p>
               <p><strong>Best-Suited Algorithm:</strong> ${escapeHtml(
                 obj.best_suited_algorithm?.algorithm_name || ''
               )} — ${escapeHtml(
                 obj.best_suited_algorithm?.technical_justification || ''
               )}</p>
               <table><thead><tr><th>Rank</th><th>Algorithm</th><th>Suitability</th><th>Justification</th></tr></thead>
               <tbody>${[...(obj.ranked_algorithms || [])]
                 .sort((a, b) => a.rank - b.rank)
                 .map(
                   (a) =>
                     `<tr><td>#${a.rank}</td><td><strong>${escapeHtml(
                       a.algorithm_name
                     )}</strong></td><td>${
                       a.suitability_score
                     }/100</td><td>${escapeHtml(
                       a.pros_for_this_data
                     )}</td></tr>`
                 )
                 .join('')}</tbody></table></div>`
           )
           .join('')}
         <h2>5. Statistical &amp; Exploratory Techniques</h2>
         <ul>${(s.statistical_and_analytical_techniques || [])
           .map(
             (t) =>
               `<li><strong>${escapeHtml(t.technique_name)}</strong> (${(
                 t.columns_to_test || []
               )
                 .map(escapeHtml)
                 .join(', ')}): ${escapeHtml(t.insight_revealed)}</li>`
           )
           .join('')}</ul>
         <h2>6. Business Applications, KPI Outcomes &amp; Limitations</h2>
         <h3>Business Applications</h3>
         <ul>${(s.business_impact_analysis?.potential_business_applications || [])
           .map((x) => `<li>${escapeHtml(x)}</li>`)
           .join('')}</ul>
         <h3>Expected KPI Outcomes</h3>
         <ul>${(s.business_impact_analysis?.expected_outcomes || [])
           .map((x) => `<li>${escapeHtml(x)}</li>`)
           .join('')}</ul>
         <h3>Analytical Limitations &amp; Risks</h3>
         <ul>${(s.business_impact_analysis?.limitations_and_risks || [])
           .map((x) => `<li>${escapeHtml(x)}</li>`)
           .join('')}</ul>`
      : '<p><em>AI strategy recommendations were not generated yet.</em></p>';

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Advisory Report - ${escapeHtml(dataset.fileName)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; line-height: 1.55; max-width: 960px; margin: 32px auto; padding: 0 24px; }
  header { border-bottom: 2px solid #4f46e5; padding-bottom: 16px; margin-bottom: 24px; }
  h1 { font-size: 22px; margin: 0; }
  h2 { font-size: 16px; color: #312e81; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-top: 28px; }
  h3 { font-size: 14px; margin: 10px 0 6px; }
  .meta { font-size: 12px; color: #64748b; margin-top: 4px; }
  .kpis { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin: 16px 0; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; background: #f8fafc; }
  .kpi-label { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; }
  .kpi-val { font-size: 16px; font-weight: 700; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin: 12px 0; }
  th, td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: left; }
  th { background: #f1f5f9; font-weight: 600; }
  .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px; margin: 12px 0; background: #fafafa; }
  code { background: #f1f5f9; padding: 1px 5px; border-radius: 4px; font-size: 11px; }
</style>
</head>
<body>
  <header>
    <h1>Data Analytics Advisory Report</h1>
    <div class="meta">Dataset: <strong>${escapeHtml(
      dataset.fileName
    )}</strong> (${formatBytes(dataset.fileSizeBytes)}) · Generated ${escapeHtml(
      new Date().toLocaleString()
    )}</div>
  </header>
  <h2>1. Dataset Overview &amp; Schema Profile</h2>
  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Total Rows</div><div class="kpi-val">${p.totalRows.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Total Columns</div><div class="kpi-val">${p.totalCols}</div></div>
    <div class="kpi"><div class="kpi-label">Missing Cells</div><div class="kpi-val">${p.totalMissingCells} (${p.missingCellsPct.toFixed(1)}%)</div></div>
    <div class="kpi"><div class="kpi-label">Duplicate Rows</div><div class="kpi-val">${p.duplicateRowCount}</div></div>
    <div class="kpi"><div class="kpi-label">Memory Footprint</div><div class="kpi-val">${formatBytes(p.memoryBytes)}</div></div>
  </div>
  <table>
    <thead><tr><th>Column</th><th>Type</th><th>Missing</th><th>Unique</th><th>Summary Stats</th><th>Quality Flag</th></tr></thead>
    <tbody>${schemaRowsHtml}</tbody>
  </table>
  ${aiSectionHtml}
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${dataset.fileName.replace(/\.[^/.]+$/, '')}_Advisory_Report.html`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Downloaded Executive Advisory Report (HTML).', 'success');
  };

  const tabItems: Array<{
    id: AdvisorTab;
    label: string;
    meta: string;
  }> = [
    {
      id: 'profile',
      label: '1. Data Profile & Quality',
      meta: dataset ? `${dataset.profile.totalCols} cols` : '0',
    },
    {
      id: 'objectives',
      label: '2. Analytical Objectives & ML Algorithms',
      meta: aiStrategy
        ? `${aiStrategy.analytical_objectives?.length ?? 0} models`
        : 'AI',
    },
    {
      id: 'statistics',
      label: '3. Statistical & Exploratory Techniques',
      meta: aiStrategy
        ? `${aiStrategy.statistical_and_analytical_techniques?.length ?? 0} tests`
        : 'AI',
    },
    {
      id: 'business',
      label: '4. Business Applications, Outcomes & Limitations',
      meta: aiStrategy ? 'Ready' : 'AI',
    },
  ];

  // Unused import guard for CleanRow
  const _unusedTypeCheck: CleanRow | null = null;
  void _unusedTypeCheck;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        hasDataset={!!dataset}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onLoadSample={handleLoadSample}
      />

      <main className="no-print flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <IngestionPanel
          dataset={dataset}
          isParsing={isParsing}
          onFileSelected={handleFileUpload}
          onReset={handleResetDataset}
          onLoadSample={handleLoadSample}
        />

        {dataset && (
          <div className="space-y-6">
            {/* File Summary & Export Bar */}
            <div className="bg-white rounded-xl border border-slate-200 px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-sm font-bold text-slate-900 truncate">
                      {dataset.fileName}
                    </h2>
                    <span className="text-xs font-mono text-slate-500">
                      {dataset.fileFormat}
                    </span>

                    {dataset.sheetNames.length > 1 && (
                      <div className="inline-flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 rounded-lg px-2.5 py-0.5">
                        <Layers className="w-3.5 h-3.5 text-indigo-600" />
                        <label
                          htmlFor="excelSheetSelect"
                          className="text-xs font-medium text-indigo-900"
                        >
                          Sheet:
                        </label>
                        <select
                          id="excelSheetSelect"
                          value={dataset.activeSheet}
                          onChange={(e) =>
                            handleSwitchExcelSheet(e.target.value)
                          }
                          className="text-xs font-mono font-medium text-indigo-900 bg-transparent focus:outline-none cursor-pointer"
                        >
                          {dataset.sheetNames.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {activeModel && (
                      <span className="hidden sm:inline text-xs font-mono text-indigo-700">
                        · {activeModel}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    File Size: {formatBytes(dataset.fileSizeBytes)} ·
                    Dimensions: {dataset.profile.totalRows.toLocaleString()}{' '}
                    rows × {dataset.profile.totalCols} columns
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileJson className="w-3.5 h-3.5 text-slate-500" />
                  <span>Export JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReportModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5 text-indigo-300" />
                  <span>Export Advisory Report</span>
                </button>
              </div>
            </div>

            {/* Custom Business Goal / Context Bar */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runAiStrategy(dataset, customGoal, false);
                }}
                className="flex flex-col lg:flex-row lg:items-center gap-3"
              >
                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Target className="w-4 h-4" />
                  </div>
                  <div>
                    <label
                      htmlFor="businessGoalInput"
                      className="block text-xs font-semibold text-slate-900"
                    >
                      Custom Business Goal / Context
                    </label>
                    <span className="text-xs text-slate-500">
                      Optional strategic focus for AI recommendations
                    </span>
                  </div>
                </div>
                <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <input
                    id="businessGoalInput"
                    type="text"
                    value={customGoal}
                    onChange={(e) => setCustomGoal(e.target.value)}
                    placeholder="e.g., Focus on reducing customer churn in Q4, or Identify high-margin product segments..."
                    className="flex-1 px-3.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-slate-50/50 focus:bg-white transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={isAnalyzing}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    {isAnalyzing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isAnalyzing ? 'Analyzing...' : 'Re-Analyze with Context'}
                    </span>
                  </button>
                </div>
              </form>
            </div>

            {/* Global AI Status / Error Banner */}
            {isAnalyzing && (
              <div className="bg-white rounded-xl border border-indigo-200 p-5 flex items-center gap-4">
                <Loader2 className="w-5 h-5 text-indigo-600 animate-spin shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Synthesizing Executive AI Analytics Strategy...
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Evaluating column distributions, business context, ML
                    algorithm rankings, statistical tests, and strategic KPIs.
                  </p>
                </div>
              </div>
            )}

            {aiError && !isAnalyzing && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-rose-900">
                    Unable to Generate AI Strategy
                  </h3>
                  <p className="text-xs text-rose-700 mt-1 leading-relaxed">
                    {aiError}
                  </p>
                  <button
                    type="button"
                    onClick={() => void runAiStrategy(dataset, customGoal, false)}
                    className="mt-3 px-3.5 py-1.5 text-xs font-semibold text-rose-800 bg-white border border-rose-200 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                  >
                    Retry Request
                  </button>
                </div>
              </div>
            )}

            {/* 4-Tab Executive Workspace */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="border-b border-slate-200 px-3 sm:px-6 bg-slate-50/70 overflow-x-auto">
                <nav
                  aria-label="Executive Advisor Tabs"
                  className="flex space-x-2 sm:space-x-4 -mb-px min-w-max"
                >
                  {tabItems.map((tab) => {
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`border-b-2 py-3.5 px-2 text-xs sm:text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isActive
                            ? 'border-indigo-600 text-indigo-700 font-semibold'
                            : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300 font-medium'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span className="text-xs font-mono text-slate-400 tabular-nums">
                          {tab.meta}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="p-5 sm:p-6">
                {activeTab === 'profile' && (
                  <ProfileTab
                    dataset={dataset}
                    aiStrategy={aiStrategy}
                    onCopySuccess={(msg) => pushToast(msg, 'success')}
                  />
                )}
                {activeTab === 'objectives' && (
                  <ObjectivesTab
                    aiStrategy={aiStrategy}
                    isAnalyzing={isAnalyzing}
                    customGoal={lastAnalyzedGoal}
                    onRetryAnalysis={() =>
                      void runAiStrategy(dataset, customGoal, false)
                    }
                  />
                )}
                {activeTab === 'statistics' && (
                  <StatisticsTab
                    aiStrategy={aiStrategy}
                    isAnalyzing={isAnalyzing}
                    onRetryAnalysis={() =>
                      void runAiStrategy(dataset, customGoal, false)
                    }
                  />
                )}
                {activeTab === 'business' && (
                  <BusinessTab
                    aiStrategy={aiStrategy}
                    isAnalyzing={isAnalyzing}
                    onRetryAnalysis={() =>
                      void runAiStrategy(dataset, customGoal, false)
                    }
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="no-print bg-white border-t border-slate-200 py-4 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span className="font-medium text-slate-700">
            Data Analytics Advisor
          </span>
          <span>
            Client-side schema profiling &amp; structured analytical strategy
          </span>
        </div>
      </footer>

      {dataset && (
        <ReportModal
          isOpen={reportModalOpen}
          onClose={() => setReportModalOpen(false)}
          dataset={dataset}
          aiStrategy={aiStrategy}
          customGoal={lastAnalyzedGoal || customGoal}
          onDownloadHtml={handleDownloadReportHtml}
        />
      )}

      {/* Toast Container */}
      <div className="no-print fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto px-4 py-3 rounded-xl shadow-lg border text-xs font-medium ${
              toast.tone === 'error'
                ? 'bg-rose-950 text-rose-100 border-rose-500/50'
                : toast.tone === 'success'
                  ? 'bg-slate-900 text-white border-emerald-500/40'
                  : 'bg-slate-900 text-white border-indigo-500/40'
            }`}
          >
            {toast.text}
          </div>
        ))}
      </div>
    </div>
  );
}
