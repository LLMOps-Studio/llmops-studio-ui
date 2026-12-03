import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import axios from 'axios';

import { BatchEvalLab } from '../BatchEvalLab';

vi.mock('axios');

function makeJsonFile(content: unknown, name = 'dataset.json') {
  return new File([JSON.stringify(content)], name, { type: 'application/json' });
}

describe('BatchEvalLab', () => {
  beforeEach(() => {
    vi.mocked(axios.get).mockReset();
    vi.mocked(axios.post).mockReset();
    // Model auto-discovery on mount -- reject so the component keeps its
    // fallback model list, matching what happens with no reachable backend.
    vi.mocked(axios.get).mockRejectedValue(new Error('connection refused'));
  });

  it('disables the run button until a dataset is uploaded', () => {
    render(<BatchEvalLab />);

    expect(
      screen.getByText('Execute Batch Regression').closest('button'),
    ).toBeDisabled();
  });

  it('parses an uploaded golden-dataset JSON file and enables the run button', async () => {
    render(<BatchEvalLab />);

    const file = makeJsonFile([{ query: 'q1', expected_output: 'APPROVED' }]);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });

    // Wait for the "Dataset Loaded" toast, not just the filename label --
    // setFileName() is synchronous but setDataset() only resolves inside
    // FileReader's async onload, in the same handler as this toast.
    await waitFor(() =>
      expect(screen.getByText('Dataset Loaded')).toBeInTheDocument(),
    );
    expect(
      screen.getByText('Execute Batch Regression').closest('button'),
    ).toBeEnabled();
  });

  it('runs the batch evaluation and shows the accuracy metrics', async () => {
    vi.mocked(axios.post).mockResolvedValueOnce({
      data: {
        status: 'success',
        results_by_model: {
          'phi3:latest': {
            metrics: {
              total_tested: 4,
              format_violations: 1,
              strict_accuracy_percentage: 75,
              format_penalty_percentage: 25,
            },
            detailed_results: [
              { query: 'q1', expected: 'APPROVED', actual: 'APPROVED', format_valid: true },
              { query: 'q2', expected: 'REJECTED', actual: 'maybe', format_valid: false },
            ],
          },
        },
        comparisons: [],
      },
    });

    render(<BatchEvalLab />);

    const file = makeJsonFile([
      { query: 'q1', expected_output: 'APPROVED' },
      { query: 'q2', expected_output: 'REJECTED' },
    ]);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });
    // Wait for the "Dataset Loaded" toast, not just the filename label --
    // setFileName() is synchronous but setDataset() only resolves inside
    // FileReader's async onload, in the same handler as this toast.
    await waitFor(() =>
      expect(screen.getByText('Dataset Loaded')).toBeInTheDocument(),
    );

    fireEvent.click(screen.getByText('Execute Batch Regression'));

    expect(await screen.findByText('75.0%')).toBeInTheDocument();
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/batch-evaluate'),
      expect.objectContaining({ models: ['phi3:latest'] }),
    );
  });

  it('runs a multi-model evaluation and shows a pairwise comparison', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({
      data: { models: ['phi3:latest', 'qwen2.5:3b'] },
    });
    vi.mocked(axios.post).mockResolvedValueOnce({
      data: {
        status: 'success',
        results_by_model: {
          'phi3:latest': {
            metrics: {
              total_tested: 2,
              format_violations: 0,
              strict_accuracy_percentage: 100,
              format_penalty_percentage: 0,
            },
            detailed_results: [
              { query: 'q1', expected: 'APPROVED', actual: 'APPROVED', format_valid: true },
            ],
          },
          'qwen2.5:3b': {
            metrics: {
              total_tested: 2,
              format_violations: 1,
              strict_accuracy_percentage: 50,
              format_penalty_percentage: 50,
            },
            detailed_results: [
              { query: 'q1', expected: 'APPROVED', actual: 'maybe', format_valid: false },
            ],
          },
        },
        comparisons: [
          { model_a: 'phi3:latest', model_b: 'qwen2.5:3b', p_value: 0.04, effect_size: 0.5, method: 'exact' },
        ],
      },
    });

    render(<BatchEvalLab />);

    // Wait for model auto-discovery to populate the checkbox list.
    await waitFor(() => expect(screen.getByText('qwen2.5:3b')).toBeInTheDocument());
    fireEvent.click(screen.getByText('qwen2.5:3b'));

    const file = makeJsonFile([{ query: 'q1', expected_output: 'APPROVED' }]);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() =>
      expect(screen.getByText('Dataset Loaded')).toBeInTheDocument(),
    );

    fireEvent.click(screen.getByText('Execute Batch Regression'));

    expect(await screen.findByText('Pairwise Significance (McNemar)')).toBeInTheDocument();
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/batch-evaluate'),
      expect.objectContaining({ models: ['phi3:latest', 'qwen2.5:3b'] }),
    );
  });
});
