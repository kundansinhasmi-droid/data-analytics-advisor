import { Sigma } from 'lucide-react';
import type { AiAnalyticsStrategy } from '../types/analytics';

interface StatisticsTabProps {
  aiStrategy: AiAnalyticsStrategy | null;
  isAnalyzing: boolean;
  onRetryAnalysis: () => void;
}

export function StatisticsTab({
  aiStrategy,
  isAnalyzing,
  onRetryAnalysis,
}: StatisticsTabProps) {
  if (isAnalyzing && !aiStrategy) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 py-2">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="border border-slate-200 rounded-xl p-5 bg-white animate-pulse space-y-3"
          >
            <div className="h-3 w-24 bg-slate-200 rounded" />
            <div className="h-4 w-48 bg-slate-200 rounded" />
            <div className="h-20 bg-slate-100 rounded-lg" />
          </div>
        ))}
      </div>
    );
  }

  const techniques = aiStrategy?.statistical_and_analytical_techniques ?? [];

  if (!aiStrategy || techniques.length === 0) {
    return (
      <div className="py-12 text-center">
        <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
          <Sigma className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-semibold text-slate-900">
          Statistical &amp; Exploratory Blueprint Unavailable
        </h3>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
          Run the AI strategy engine to receive tailored hypothesis tests,
          correlation matrices, and dimensionality reduction plans.
        </p>
        <button
          type="button"
          onClick={onRetryAnalysis}
          className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
        >
          Generate Statistical Plan
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="pb-3 border-b border-slate-200">
        <h3 className="text-sm font-semibold text-slate-900">
          Non-ML Statistical &amp; Exploratory Analysis Techniques
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Hypothesis tests, multivariate diagnostics, and exploratory
          segmentation mapped to exact dataset columns
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {techniques.map((tech, idx) => (
          <div
            key={`${tech.technique_name}-${idx}`}
            className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  Technique #{idx + 1}
                </span>
                <Sigma className="w-4 h-4 text-indigo-600 shrink-0" />
              </div>
              <h4 className="text-sm font-semibold text-slate-900 mb-3">
                {tech.technique_name}
              </h4>
              <div>
                <div className="text-xs font-medium text-slate-400 mb-1">
                  Target Columns
                </div>
                <div className="text-xs font-mono text-indigo-700 leading-relaxed">
                  {(tech.columns_to_test || []).join(' · ')}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <div className="text-xs font-medium text-slate-400 mb-1">
                Business Purpose &amp; Insight
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {tech.insight_revealed}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
