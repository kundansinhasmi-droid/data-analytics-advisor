import { Award, Cpu, Target } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AiAnalyticsStrategy } from '../types/analytics';

interface ObjectivesTabProps {
  aiStrategy: AiAnalyticsStrategy | null;
  isAnalyzing: boolean;
  customGoal: string;
  onRetryAnalysis: () => void;
}

export function ObjectivesTab({
  aiStrategy,
  isAnalyzing,
  customGoal,
  onRetryAnalysis,
}: ObjectivesTabProps) {
  if (isAnalyzing && !aiStrategy) {
    return (
      <div className="space-y-4 py-2">
        {[1, 2].map((skeleton) => (
          <div
            key={skeleton}
            className="border border-slate-200 rounded-xl p-5 bg-white animate-pulse space-y-4"
          >
            <div className="h-4 w-48 bg-slate-200 rounded" />
            <div className="h-5 w-80 bg-slate-200 rounded" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 h-44 bg-slate-100 rounded-lg" />
              <div className="lg:col-span-7 h-44 bg-slate-100 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!aiStrategy || !aiStrategy.analytical_objectives?.length) {
    return (
      <div className="py-12 text-center">
        <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
          <Cpu className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-semibold text-slate-900">
          AI Modeling Objectives Unavailable
        </h3>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
          Run the AI strategy engine to generate tailored modeling objectives,
          target variables, and ranked ML algorithms for your dataset.
        </p>
        <button
          type="button"
          onClick={onRetryAnalysis}
          className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
        >
          Generate Modeling Objectives
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {customGoal.trim() && (
        <div className="rounded-xl bg-indigo-50/60 border border-indigo-200 px-4 py-3 flex items-center gap-2.5 text-xs text-slate-800">
          <Target className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>
            Tailored for Business Context:{' '}
            <strong className="font-semibold text-slate-900">
              &ldquo;{customGoal.trim()}&rdquo;
            </strong>
          </span>
        </div>
      )}

      {aiStrategy.analytical_objectives.map((obj, idx) => {
        const sortedAlgos = [...(obj.ranked_algorithms || [])].sort(
          (a, b) => a.rank - b.rank
        );
        const chartData = sortedAlgos.map((a) => ({
          name: a.algorithm_name,
          score: Math.min(100, Math.max(0, Number(a.suitability_score) || 0)),
          rank: a.rank,
        }));

        return (
          <div
            key={`${obj.objective_title}-${idx}`}
            className="bg-white rounded-xl border border-slate-200 overflow-hidden"
          >
            <div className="px-5 py-4 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-indigo-700">
                  Objective {idx + 1} · {obj.problem_type}
                </div>
                <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                  {obj.objective_title}
                </h3>
              </div>
              <div className="text-xs bg-white px-3.5 py-2 rounded-lg border border-slate-200">
                <span className="text-slate-500">Target Variable:</span>{' '}
                <span className="font-mono font-semibold text-indigo-700">
                  {obj.target_variable}
                </span>
              </div>
            </div>

            <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 5 Columns: Input Features & #1 Justification */}
              <div className="lg:col-span-5 space-y-4">
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 mb-2">
                    Relevant Input Features
                  </h4>
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {(obj.relevant_input_variables || []).map((v, vIdx) => (
                      <div
                        key={`${v.column_name}-${vIdx}`}
                        className="text-xs bg-slate-50/70 border border-slate-200 rounded-lg px-3 py-2"
                      >
                        <span className="font-mono font-semibold text-indigo-700">
                          {v.column_name}:
                        </span>{' '}
                        <span className="text-slate-600">
                          {v.why_it_matters}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Highlighted #1 Best-Suited Algorithm Callout */}
                <div className="rounded-xl bg-emerald-50/50 border border-emerald-200 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900 mb-1.5">
                    <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <Award className="w-3.5 h-3.5" />
                    </div>
                    <span>
                      Best-Suited Algorithm:{' '}
                      {obj.best_suited_algorithm?.algorithm_name}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed mt-1">
                    {obj.best_suited_algorithm?.technical_justification}
                  </p>
                </div>
              </div>

              {/* Right 7 Columns: Suitability Chart & Ranked Leaderboard */}
              <div className="lg:col-span-7 space-y-4">
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 mb-2">
                    Algorithm Suitability Comparison (0–100)
                  </h4>
                  <div className="h-36 w-full bg-slate-50/50 border border-slate-200/80 rounded-xl p-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={chartData}
                        layout="vertical"
                        margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          horizontal={false}
                          stroke="#e2e8f0"
                        />
                        <XAxis
                          type="number"
                          domain={[0, 100]}
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          axisLine={{ stroke: '#cbd5e1' }}
                          tickLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={150}
                          tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: '#f1f5f9' }}
                          contentStyle={{
                            backgroundColor: '#ffffff',
                            borderColor: '#cbd5e1',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                          formatter={(val) => [`${val ?? 0}/100`, 'Suitability']}
                        />
                        <Bar dataKey="score" radius={[0, 4, 4, 0]} barSize={16}>
                          {chartData.map((entry) => (
                            <Cell
                              key={entry.name}
                              fill={entry.rank === 1 ? '#4f46e5' : '#94a3b8'}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-slate-500 mb-2">
                    Ranked ML Algorithm Leaderboard
                  </h4>
                  <div className="space-y-2">
                    {sortedAlgos.map((algo) => {
                      const isTop = algo.rank === 1;
                      const score = Math.min(
                        100,
                        Math.max(0, Number(algo.suitability_score) || 0)
                      );
                      return (
                        <div
                          key={`${algo.algorithm_name}-${algo.rank}`}
                          className={`p-3.5 rounded-xl border ${
                            isTop
                              ? 'bg-indigo-50/40 border-indigo-200'
                              : 'bg-slate-50/60 border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 mb-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`font-mono text-xs font-bold tabular-nums ${
                                  isTop ? 'text-indigo-700' : 'text-slate-500'
                                }`}
                              >
                                #{algo.rank}
                              </span>
                              <span className="text-sm font-semibold text-slate-900 truncate">
                                {algo.algorithm_name}
                              </span>
                              {isTop && (
                                <span className="text-xs font-semibold text-indigo-700">
                                  · Top Pick
                                </span>
                              )}
                            </div>
                            <span
                              className={`text-xs font-mono font-bold tabular-nums shrink-0 ${
                                isTop ? 'text-indigo-700' : 'text-slate-700'
                              }`}
                            >
                              {score}/100
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {algo.pros_for_this_data}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
