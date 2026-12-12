import type {
  ColumnProfile,
  ColumnType,
  CompactAnalysisPayload,
  DatasetProfile,
  DatasetState,
  DistributionBin,
  NumericStats,
  PreprocessingStep,
  QualityFlag,
} from '../types/analytics';

type RawRow = Record<string, unknown>;
type CleanCell = string | number | boolean | null;
export type CleanRow = Record<string, CleanCell>;

export function sanitizeHeadersAndRows(
  rawRows: RawRow[],
  rawColumns: string[]
): { cleanRows: CleanRow[]; cleanColumns: string[] } {
  const seenHeaders = new Map<string, number>();
  const headerMapping: Array<{ origCol: string; cleanName: string }> = [];

  rawColumns.forEach((origCol, idx) => {
    let cleanName =
      origCol === null || origCol === undefined ? '' : String(origCol).trim();

    if (!cleanName || /^__EMPTY(_\d+)?$/i.test(cleanName)) {
      cleanName = `Unnamed_Col_${idx + 1}`;
    }

    if (seenHeaders.has(cleanName)) {
      const count = (seenHeaders.get(cleanName) ?? 1) + 1;
      seenHeaders.set(cleanName, count);
      cleanName = `${cleanName}_${count}`;
    } else {
      seenHeaders.set(cleanName, 1);
    }

    headerMapping.push({ origCol, cleanName });
  });

  const cleanColumns = headerMapping.map((h) => h.cleanName);
  const cleanRows: CleanRow[] = rawRows.map((row) => {
    const cleanRow: CleanRow = {};
    headerMapping.forEach(({ origCol, cleanName }) => {
      const val = row ? row[origCol] : null;
      if (
        val === '' ||
        val === undefined ||
        val === null ||
        (typeof val === 'string' && val.trim() === '')
      ) {
        cleanRow[cleanName] = null;
      } else if (
        typeof val === 'string' ||
        typeof val === 'number' ||
        typeof val === 'boolean'
      ) {
        cleanRow[cleanName] = val;
      } else {
        cleanRow[cleanName] = String(val);
      }
    });
    return cleanRow;
  });

  return { cleanRows, cleanColumns };
}

export function excelSerialToIsoString(serial: number): string {
  const utcDays = Math.floor(serial - 25569);
  const utcValue = utcDays * 86400 * 1000;
  const dateInfo = new Date(utcValue);
  if (Number.isNaN(dateInfo.getTime())) return String(serial);

  const fractionalDay = serial - Math.floor(serial);
  const totalSeconds = Math.round(86400 * fractionalDay);
  const isoDate = dateInfo.toISOString().split('T')[0];

  if (totalSeconds > 0) {
    const hours = String(Math.floor(totalSeconds / 3600) % 24).padStart(2, '0');
    const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    return `${isoDate} ${hours}:${minutes}:${seconds}`;
  }
  return isoDate;
}

export function isLikelyExcelSerialDateColumn(
  colName: string,
  nonNullValues: CleanCell[]
): boolean {
  if (nonNullValues.length === 0) return false;
  const nameIndicatesDate =
    /(date|time|timestamp|created|updated|dob|birth|day|month|year|period|start|end|expire|order_dt|dt$)/i.test(
      colName
    );
  if (!nameIndicatesDate) return false;

  const sample = nonNullValues.slice(0, 150);
  let serialMatchCount = 0;
  sample.forEach((v) => {
    const num = typeof v === 'number' ? v : Number(String(v).trim());
    if (!Number.isNaN(num) && num >= 20000 && num <= 70000) {
      serialMatchCount++;
    }
  });

  return serialMatchCount / sample.length >= 0.85;
}

export function normalizeExcelDates(
  cleanRows: CleanRow[],
  cleanColumns: string[]
): void {
  cleanColumns.forEach((col) => {
    const nonNulls = cleanRows
      .map((r) => r[col])
      .filter((v): v is string | number | boolean => v !== null && v !== undefined);
    if (isLikelyExcelSerialDateColumn(col, nonNulls)) {
      cleanRows.forEach((r) => {
        const val = r[col];
        if (val !== null && val !== undefined) {
          const num = typeof val === 'number' ? val : Number(String(val).trim());
          if (!Number.isNaN(num) && num >= 20000 && num <= 70000) {
            r[col] = excelSerialToIsoString(num);
          }
        }
      });
    }
  });
}

