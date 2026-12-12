import { Briefcase, Rocket, ShieldAlert, TrendingUp } from 'lucide-react';
import type { AiAnalyticsStrategy } from '../types/analytics';

interface BusinessTabProps {
  aiStrategy: AiAnalyticsStrategy | null;
  isAnalyzing: boolean;
  onRetryAnalysis: () => void;
}

export function BusinessTab({
  aiStrategy,
  isAnalyzing,
  onRetryAnalysis,
}: BusinessTabProps) {
  if (isAnalyzing && !aiStrategy) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 py-2">
        {[1, 2, 3].map((col) => (
          <div
            key={col}
            className="border border-slate-200 rounded-xl p-5 bg-white animate-pulse space-y-3"
          >
            <div className="h-4 w-40 bg-slate-200 rounded" />
            <div className="h-24 bg-slate-100 rounded-lg" />
            <div className="h-24 bg-slate-100 rounded-lg" />
          </div>
        ))}
      </div>
    );
  }

  const impact = aiStrategy?.business_impact_analysis;
  if (!aiStrategy || !impact) {
    return (
      <div className="py-12 text-center">
        <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
          <Briefcase className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-semibold text-slate-900">
          Executive Business Impact Report Unavailable
        </h3>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
          Run the AI strategy engine to unlock business applications, measurable
          KPI outcomes, and model governance risks.
        </p>
        <button
          type="button"
          onClick={onRetryAnalysis}
          className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
        >
          Generate Business Impact Matrix
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="pb-3 border-b border-slate-200">
        <h3 className="text-sm font-semibold text-slate-900">
          Executive Decision Matrix: Applications, Expected KPIs &amp; Governance
          Risks
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Strategic roadmap for operationalizing findings and mitigating
          analytical risks
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Column 1: Business Applications */}
        <div className="bg-slate-50/70 rounded-xl border border-slate-200 p-5 flex flex-col">
          <div className="flex items-center gap-2.5 pb-3 mb-3 border-b border-slate-200">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Rocket className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-semibold text-slate-900">
                Business Applications
              </h4>
              <p className="text-xs text-slate-500">
                Operational workflows &amp; decisions
              </p>
            </div>
          </div>
          <ul className="space-y-2.5 text-xs text-slate-700 flex-1 divide-y divide-slate-200/70">
            {(impact.potential_business_applications || []).map((item, i) => (
              <li
                key={i}
                className="pt-2.5 first:pt-0 leading-relaxed"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Column 2: Expected KPI Outcomes */}
        <div className="bg-emerald-50/30 rounded-xl border border-emerald-200 p-5 flex flex-col">
          <div className="flex items-center gap-2.5 pb-3 mb-3 border-b border-emerald-200/80">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-semibold text-emerald-900">
                Expected KPI Outcomes
              </h4>
              <p className="text-xs text-emerald-700/80">
                Measurable business value
              </p>
            </div>
          </div>
          <ul className="space-y-2.5 text-xs text-slate-700 flex-1 divide-y divide-emerald-200/60">
            {(impact.expected_outcomes || []).map((item, i) => (
              <li
                key={i}
                className="pt-2.5 first:pt-0 leading-relaxed"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Column 3: Analytical Limitations & Risks */}
        <div className="bg-amber-50/30 rounded-xl border border-amber-200 p-5 flex flex-col">
          <div className="flex items-center gap-2.5 pb-3 mb-3 border-b border-amber-200/80">
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-semibold text-amber-900">
                Analytical Limitations &amp; Risks
              </h4>
              <p className="text-xs text-amber-700/80">
                Bias, leakage, sample size &amp; drift
              </p>
            </div>
          </div>
          <ul className="space-y-2.5 text-xs text-slate-700 flex-1 divide-y divide-amber-200/60">
            {(impact.limitations_and_risks || []).map((item, i) => (
              <li
                key={i}
                className="pt-2.5 first:pt-0 leading-relaxed"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
