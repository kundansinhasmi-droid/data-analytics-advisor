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
import type { ColumnProfile, ColumnType } from '../types/analytics';
import { formatNumber } from '../utils/profiler';

interface OverviewChartsProps {
  columnProfiles: ColumnProfile[];
  selectedColumnName: string;
  onSelectColumn: (colName: string) => void;
  activeTypeFilter: 'All' | ColumnType | 'Flagged';
  onFilterByType: (filter: 'All' | ColumnType | 'Flagged') => void;
}

const TYPE_COLORS: Record<ColumnType, string> = {
  Numeric: '#4f46e5',
  Categorical: '#0284c7',
  Boolean: '#7c3aed',
  DateTime: '#0d9488',
  Text: '#64748b',
};

export function OverviewCharts({
  columnProfiles,
  selectedColumnName,
  onSelectColumn,
  activeTypeFilter,
  onFilterByType,
}: OverviewChartsProps) {
  const selectedColumn =
    columnProfiles.find((c) => c.name === selectedColumnName) ??
    columnProfiles[0];

  const typeCounts: Array<{ type: ColumnType; count: number; color: string }> = (
    ['Numeric', 'Categorical', 'Boolean', 'DateTime', 'Text'] as ColumnType[]
  )
    .map((type) => ({
      type,
      count: columnProfiles.filter((c) => c.type === type).length,
      color: TYPE_COLORS[type],
    }))
    .filter((d) => d.count > 0);

  const missingTopCols = [...columnProfiles]
    .filter((c) => c.missingCount > 0)
    .sort((a, b) => b.missingPct - a.missingPct)
    .slice(0, 5);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left 5 Columns: Schema Composition & Missingness Summary */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <h3 className="text-sm font-semibold text-slate-900">
              Schema Type Composition
            </h3>
            {activeTypeFilter !== 'All' && (
              <button
                type="button"
                onClick={() => onFilterByType('All')}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap"
              >
                Reset filter
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Click a bar to filter the column audit table below
          </p>
        </div>

        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={typeCounts}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                horizontal={false}
                stroke="#e2e8f0"
              />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="type"
                width={82}
                tick={{ fontSize: 12, fill: '#334155', fontWeight: 500 }}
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
                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.08)',
                }}
                formatter={(value) => [`${value ?? 0} columns`, 'Count']}
              />
              <Bar
                dataKey="count"
                radius={[0, 4, 4, 0]}
                barSize={20}
                onClick={(entry) => {
                  const clickedType = entry?.type as ColumnType | undefined;
                  if (clickedType) {
                    onFilterByType(
                      activeTypeFilter === clickedType ? 'All' : clickedType
                    );
                  }
                }}
                className="cursor-pointer"
              >
                {typeCounts.map((entry) => (
                  <Cell
                    key={entry.type}
                    fill={entry.color}
                    fillOpacity={
                      activeTypeFilter === 'All' ||
                      activeTypeFilter === entry.type
                        ? 1
                        : 0.3
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="pt-3 border-t border-slate-100">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-slate-700">
              Top Missingness Columns
            </span>
            <span className="text-slate-400 tabular-nums">
              {missingTopCols.length > 0
                ? `${missingTopCols.length} affected`
                : '0 missing'}
            </span>
          </div>
          {missingTopCols.length > 0 ? (
            <div className="space-y-2">
              {missingTopCols.map((col) => (
                <button
                  key={col.name}
                  type="button"
                  onClick={() => onSelectColumn(col.name)}
                  className="w-full text-left flex items-center justify-between gap-3 text-xs hover:bg-slate-50 px-1.5 py-1 rounded transition-colors"
                >
                  <span className="font-mono text-slate-700 truncate">
                    {col.name}
                  </span>
                  <span className="font-mono tabular-nums text-amber-700 shrink-0">
                    {col.missingCount} ({col.missingPct.toFixed(1)}%)
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-emerald-700">
              100% completeness across all columns.
            </p>
          )}
        </div>
      </div>

      {/* Right 7 Columns: Interactive Column Distribution Inspector */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Column Distribution Inspector
            </h3>
            <p className="text-xs text-slate-500">
              {selectedColumn
                ? `${selectedColumn.type} profile · ${selectedColumn.uniqueCount.toLocaleString()} unique · ${selectedColumn.qualityFlag.label}`
                : 'Select any column to inspect values'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label
              htmlFor="inspectorColumnSelect"
              className="text-xs font-medium text-slate-500 whitespace-nowrap"
            >
              Column:
            </label>
            <select
              id="inspectorColumnSelect"
              value={selectedColumn?.name ?? ''}
              onChange={(e) => onSelectColumn(e.target.value)}
              className="text-xs font-mono font-medium text-slate-900 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 max-w-[220px] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            >
              {columnProfiles.map((col) => (
                <option key={col.name} value={col.name}>
                  {col.name} ({col.type})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="h-52 w-full">
          {selectedColumn && selectedColumn.distribution.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={selectedColumn.distribution}
                margin={{ top: 8, right: 12, left: -12, bottom: 16 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                  angle={selectedColumn.distribution.length > 5 ? -18 : 0}
                  textAnchor={
                    selectedColumn.distribution.length > 5 ? 'end' : 'middle'
                  }
                  height={selectedColumn.distribution.length > 5 ? 46 : 28}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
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
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.08)',
                  }}
                  formatter={(value, _name, item) => [
                    `${value ?? 0} rows (${item?.payload?.percentage ?? 0}%)`,
                    'Frequency',
                  ]}
                />
                <Bar
                  dataKey="count"
                  fill={TYPE_COLORS[selectedColumn.type]}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={48}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
              No non-null values available to plot for this column.
            </div>
          )}
        </div>

        {selectedColumn && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 tabular-nums">
            {selectedColumn.numericStats ? (
              <>
                <span>
                  <span className="text-slate-400">Min:</span>{' '}
                  <strong className="font-mono text-slate-900">
                    {formatNumber(selectedColumn.numericStats.min)}
                  </strong>
                </span>
                <span>
                  <span className="text-slate-400">Median:</span>{' '}
                  <strong className="font-mono text-slate-900">
                    {formatNumber(selectedColumn.numericStats.median)}
                  </strong>
                </span>
                <span>
                  <span className="text-slate-400">Mean:</span>{' '}
                  <strong className="font-mono text-slate-900">
                    {formatNumber(selectedColumn.numericStats.mean)}
                  </strong>
                </span>
                <span>
                  <span className="text-slate-400">Max:</span>{' '}
                  <strong className="font-mono text-slate-900">
                    {formatNumber(selectedColumn.numericStats.max)}
                  </strong>
                </span>
                <span>
                  <span className="text-slate-400">IQR Outliers:</span>{' '}
                  <strong className="font-mono text-slate-900">
                    {selectedColumn.numericStats.outlierCount}
                  </strong>
                </span>
              </>
            ) : (
              <>
                <span>
                  <span className="text-slate-400">Top Value:</span>{' '}
                  <strong className="font-mono text-slate-900">
                    {selectedColumn.topValue}
                  </strong>
                </span>
                <span>
                  <span className="text-slate-400">Top Frequency:</span>{' '}
                  <strong className="font-mono text-slate-900">
                    {selectedColumn.topCount.toLocaleString()}
                  </strong>
                </span>
                <span>
                  <span className="text-slate-400">Missing:</span>{' '}
                  <strong className="font-mono text-slate-900">
                    {selectedColumn.missingCount} ({selectedColumn.missingPct.toFixed(1)}%)
                  </strong>
                </span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