function detectColumnType(values: CleanCell[], colName: string): ColumnType {
  if (!values || values.length === 0) return 'Text';

  const sample = values.slice(0, 250);
  const total = sample.length;

  const boolSet = new Set([
    'true',
    'false',
    'yes',
    'no',
    '0',
    '1',
    'y',
    'n',
    't',
    'f',
  ]);
  const boolCount = sample.filter((v) =>
    boolSet.has(String(v).trim().toLowerCase())
  ).length;
  const uniqueLower = new Set(
    sample.map((v) => String(v).trim().toLowerCase())
  );

  if (
    boolCount === total &&
    uniqueLower.size <= 2 &&
    !uniqueLower.has('0') &&
    !uniqueLower.has('1')
  ) {
    return 'Boolean';
  }
  if (
    uniqueLower.size <= 2 &&
    (uniqueLower.has('0') || uniqueLower.has('1')) &&
    /^(is_|has_|flag|active|churn|status|enabled|senior)/i.test(colName)
  ) {
    return 'Boolean';
  }

  const numCount = sample.filter((v) => {
    if (typeof v === 'number') return !Number.isNaN(v);
    const cleaned = String(v).trim().replace(/[$,%]/g, '').replace(/,/g, '');
    return cleaned !== '' && !Number.isNaN(Number(cleaned));
  }).length;
  if (numCount / total >= 0.9) {
    return 'Numeric';
  }

  const dateCount = sample.filter((v) => {
    const s = String(v).trim();
    if (s.length < 6 || /^\d+$/.test(s)) return false;
    return !Number.isNaN(Date.parse(s));
  }).length;
  if (dateCount / total >= 0.85) {
    return 'DateTime';
  }

  const avgLen =
    sample.reduce<number>((acc, v) => acc + String(v).length, 0) / total;
  const uniqueRatio = uniqueLower.size / total;
  if (avgLen > 45 || (uniqueRatio > 0.7 && total > 15 && avgLen > 20)) {
    return 'Text';
  }

  return 'Categorical';
}

function determineQualityFlag(params: {
  totalRows: number;
  nonNullCount: number;
  missingPct: number;
  uniqueCount: number;
  detectedType: ColumnType;
  outlierCount: number;
}): QualityFlag {
  const {
    totalRows,
    nonNullCount,
    missingPct,
    uniqueCount,
    detectedType,
    outlierCount,
  } = params;

  if (nonNullCount === 0) {
    return {
      label: 'Empty Column',
      severity: 'critical',
      reason: '100% missing values',
    };
  }
  if (missingPct >= 20) {
    return {
      label: 'High Missingness',
      severity: 'critical',
      reason: `${missingPct.toFixed(1)}% missing rows`,
    };
  }
  if (uniqueCount <= 1 && totalRows > 1) {
    return {
      label: 'Constant Column',
      severity: 'warning',
      reason: 'Zero variance (single value)',
    };
  }
  if (
    (detectedType === 'Categorical' || detectedType === 'Text') &&
    uniqueCount === totalRows &&
    totalRows > 5
  ) {
    return {
      label: 'ID / Unique Key',
      severity: 'info',
      reason: '100% unique values (likely identifier)',
    };
  }
  if (
    detectedType === 'Categorical' &&
    uniqueCount > 25 &&
    uniqueCount / totalRows > 0.5
  ) {
    return {
      label: 'High Cardinality',
      severity: 'warning',
      reason: `${uniqueCount} distinct categories`,
    };
  }
  if (outlierCount > 0 && outlierCount / nonNullCount >= 0.03) {
    return {
      label: 'Outliers Detected',
      severity: 'warning',
      reason: `${outlierCount} IQR outliers`,
    };
  }
  if (missingPct > 0) {
    return {
      label: 'Minor Missingness',
      severity: 'info',
      reason: `${missingPct.toFixed(1)}% missing values`,
    };
  }
  return {
    label: 'Clean',
    severity: 'clean',
    reason: 'No anomalies detected',
  };
}

