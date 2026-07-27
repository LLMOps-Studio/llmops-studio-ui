import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import axios from 'axios';

import { PromptOpsLab } from '../PromptOpsLab';

vi.mock('axios');

describe('PromptOpsLab', () => {
  beforeEach(() => {
    vi.mocked(axios.get).mockReset();
    vi.mocked(axios.post).mockReset();
    // Model auto-discovery on mount -- reject so the component keeps its
    // fallback model list, matching what happens with no reachable backend.
    vi.mocked(axios.get).mockRejectedValue(new Error('connection refused'));
  });

  it('defaults to the "Existing version" preset mode', () => {
    render(<PromptOpsLab />);

    expect(screen.getByText('PromptOps Lab')).toBeInTheDocument();
    expect(screen.queryByLabelText('Template')).not.toBeInTheDocument();
  });

  it('reveals the template textarea when switching to "Write / edit" mode', () => {
    render(<PromptOpsLab />);

    fireEvent.click(screen.getByText('Write / edit'));

    expect(screen.getByText('Template')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('e.g. v3, experiment-a')).toBeInTheDocument();
  });

  it('runs an evaluation and displays the returned metrics', async () => {
    vi.mocked(axios.post).mockResolvedValueOnce({
      data: { results: { avg_faithfulness: 0.95, avg_relevance: 0.8 } },
    });

    render(<PromptOpsLab />);
    fireEvent.click(screen.getByText('Run Evaluation'));

    expect(await screen.findByText('0.95')).toBeInTheDocument();
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/evaluate'),
      expect.objectContaining({ prompt_version: 'v1' }),
    );
  });
});
