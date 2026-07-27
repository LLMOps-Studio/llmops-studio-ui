import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import axios from 'axios';

import { SchemaLab } from '../SchemaLab';

vi.mock('axios');

describe('SchemaLab', () => {
  beforeEach(() => {
    vi.mocked(axios.post).mockReset();
  });

  it('renders with the default CV text and no custom schema fields', () => {
    render(<SchemaLab />);

    expect(screen.getByText('Schema Lab')).toBeInTheDocument();
    expect(screen.queryByText('Add field')).not.toBeInTheDocument();
  });

  it('reveals the field builder when the custom-schema toggle is checked', () => {
    render(<SchemaLab />);

    const toggle = screen.getByLabelText('Custom schema');
    fireEvent.click(toggle);

    expect(screen.getByText('Add field')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('field_name')).toBeInTheDocument();
  });

  it('extracts using the raw_text payload and shows the result', async () => {
    vi.mocked(axios.post).mockResolvedValueOnce({
      data: { extracted_data: { name: 'John Doe' } },
    });

    render(<SchemaLab />);
    fireEvent.click(screen.getByText('Enforce Schema'));

    expect(await screen.findByText(/John Doe/)).toBeInTheDocument();
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/extract'),
      expect.objectContaining({ raw_text: expect.any(String) }),
    );
  });
});