function buildNumericHistogram(
  sortedNums: number[],
  totalNonNull: number
): DistributionBin[] {
  if (sortedNums.length === 0) return [];
  const min = sortedNums[0];
  const max = sortedNums[sortedNums.length - 1];

  if (min === max) {
    return [
      {
        label: formatShortNum(min),
        count: sortedNums.length,
        percentage: 100,
      },
    ];
  }

  const binCount = Math.min(8, Math.max(4, new Set(sortedNums).size));
  const step = (max - min) / binCount;
  const counts = new Array<number>(binCount).fill(0);

  sortedNums.forEach((n) => {
    let idx = Math.floor((n - min) / step);
    if (idx >= binCount) idx = binCount - 1;
    if (idx < 0) idx = 0;
    counts[idx]++;
  });

  return counts.map((count, i) => {
    const start = min + i * step;
    const end = i === binCount - 1 ? max : min + (i + 1) * step;
    return {
      label: `${formatShortNum(start)}–${formatShortNum(end)}`,
      count,
      percentage: totalNonNull > 0 ? Number(((count / totalNonNull) * 100).toFixed(1)) : 0,
    };
  });
}

function buildFrequencyBins(
  freqMap: Map<string, number>,
  totalNonNull: number
): DistributionBin[] {
  if (freqMap.size === 0) return [];
  const sorted = Array.from(freqMap.entries()).sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 7);
  const restCount = sorted.slice(7).reduce((acc, [, c]) => acc + c, 0);

  const bins: DistributionBin[] = top.map(([label, count]) => ({
    label: label.length > 22 ? `${label.slice(0, 19)}...` : label,
    count,
    percentage: totalNonNull > 0 ? Number(((count / totalNonNull) * 100).toFixed(1)) : 0,
  }));

  if (restCount > 0) {
    bins.push({
      label: `Other (${sorted.length - 7})`,
      count: restCount,
      percentage: totalNonNull > 0 ? Number(((restCount / totalNonNull) * 100).toFixed(1)) : 0,
    });
  }

  return bins;
}

