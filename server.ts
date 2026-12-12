import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import type { CompactAnalysisPayload } from './src/types/analytics.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

const strategyResponseSchema = {
  type: Type.OBJECT,
  properties: {
    dataset_domain_summary: {
      type: Type.STRING,
      description:
        'Brief identification of what business domain, operational workflow, or real-world process this specific dataset represents.',
    },
    preprocessing_recommendations: {
      type: Type.ARRAY,
      description:
        'Detailed, dataset-specific data cleaning, feature engineering, and preprocessing steps referencing exact column names.',
      items: {
        type: Type.OBJECT,
        properties: {
          step_title: { type: Type.STRING },
          target_columns: { type: Type.ARRAY, items: { type: Type.STRING } },
          action_details: { type: Type.STRING },
          rationale: { type: Type.STRING },
        },
        required: ['step_title', 'target_columns', 'action_details', 'rationale'],
      },
    },
    analytical_objectives: {
      type: Type.ARRAY,
      description:
        '3 to 4 distinct business/analytical objectives (e.g., Classification, Regression, Clustering, Anomaly Detection, Time-Series Forecasting) tailored to this dataset.',
      items: {
        type: Type.OBJECT,
        properties: {
          objective_title: { type: Type.STRING },
          problem_type: { type: Type.STRING },
          target_variable: {
            type: Type.STRING,
            description:
              "Exact column name from the dataset, or 'None (Unsupervised)' if clustering/anomaly detection/association.",
          },
          relevant_input_variables: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                column_name: { type: Type.STRING },
                why_it_matters: { type: Type.STRING },
              },
              required: ['column_name', 'why_it_matters'],
            },
          },
          ranked_algorithms: {
            type: Type.ARRAY,
            description:
              "Ranked list of 3 to 4 best ML algorithms tailored to this dataset's size, feature types, and objective.",
            items: {
              type: Type.OBJECT,
              properties: {
                rank: { type: Type.INTEGER },
                algorithm_name: { type: Type.STRING },
                suitability_score: {
                  type: Type.INTEGER,
                  description: 'Score out of 100',
                },
                pros_for_this_data: { type: Type.STRING },
              },
              required: ['rank', 'algorithm_name', 'suitability_score', 'pros_for_this_data'],
            },
          },
          best_suited_algorithm: {
            type: Type.OBJECT,
            properties: {
              algorithm_name: { type: Type.STRING },
              technical_justification: {
                type: Type.STRING,
                description:
                  'Thorough technical & data-driven justification for why this #1 algorithm outperforms the runners-up on this specific dataset.',
              },
            },
            required: ['algorithm_name', 'technical_justification'],
          },
        },
        required: [
          'objective_title',
          'problem_type',
          'target_variable',
          'relevant_input_variables',
          'ranked_algorithms',
          'best_suited_algorithm',
        ],
      },
    },
    statistical_and_analytical_techniques: {
      type: Type.ARRAY,
      description:
        '4 to 5 relevant non-ML statistical and exploratory techniques (e.g., ANOVA, Chi-Square Test, Pearson/Spearman Correlation, RFM, Cohort Analysis, PCA, Time-Series Decomposition) citing exact columns.',
      items: {
        type: Type.OBJECT,
        properties: {
          technique_name: { type: Type.STRING },
          columns_to_test: { type: Type.ARRAY, items: { type: Type.STRING } },
          insight_revealed: { type: Type.STRING },
        },
        required: ['technique_name', 'columns_to_test', 'insight_revealed'],
      },
    },
    business_impact_analysis: {
      type: Type.OBJECT,
      properties: {
        potential_business_applications: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description:
            'Concrete real-world decisions and operational workflows enabled by these models.',
        },
        expected_outcomes: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Measurable KPIs and expected business value.',
        },
        limitations_and_risks: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description:
            'Specific data bias, sample size constraints, leakage risks, interpretability trade-offs, and model drift warnings for this dataset.',
        },
      },
      required: [
        'potential_business_applications',
        'expected_outcomes',
        'limitations_and_risks',
      ],
    },
  },
  required: [
    'dataset_domain_summary',
    'preprocessing_recommendations',
    'analytical_objectives',
    'statistical_and_analytical_techniques',
    'business_impact_analysis',
  ],
};

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw Object.assign(
      new Error(
        'GEMINI_API_KEY is not configured. Add your key in the Settings > Secrets panel to enable AI strategy synthesis.'
      ),
      { statusCode: 500 }
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateWithBackoff<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastErr = err;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : undefined;
      const retryable = status === 429 || (status !== undefined && status >= 500);
      if (!retryable || attempt === maxAttempts - 1) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 800 * Math.pow(2, attempt)));
    }
  }
  throw lastErr;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      const payload = req.body as CompactAnalysisPayload | undefined;
      if (
        !payload ||
        !payload.dataset_info ||
        !Array.isArray(payload.column_metadata_and_summary_stats) ||
        payload.column_metadata_and_summary_stats.length === 0
      ) {
        res.status(400).json({
          error: 'Invalid dataset profile payload. Please upload a valid CSV or Excel file.',
        });
        return;
      }

      const ai = getAiClient();
      const totalCols = payload.dataset_info.total_columns;
      const includedCols = payload.dataset_info.columns_included_in_summary;
      const isWide = totalCols > includedCols;

      const systemInstruction = `You are a Principal Data Scientist and Enterprise Analytics Architect. Analyze the provided dataset metadata, summary statistics, missing value report, sample rows, and any user-provided Custom Business Goal / Context. Every single recommendation, column reference, algorithm ranking, statistical test, and risk assessment MUST be 100% grounded in the exact column names, data types, sample sizes, and patterns present in this specific dataset. ${
        isWide
          ? `Note: This is a wide dataset (${totalCols} total columns; top ${includedCols} summarized); explicitly account for high-dimensionality feature selection.`
          : ''
      } If a custom business goal is provided, prioritize objectives, features, statistical tests, and KPIs aligned with that goal.`;

      const userPrompt = `Perform a comprehensive, dataset-specific data science and business analytics strategy analysis on this uploaded dataset:\n\n${JSON.stringify(
        payload,
        null,
        2
      )}`;

      const response = await generateWithBackoff(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: userPrompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: strategyResponseSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'The AI model returned an empty response.' });
        return;
      }

      const strategy = JSON.parse(rawText);
      res.json({
        model: MODEL_NAME,
        strategy,
      });
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'statusCode' in err
          ? Number((err as { statusCode?: unknown }).statusCode)
          : typeof err === 'object' && err !== null && 'status' in err
            ? Number((err as { status?: unknown }).status)
            : 500;
      const message =
        err instanceof Error ? err.message : 'Unexpected server error while generating AI strategy.';
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const isBuiltServer = path.basename(__filename) === 'server.js';
  const distDir = isBuiltServer ? __dirname : path.resolve(__dirname, 'dist');
  const useStaticDist = process.env.NODE_ENV === 'production' || isBuiltServer;

  if (!useStaticDist) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
