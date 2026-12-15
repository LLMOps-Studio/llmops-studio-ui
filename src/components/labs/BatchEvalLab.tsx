import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { api } from '../../api/client';
import { motion } from 'motion/react';
import { Play, Database, UploadCloud, BarChart2, CheckCircle, XCircle } from 'lucide-react';
import { RAG_LAB_URL } from '../../lib/config';
import { AnimatedNumber } from '../ui/AnimatedNumber';

interface DatasetItem {
  query: string;
  expected_output: string;
}

interface ModelMetrics {
  total_tested: number;
  format_violations: number;
  strict_accuracy_percentage: number;
  format_penalty_percentage: number;
}

interface DetailedResultItem {
  query: string;
  expected: string;
  actual: string;
  format_valid: boolean;
}

interface ModelResult {
  metrics: ModelMetrics;
  detailed_results: DetailedResultItem[];
}

interface PairwiseComparison {
  model_a: string;
  model_b: string;
  p_value: number;
  effect_size: number;
  method: string;
}

interface BatchEvalResponse {
  status: string;
  results_by_model: Record<string, ModelResult>;
  comparisons: PairwiseComparison[];
}

export const BatchEvalLab: React.FC = () => {
  const [rawText, setRawText] = useState<string>(
    "ACME refund policy: customers can return an item within 45 days of delivery. Refunds go to the original payment method within 5 business days. Opened software is not refundable."
  );

  const [dataset, setDataset] = useState<DatasetItem[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);

  const [availableModels, setAvailableModels] = useState<string[]>(['phi3:latest']);
  const [selectedModels, setSelectedModels] = useState<string[]>(['phi3:latest']);

  const [isEvaluating, setIsEvaluating] = useState(false);
  const [results, setResults] = useState<BatchEvalResponse | null>(null);
  const [viewingModel, setViewingModel] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<{title: string, message: string, type: 'error' | 'success'} | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-Discovery: Fetch available Ollama models on mount
  useEffect(() => {
    const fetchModels = async () => {
      try {
        // Models of the gateway, through studio-core on the same origin.
        const { models } = (await api.GET('/api/v1/models')).data ?? { models: [] };
        if (models.length > 0) {
          setAvailableModels(models);
          setSelectedModels([models[0]]);
        }
      } catch (err) {
        console.warn("Auto-discovery failed, utilizing fallback models.", err);
      }
    };
    fetchModels();
  }, []);

  const toggleModel = (model: string) => {
    setSelectedModels(prev =>
      prev.includes(model) ? prev.filter(m => m !== model) : [...prev, model]
    );
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const parsed = JSON.parse(content);

        if (Array.isArray(parsed) && parsed.every(item => 'query' in item && 'expected_output' in item)) {
          setDataset(parsed);
          setToastMessage({ title: 'Dataset Loaded', message: `Successfully parsed ${parsed.length} items.`, type: 'success' });
          setTimeout(() => setToastMessage(null), 3000);
        } else {
          throw new Error("Invalid schema. Ensure JSON is an array of { query, expected_output } objects.");
        }
      } catch (error: any) {
        setDataset([]);
        setFileName(null);
        setToastMessage({ title: 'Parsing Error', message: error.message || 'Failed to parse JSON dataset.', type: 'error' });
      }
    };

    reader.readAsText(file);
  };

  const handleRunBatchEvaluation = async () => {
    if (dataset.length === 0) {
      setToastMessage({ title: 'Validation Error', message: 'Please upload a valid Golden Dataset first.', type: 'error' });
      return;
    }
    if (selectedModels.length === 0) {
      setToastMessage({ title: 'Validation Error', message: 'Select at least one model to evaluate.', type: 'error' });
      return;
    }

    setIsEvaluating(true);
    setResults(null);
    setViewingModel(null);
    setToastMessage(null);

    try {
      const payload = {
        experiment_name: "golden_dataset_eval",
        raw_text: rawText,
        dataset: dataset,
        models: selectedModels,
        chunk_size: 300,
        chunk_overlap: 30
      };

      const response = await axios.post(`${RAG_LAB_URL}/batch-evaluate`, payload);
      setResults(response.data);
      setViewingModel(Object.keys(response.data.results_by_model)[0] ?? null);

      setToastMessage({ title: 'Batch Evaluation Complete', message: 'Regression test executed successfully.', type: 'success' });
      setTimeout(() => setToastMessage(null), 4000);

    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || err.message || 'Batch execution failed';
      setToastMessage({ title: 'Execution Failed', message: errorMsg, type: 'error' });
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleExportCsv = () => {
    if (!results) return;
    const header = ['model', 'index', 'query', 'expected', 'actual', 'format_valid'];
    const rows: string[] = [];
    Object.entries(results.results_by_model).forEach(([model, modelResult]) => {
      modelResult.detailed_results.forEach((item, idx) => {
        rows.push([
          JSON.stringify(model),
          idx,
          JSON.stringify(item.query ?? ''),
          JSON.stringify(item.expected ?? ''),
          JSON.stringify(item.actual ?? ''),
          item.format_valid
        ].join(','));
      });
    });
    const summary = Object.entries(results.results_by_model).flatMap(([model, modelResult]) => [
      `# ${model},strict_accuracy_percentage,${modelResult.metrics.strict_accuracy_percentage}`,
      `# ${model},format_penalty_percentage,${modelResult.metrics.format_penalty_percentage}`,
      `# ${model},format_violations,${modelResult.metrics.format_violations}`,
      `# ${model},total_tested,${modelResult.metrics.total_tested}`,
    ]);
    const comparisonLines = results.comparisons.map(c =>
      `# comparison,${c.model_a} vs ${c.model_b},p_value=${c.p_value},effect_size=${c.effect_size},method=${c.method}`
    );
    const csv = [...summary, ...comparisonLines, header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `batch_eval_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const modelNames = results ? Object.keys(results.results_by_model) : [];
  const viewingResult = viewingModel && results ? results.results_by_model[viewingModel] : null;

  return (
    <div className="h-full w-full p-6 bg-gray-50 dark:bg-gray-950 overflow-y-auto font-sans relative">

      {/* GLOBAL TOAST NOTIFICATION */}
      {toastMessage && (
        <div className={`absolute top-6 right-6 z-[100] flex items-start p-4 w-80 shadow-2xl rounded-xl border-l-4 animate-in slide-in-from-top-5 fade-in duration-300
          ${toastMessage.type === 'error' ? 'bg-white dark:bg-gray-800 border-red-500 text-red-600' : 'bg-white dark:bg-gray-800 border-green-500 text-green-600'}`}>
          <div className="flex-1">
            <h3 className="font-bold text-sm">{toastMessage.title}</h3>
            <p className="text-xs mt-1 text-gray-600 dark:text-gray-300">{toastMessage.message}</p>
          </div>
          <button onClick={() => setToastMessage(null)} className="text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors">✖</button>
        </div>
      )}

      {/* GLOBAL LOADING OVERLAY */}
      {isEvaluating && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-white/60 dark:bg-gray-950/60 backdrop-blur-[2px] animate-in fade-in duration-300">
          <div className="flex flex-col items-center bg-white dark:bg-gray-900 p-8 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800">
            <div className="w-12 h-12 border-4 border-gray-200 dark:border-gray-700 border-t-emerald-500 rounded-full animate-spin mb-4"></div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">Executing Batch Regression</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 text-center max-w-[280px]">
              Evaluating {dataset.length} items against {selectedModels.length} model{selectedModels.length !== 1 ? 's' : ''} to determine Format Penalty.<br/><br/>
              <span className="font-semibold text-amber-600 dark:text-amber-500">Please do not refresh the page.</span>
            </p>
          </div>
        </div>
      )}

      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <Database className="text-emerald-500" />
          Batch Evaluation Lab
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Determine LLM Catastrophic Forgetting and Strict Format Adherence (Label Contracts) using a Golden Dataset. Select multiple models to compare them side by side.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT COLUMN: CONFIGURATION */}
        <div className="col-span-1 space-y-6">
          <div className="bg-white dark:bg-gray-900 p-5 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4">Test Configuration</h3>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Target Models (Ollama)</label>
                <div className="w-full p-2 bg-gray-50 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg max-h-40 overflow-y-auto">
                  {availableModels.map(model => (
                    <label key={model} className="flex items-center gap-2 px-2 py-1.5 text-sm text-gray-900 dark:text-white cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 rounded">
                      <input
                        type="checkbox"
                        checked={selectedModels.includes(model)}
                        onChange={() => toggleModel(model)}
                        className="accent-emerald-600"
                      />
                      {model}
                    </label>
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {selectedModels.length > 1
                    ? `${selectedModels.length} models selected -- results will include a pairwise McNemar comparison.`
                    : 'Select 2+ models to compare them against each other.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Knowledge Base Context</label>
                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  className="w-full p-3 bg-gray-50 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white h-32 resize-none focus:ring-2 focus:ring-emerald-500 outline-none transition-colors"
                  placeholder="Enter the reference text here..."
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">Golden Dataset (JSON Array)</label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className={`w-full p-6 border-2 border-dashed rounded-xl flex flex-col items-center justify-center cursor-pointer transition-colors
                    ${fileName ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' : 'border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800'}`}
                >
                  <UploadCloud className={`mb-2 ${fileName ? 'text-emerald-500' : 'text-gray-400'}`} size={32} />
                  <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                    {fileName ? fileName : 'Click to upload dataset (.json)'}
                  </span>
                  <span className="text-xs text-gray-500 mt-1">{'Requires: [{ "query": "...", "expected_output": "..." }]'}</span>
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                  />
                </div>
              </div>

              <motion.button
                onClick={handleRunBatchEvaluation}
                disabled={isEvaluating || dataset.length === 0 || selectedModels.length === 0}
                whileTap={{ scale: 0.96 }}
                whileHover={{ scale: isEvaluating || dataset.length === 0 || selectedModels.length === 0 ? 1 : 1.01 }}
                className={`w-full py-3 mt-4 rounded-xl font-bold text-white shadow-md transition-colors flex justify-center items-center gap-2
                  ${(isEvaluating || dataset.length === 0 || selectedModels.length === 0) ? 'bg-gray-400 dark:bg-gray-700 cursor-not-allowed opacity-70' : 'bg-emerald-600 hover:bg-emerald-700'}`}
              >
                <span className="flex items-center gap-2"><Play size={16} /> Execute Batch Regression</span>
              </motion.button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: RESULTS */}
        <div className="col-span-1 lg:col-span-2">
          <div className="bg-white dark:bg-gray-900 p-5 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 min-h-[600px] flex flex-col relative">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2"><BarChart2 className="text-emerald-500" /> Evaluation Telemetry</span>
              {results && (
                <button
                  onClick={handleExportCsv}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                >
                  Export CSV
                </button>
              )}
            </h3>

            {!results && !isEvaluating && (
              <div className="flex-1 flex flex-col items-center justify-center text-gray-400 dark:text-gray-500 bg-gray-50 dark:bg-gray-800/50 rounded-xl border border-dashed border-gray-300 dark:border-gray-700">
                <Database size={48} className="mb-4 opacity-30" />
                <p className="text-sm">Upload a dataset and execute the pipeline to generate telemetry.</p>
              </div>
            )}

            {results && !isEvaluating && (
              <div className="flex-1 flex flex-col animate-in slide-in-from-bottom-4 duration-300 gap-6">

                {/* MODEL COMPARISON TABLE */}
                <div className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
                  <div className="bg-gray-100 dark:bg-gray-800 px-4 py-2 border-b border-gray-200 dark:border-gray-700">
                    <span className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase">Model Comparison</span>
                  </div>
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-900">
                      <tr>
                        <th className="px-4 py-2 font-semibold border-b border-gray-200 dark:border-gray-800">Model</th>
                        <th className="px-4 py-2 font-semibold border-b border-gray-200 dark:border-gray-800">Strict Accuracy</th>
                        <th className="px-4 py-2 font-semibold border-b border-gray-200 dark:border-gray-800">Format Penalty</th>
                        <th className="px-4 py-2 font-semibold border-b border-gray-200 dark:border-gray-800">Violations / Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                      {modelNames.map(model => {
                        const metrics = results.results_by_model[model].metrics;
                        return (
                          <tr key={model} className="bg-white dark:bg-gray-900">
                            <td className="px-4 py-2 font-mono text-xs text-gray-800 dark:text-gray-200">{model}</td>
                            <td className="px-4 py-2 font-mono text-emerald-700 dark:text-emerald-300 font-semibold">
                              <AnimatedNumber value={metrics.strict_accuracy_percentage} suffix="%" />
                            </td>
                            <td className="px-4 py-2 font-mono text-red-600 dark:text-red-400 font-semibold">
                              <AnimatedNumber value={metrics.format_penalty_percentage} suffix="%" />
                            </td>
                            <td className="px-4 py-2 font-mono text-gray-600 dark:text-gray-400">
                              {metrics.format_violations} / {metrics.total_tested}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* PAIRWISE SIGNIFICANCE TABLE */}
                {results.comparisons.length > 0 && (
                  <div className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
                    <div className="bg-gray-100 dark:bg-gray-800 px-4 py-2 border-b border-gray-200 dark:border-gray-700">
                      <span className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase">Pairwise Significance (McNemar)</span>
                    </div>
                    <table className="w-full text-sm text-left">
                      <thead className="text-xs text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-900">
                        <tr>
                          <th className="px-4 py-2 font-semibold border-b border-gray-200 dark:border-gray-800">Model A</th>
                          <th className="px-4 py-2 font-semibold border-b border-gray-200 dark:border-gray-800">Model B</th>
                          <th className="px-4 py-2 font-semibold border-b border-gray-200 dark:border-gray-800">p-value</th>
                          <th className="px-4 py-2 font-semibold border-b border-gray-200 dark:border-gray-800">Effect Size</th>
                          <th className="px-4 py-2 font-semibold border-b border-gray-200 dark:border-gray-800">Significant?</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                        {results.comparisons.map((c, idx) => (
                          <tr key={idx} className="bg-white dark:bg-gray-900">
                            <td className="px-4 py-2 font-mono text-xs text-gray-800 dark:text-gray-200">{c.model_a}</td>
                            <td className="px-4 py-2 font-mono text-xs text-gray-800 dark:text-gray-200">{c.model_b}</td>
                            <td className="px-4 py-2 font-mono text-gray-700 dark:text-gray-300">{c.p_value.toFixed(4)}</td>
                            <td className="px-4 py-2 font-mono text-gray-700 dark:text-gray-300">{c.effect_size.toFixed(2)}</td>
                            <td className="px-4 py-2">
                              {c.p_value < 0.05 ? (
                                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Yes (p&lt;0.05)</span>
                              ) : (
                                <span className="text-xs text-gray-500 dark:text-gray-400">No</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* DETAILED RESULTS TABLE, per model */}
                <div className="flex-1 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden flex flex-col min-h-[300px]">
                  <div className="bg-gray-100 dark:bg-gray-800 px-4 py-2 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase">
                      Trajectory Logs {viewingResult && `(${viewingResult.metrics.total_tested} items)`}
                    </span>
                    {modelNames.length > 1 && (
                      <select
                        value={viewingModel ?? ''}
                        onChange={(e) => setViewingModel(e.target.value)}
                        className="text-xs p-1.5 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg text-gray-900 dark:text-white"
                      >
                        {modelNames.map(model => (
                          <option key={model} value={model}>{model}</option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className="flex-1 overflow-y-auto bg-gray-50 dark:bg-gray-950 p-0">
                    <table className="w-full text-sm text-left">
                      <thead className="text-xs text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-900 sticky top-0 shadow-sm">
                        <tr>
                          <th className="px-4 py-3 font-semibold border-b border-gray-200 dark:border-gray-800">Expected Contract</th>
                          <th className="px-4 py-3 font-semibold border-b border-gray-200 dark:border-gray-800">LLM Generation</th>
                          <th className="px-4 py-3 font-semibold border-b border-gray-200 dark:border-gray-800 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                        {viewingResult?.detailed_results.map((item, idx) => (
                          <tr key={idx} className="bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                            <td className="px-4 py-3 font-mono text-xs text-gray-700 dark:text-gray-300 max-w-[150px] truncate" title={item.expected}>
                              {item.expected}
                            </td>
                            <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400 max-w-[250px] truncate" title={item.actual}>
                              {item.actual}
                            </td>
                            <td className="px-4 py-3 flex justify-center">
                              {item.format_valid ? (
                                <CheckCircle className="text-emerald-500" size={18} />
                              ) : (
                                <XCircle className="text-red-500" size={18} />
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