function generatePreprocessingChecklist(params: {
  totalCols: number;
  duplicateRowCount: number;
  columnProfiles: ColumnProfile[];
}): PreprocessingStep[] {
  const { totalCols, duplicateRowCount, columnProfiles } = params;
  const tasks: PreprocessingStep[] = [];

  if (totalCols >= 50) {
    tasks.push({
      id: 'wide-dim-reduction',
      category: 'Dimensionality Management',
      priority: totalCols >= 100 ? 'High' : 'Medium',
      title: `Wide feature space detected (${totalCols} columns) — apply variance & correlation filtering`,
      description: `Datasets with ${totalCols} columns risk the curse of dimensionality and multicollinearity. Apply VarianceThreshold, mutual information selection, or PCA prior to linear/distance-based modeling.`,
      codeHint: `from sklearn.feature_selection import VarianceThreshold\nselector = VarianceThreshold(threshold=0.01)`,
    });
  }

  if (duplicateRowCount > 0) {
    tasks.push({
      id: 'dedup',
      category: 'Data Integrity',
      priority: 'High',
      title: `Remove ${duplicateRowCount.toLocaleString()} exact duplicate row${duplicateRowCount > 1 ? 's' : ''}`,
      description:
        'Duplicate records bias model weights, distort summary statistics, and risk train/test data leakage.',
      codeHint: `df = df.drop_duplicates().reset_index(drop=True)`,
    });
  }

  const zeroVarCols = columnProfiles.filter(
    (c) =>
      c.qualityFlag.label === 'Constant Column' ||
      c.qualityFlag.label === 'Empty Column'
  );
  if (zeroVarCols.length > 0) {
    const names = zeroVarCols.map((c) => c.name).join(', ');
    tasks.push({
      id: 'drop-constant',
      category: 'Feature Selection',
      priority: 'High',
      title: `Drop ${zeroVarCols.length} zero-variance / empty column${zeroVarCols.length > 1 ? 's' : ''}`,
      description: `Columns [${names}] carry zero predictive signal and should be excluded before model training.`,
      codeHint: `df = df.drop(columns=${JSON.stringify(zeroVarCols.map((c) => c.name))})`,
    });
  }

  const idCols = columnProfiles.filter(
    (c) => c.qualityFlag.label === 'ID / Unique Key'
  );
  if (idCols.length > 0) {
    const names = idCols.map((c) => c.name).join(', ');
    tasks.push({
      id: 'exclude-ids',
      category: 'Leakage Prevention',
      priority: 'Medium',
      title: `Exclude unique identifier column${idCols.length > 1 ? 's' : ''} from model features`,
      description: `Columns [${names}] have 100% unique values and will cause tree or linear models to overfit if passed as features.`,
      codeHint: `feature_cols = [c for c in df.columns if c not in ${JSON.stringify(
        idCols.map((c) => c.name)
      )}]`,
    });
  }

  const missingCols = columnProfiles.filter(
    (c) => c.missingCount > 0 && c.qualityFlag.label !== 'Empty Column'
  );
  if (missingCols.length > 0) {
    const numMissing = missingCols
      .filter((c) => c.type === 'Numeric')
      .map((c) => c.name);
    const catMissing = missingCols
      .filter((c) => c.type !== 'Numeric')
      .map((c) => c.name);
    tasks.push({
      id: 'imputation',
      category: 'Missing Value Imputation',
      priority: missingCols.some((c) => c.missingPct >= 15) ? 'High' : 'Medium',
      title: `Impute missing values across ${missingCols.length} column${missingCols.length > 1 ? 's' : ''}`,
      description: `${
        numMissing.length > 0
          ? `Use median/KNN imputation for numeric columns [${numMissing.join(', ')}]. `
          : ''
      }${
        catMissing.length > 0
          ? `Use mode or explicit 'Unknown' category imputation for [${catMissing.join(', ')}].`
          : ''
      }`,
      codeHint: `from sklearn.impute import SimpleImputer\nimputer = SimpleImputer(strategy='median')`,
    });
  }

  const outlierCols = columnProfiles.filter(
    (c) => c.qualityFlag.label === 'Outliers Detected'
  );
  if (outlierCols.length > 0) {
    const names = outlierCols.map((c) => c.name).join(', ');
    tasks.push({
      id: 'outliers',
      category: 'Distribution & Scaling',
      priority: 'Medium',
      title: `Address statistical outliers in [${names}]`,
      description:
        'Significant IQR outliers were detected. Apply RobustScaler, log1p transformation, or Winsorization before linear or distance-based modeling.',
      codeHint: `from sklearn.preprocessing import RobustScaler\nscaler = RobustScaler()`,
    });
  }

  const catCols = columnProfiles.filter(
    (c) =>
      (c.type === 'Categorical' || c.type === 'Boolean') &&
      c.qualityFlag.label !== 'Constant Column' &&
      c.qualityFlag.label !== 'ID / Unique Key'
  );
  if (catCols.length > 0) {
    const names = catCols.map((c) => c.name).join(', ');
    tasks.push({
      id: 'encoding',
      category: 'Feature Encoding',
      priority: 'Medium',
      title: `Encode ${catCols.length} categorical/boolean feature${catCols.length > 1 ? 's' : ''}`,
      description: `Apply One-Hot Encoding (low cardinality) or Target/Frequency Encoding (high cardinality) on [${names}].`,
      codeHint: `df_encoded = pd.get_dummies(df, columns=${JSON.stringify(
        catCols.slice(0, 6).map((c) => c.name)
      )}, drop_first=True)`,
    });
  }

  const dateCols = columnProfiles.filter((c) => c.type === 'DateTime');
  if (dateCols.length > 0) {
    const names = dateCols.map((c) => c.name).join(', ');
    tasks.push({
      id: 'datetime-features',
      category: 'Temporal Feature Engineering',
      priority: 'Medium',
      title: `Extract cyclical & calendar features from [${names}]`,
      description:
        'Parse timestamps into year, month, day_of_week, is_weekend, and rolling lag features to capture seasonality.',
      codeHint: `df['${dateCols[0].name}'] = pd.to_datetime(df['${dateCols[0].name}'])\ndf['day_of_week'] = df['${dateCols[0].name}'].dt.dayofweek`,
    });
  }

  if (tasks.length === 0) {
    tasks.push({
      id: 'clean-ready',
      category: 'Validation Complete',
      priority: 'Low',
      title:
        'Zero missing values & clean schema — dataset passed automated quality checks',
      description:
        '0 missing cells, 0 duplicate rows, and no constant or severe outlier anomalies were detected. Ready for feature scaling, exploratory visualization, and model training.',
      codeHint: `# Dataset is clean — proceed directly to train_test_split()`,
    });
  }

  return tasks;
}

