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

    const file = makeJsonFile([{ query: 'q1', expected_output: 'BULLISH' }]);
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
        metrics: {
          total_tested: 4,
          format_violations: 1,
          strict_accuracy_percentage: 75,
          format_penalty_percentage: 25,
        },
        detailed_results: [
          { query: 'q1', expected: 'BULLISH', actual: 'BULLISH', format_valid: true },
          { query: 'q2', expected: 'BEARISH', actual: 'maybe', format_valid: false },
        ],
      },
    });

    render(<BatchEvalLab />);

    const file = makeJsonFile([
      { query: 'q1', expected_output: 'BULLISH' },
      { query: 'q2', expected_output: 'BEARISH' },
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
      expect.objectContaining({ model: 'phi3:latest' }),
    );
  });
});
