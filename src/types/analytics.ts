export type ColumnType = 'Numeric' | 'Categorical' | 'Boolean' | 'DateTime' | 'Text';

export type QualitySeverity = 'clean' | 'info' | 'warning' | 'critical';

export interface QualityFlag {
  label:
    | 'Empty Column'
    | 'High Missingness'
    | 'Constant Column'
    | 'ID / Unique Key'
    | 'High Cardinality'
    | 'Outliers Detected'
    | 'Minor Missingness'
    | 'Clean';
  severity: QualitySeverity;
  reason: string;
}

export interface NumericStats {
  min: number;
  max: number;
  mean: number;
  median: number;
  q1: number;
  q3: number;
  outlierCount: number;
}

export interface DistributionBin {
  label: string;
  count: number;
  percentage: number;
}

export interface ColumnProfile {
  name: string;
  type: ColumnType;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  topValue: string;
  topCount: number;
  numericStats: NumericStats | null;
  qualityFlag: QualityFlag;
  distribution: DistributionBin[];
}

export interface PreprocessingStep {
  id: string;
  category: string;
  priority: 'High' | 'Medium' | 'Low';
  title: string;
  description: string;
  codeHint: string;
}

export interface DatasetProfile {
  totalRows: number;
  totalCols: number;
  totalMissingCells: number;
  missingCellsPct: number;
  duplicateRowCount: number;
  duplicateRowsPct: number;
  memoryBytes: number;
  columnProfiles: ColumnProfile[];
  checklist: PreprocessingStep[];
}

export interface AiPreprocessingRecommendation {
  step_title: string;
  target_columns: string[];
  action_details: string;
  rationale: string;
}

export interface RelevantInputVariable {
  column_name: string;
  why_it_matters: string;
}

export interface RankedAlgorithm {
  rank: number;
  algorithm_name: string;
  suitability_score: number;
  pros_for_this_data: string;
}

export interface BestSuitedAlgorithm {
  algorithm_name: string;
  technical_justification: string;
}

export interface AnalyticalObjective {
  objective_title: string;
  problem_type: string;
  target_variable: string;
  relevant_input_variables: RelevantInputVariable[];
  ranked_algorithms: RankedAlgorithm[];
  best_suited_algorithm: BestSuitedAlgorithm;
}

export interface StatisticalTechnique {
  technique_name: string;
  columns_to_test: string[];
  insight_revealed: string;
}

export interface BusinessImpactAnalysis {
  potential_business_applications: string[];
  expected_outcomes: string[];
  limitations_and_risks: string[];
}

export interface AiAnalyticsStrategy {
  dataset_domain_summary: string;
  preprocessing_recommendations: AiPreprocessingRecommendation[];
  analytical_objectives: AnalyticalObjective[];
  statistical_and_analytical_techniques: StatisticalTechnique[];
  business_impact_analysis: BusinessImpactAnalysis;
}

export interface CompactAnalysisPayload {
  custom_business_goal_or_context: string;
  dataset_info: {
    file_name: string;
    active_worksheet?: string;
    file_format: string;
    total_rows: number;
    total_columns: number;
    columns_included_in_summary: number;
    omitted_wide_columns_count: number;
    total_missing_cells: number;
    overall_missing_percentage: number;
    duplicate_rows: number;
  };
  column_metadata_and_summary_stats: Array<{
    column_name: string;
    detected_data_type: ColumnType;
    missing_count: number;
    missing_percentage: number;
    unique_values_count: number;
    quality_flag: string;
    summary_statistics:
      | {
          min: number;
          max: number;
          mean: number;
          iqr_outliers: number;
        }
      | {
          top_frequent_value: string;
          top_value_frequency: number;
        };
  }>;
  sample_rows: Array<Record<string, string | number | boolean | null>>;
}

export interface DatasetState {
  fileName: string;
  fileSizeBytes: number;
  fileFormat: string;
  sheetNames: string[];
  activeSheet: string;
  rows: Array<Record<string, string | number | boolean | null>>;
  columns: string[];
  profile: DatasetProfile;
}
