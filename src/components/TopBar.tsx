import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Database, TrendingUp, Users } from 'lucide-react';
import { SAMPLE_DATASETS } from '../data/samples';

export type AdvisorTab = 'profile' | 'objectives' | 'statistics' | 'business';

interface TopBarProps {
  hasDataset: boolean;
  activeTab: AdvisorTab;
  onSelectTab: (tab: AdvisorTab) => void;
  onLoadSample: (key: 'churn' | 'retail') => void;
}

const NAV_ITEMS: Array<{ id: AdvisorTab; label: string }> = [
  { id: 'profile', label: 'Data Profile' },
  { id: 'objectives', label: 'ML Objectives' },
  { id: 'statistics', label: 'Statistical Tests' },
  { id: 'business', label: 'Business Impact' },
];

export function TopBar({
  hasDataset,
  activeTab,
  onSelectTab,
  onLoadSample,
}: TopBarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  return (
    <header className="no-print bg-white border-b border-slate-200 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <span className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Data Analytics Advisor
        </span>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav
          aria-label="Workspace sections"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = hasDataset && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={!hasDataset}
                onClick={() => onSelectTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  isActive
                    ? 'border-indigo-600 text-slate-900 font-semibold'
                    : hasDataset
                      ? 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                      : 'border-transparent text-slate-400 cursor-not-allowed'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action (Load Sample Dataset) */}
        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => setDropdownOpen((prev) => !prev)}
            aria-expanded={dropdownOpen}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Database className="w-4 h-4 shrink-0" />
            <span>Load Sample Dataset</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-80 shrink-0" />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-40">
              <div className="px-4 py-2 text-xs font-semibold text-slate-500 border-b border-slate-100">
                Built-in Benchmark Datasets
              </div>
              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  onLoadSample('churn');
                }}
                className="w-full text-left px-4 py-3 hover:bg-slate-50 flex items-start gap-3 transition-colors cursor-pointer"
              >
                <div className="p-1.5 rounded-lg bg-rose-50 text-rose-600 mt-0.5 shrink-0">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {SAMPLE_DATASETS.churn.title}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {SAMPLE_DATASETS.churn.subtitle}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  onLoadSample('retail');
                }}
                className="w-full text-left px-4 py-3 hover:bg-slate-50 flex items-start gap-3 transition-colors cursor-pointer"
              >
                <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 mt-0.5 shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {SAMPLE_DATASETS.retail.title}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {SAMPLE_DATASETS.retail.subtitle}
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