export function runDataProfilingEngine(
  rows: CleanRow[],
  columns: string[]
): DatasetProfile {
  const totalRows = rows.length;
  const totalCols = columns.length;
  const totalCells = totalRows * totalCols;

  const seenRowSignatures = new Set<string>();
  let duplicateRowCount = 0;
  rows.forEach((row) => {
    const signature = JSON.stringify(columns.map((c) => row[c]));
    if (seenRowSignatures.has(signature)) {
      duplicateRowCount++;
    } else {
      seenRowSignatures.add(signature);
    }
  });

  const sampleForSize = rows.length > 5000 ? rows.slice(0, 1000) : rows;
  const sampleBytes = new Blob([JSON.stringify(sampleForSize)]).size;
  const memoryBytes =
    rows.length > 5000
      ? Math.round((sampleBytes / sampleForSize.length) * rows.length)
      : sampleBytes;

  let totalMissingCells = 0;
  const columnProfiles: ColumnProfile[] = columns.map((colName) => {
    const nonNullValues: CleanCell[] = [];
    let missingCount = 0;

    rows.forEach((r) => {
      const v = r[colName];
      if (
        v === null ||
        v === undefined ||
        (typeof v === 'number' && Number.isNaN(v))
      ) {
        missingCount++;
      } else {
        nonNullValues.push(v);
      }
    });

    totalMissingCells += missingCount;
    const missingPct = totalRows > 0 ? (missingCount / totalRows) * 100 : 0;

    const freqMap = new Map<string, number>();
    nonNullValues.forEach((v) => {
      const key = String(v).trim();
      freqMap.set(key, (freqMap.get(key) || 0) + 1);
    });
    const uniqueCount = freqMap.size;

    let topValue = '—';
    let topCount = 0;
    freqMap.forEach((count, val) => {
      if (count > topCount) {
        topCount = count;
        topValue = val;
      }
    });

    const detectedType = detectColumnType(nonNullValues, colName);

    let numericStats: NumericStats | null = null;
    let outlierCount = 0;
    let distribution: DistributionBin[] = [];

    if (detectedType === 'Numeric' && nonNullValues.length > 0) {
      const nums = nonNullValues
        .map((v) => Number(String(v).replace(/[$,%]/g, '').replace(/,/g, '')))
        .filter((n) => !Number.isNaN(n));
      if (nums.length > 0) {
        nums.sort((a, b) => a - b);
        const min = nums[0];
        const max = nums[nums.length - 1];
        const sum = nums.reduce((acc, n) => acc + n, 0);
        const mean = sum / nums.length;
        const mid = Math.floor(nums.length / 2);
        const median =
          nums.length % 2 !== 0
            ? nums[mid]
            : (nums[mid - 1] + nums[mid]) / 2;

        const q1 = nums[Math.floor(nums.length * 0.25)];
        const q3 = nums[Math.floor(nums.length * 0.75)];
        const iqr = q3 - q1;
        if (iqr > 0) {
          const lowerFence = q1 - 1.5 * iqr;
          const upperFence = q3 + 1.5 * iqr;
          outlierCount = nums.filter(
            (n) => n < lowerFence || n > upperFence
          ).length;
        }

        numericStats = { min, max, mean, median, q1, q3, outlierCount };
        distribution = buildNumericHistogram(nums, nums.length);
      }
    } else {
      distribution = buildFrequencyBins(freqMap, nonNullValues.length);
    }

    const qualityFlag = determineQualityFlag({
      totalRows,
      nonNullCount: nonNullValues.length,
      missingPct,
      uniqueCount,
      detectedType,
      outlierCount,
    });

    return {
      name: colName,
      type: detectedType,
      missingCount,
      missingPct,
      uniqueCount,
      topValue,
      topCount,
      numericStats,
      qualityFlag,
      distribution,
    };
  });

  const checklist = generatePreprocessingChecklist({
    totalCols,
    duplicateRowCount,
    columnProfiles,
  });

  return {
    totalRows,
    totalCols,
    totalMissingCells,
    missingCellsPct: totalCells > 0 ? (totalMissingCells / totalCells) * 100 : 0,
    duplicateRowCount,
    duplicateRowsPct:
      totalRows > 0 ? (duplicateRowCount / totalRows) * 100 : 0,
    memoryBytes,
    columnProfiles,
    checklist,
  };
}

