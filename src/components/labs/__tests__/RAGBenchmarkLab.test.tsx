import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import axios from 'axios';

import { RAGBenchmarkLab } from '../RAGBenchmarkLab';

vi.mock('axios');

describe('RAGBenchmarkLab', () => {
  beforeEach(() => {
    vi.mocked(axios.get).mockReset();
    vi.mocked(axios.post).mockReset();
    // Model auto-discovery on mount -- reject so the component keeps its
    // fallback model list, matching what happens with no reachable backend.
    vi.mocked(axios.get).mockRejectedValue(new Error('connection refused'));
  });

  it('renders the grid configuration form', () => {
    render(<RAGBenchmarkLab />);

    expect(screen.getByText('RAG Benchmark Lab')).toBeInTheDocument();
    expect(screen.getByText('Run Benchmark')).toBeInTheDocument();
  });

  it('runs the benchmark and displays the results table', async () => {
    vi.mocked(axios.post).mockResolvedValueOnce({
      data: {
        results: [
          {
            run_name: 'chunk_100_overlap_10_phi3',
            avg_faithfulness: 0.9,
            avg_relevance: 0.85,
            avg_latency: 1.2,
          },
        ],
      },
    });

    render(<RAGBenchmarkLab />);
    fireEvent.click(screen.getByText('Run Benchmark'));

    expect(await screen.findByText('chunk_100_overlap_10_phi3')).toBeInTheDocument();
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/benchmark'),
      expect.objectContaining({ experiment_name: 'rag_test_01' }),
    );
  });
});