export function buildCompactAiPayload(
  dataset: DatasetState,
  customGoal: string
): CompactAnalysisPayload {
  const p = dataset.profile;
  const MAX_AI_COLUMNS = 60;

  const prioritizedProfiles = [...p.columnProfiles]
    .sort((a, b) => {
      const aLowValue =
        a.qualityFlag.label === 'Empty Column' ||
        a.qualityFlag.label === 'Constant Column'
          ? 1
          : 0;
      const bLowValue =
        b.qualityFlag.label === 'Empty Column' ||
        b.qualityFlag.label === 'Constant Column'
          ? 1
          : 0;
      return aLowValue - bLowValue;
    })
    .slice(0, MAX_AI_COLUMNS);

  const includedColNames = prioritizedProfiles.map((c) => c.name);
  const omittedColumnCount = p.columnProfiles.length - prioritizedProfiles.length;

  const compactSampleRows = dataset.rows.slice(0, 12).map((row) => {
    const slim: CleanRow = {};
    includedColNames.forEach((col) => {
      const val = row[col];
      if (typeof val === 'string' && val.length > 80) {
        slim[col] = val.slice(0, 77) + '...';
      } else {
        slim[col] = val ?? null;
      }
    });
    return slim;
  });

  return {
    custom_business_goal_or_context:
      customGoal.trim() ||
      'None specified — provide comprehensive general-purpose enterprise analytics recommendations.',
    dataset_info: {
      file_name: dataset.fileName,
      active_worksheet: dataset.activeSheet || undefined,
      file_format: dataset.fileFormat,
      total_rows: p.totalRows,
      total_columns: p.totalCols,
      columns_included_in_summary: includedColNames.length,
      omitted_wide_columns_count: omittedColumnCount,
      total_missing_cells: p.totalMissingCells,
      overall_missing_percentage: Number(p.missingCellsPct.toFixed(2)),
      duplicate_rows: p.duplicateRowCount,
    },
    column_metadata_and_summary_stats: prioritizedProfiles.map((c) => ({
      column_name: c.name,
      detected_data_type: c.type,
      missing_count: c.missingCount,
      missing_percentage: Number(c.missingPct.toFixed(2)),
      unique_values_count: c.uniqueCount,
      quality_flag: c.qualityFlag.label,
      summary_statistics: c.numericStats
        ? {
            min: c.numericStats.min,
            max: c.numericStats.max,
            mean: Number(c.numericStats.mean.toFixed(4)),
            iqr_outliers: c.numericStats.outlierCount,
          }
        : {
            top_frequent_value: String(c.topValue).slice(0, 60),
            top_value_frequency: c.topCount,
          },
    })),
    sample_rows: compactSampleRows,
  };
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export function formatNumber(num: number | null | undefined): string {
  if (num === null || num === undefined || Number.isNaN(num)) return '—';
  if (Number.isInteger(num)) return num.toLocaleString();
  return num.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatShortNum(num: number): string {
  if (Math.abs(num) >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (Math.abs(num) >= 1000) return `${(num / 1000).toFixed(1)}k`;
  if (Number.isInteger(num)) return String(num);
  return num.toFixed(1);
}
