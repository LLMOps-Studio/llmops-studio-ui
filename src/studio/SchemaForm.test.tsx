import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { SchemaForm } from './SchemaForm';

const SCORER = { name: 'contains', labels: [] as string[] };
const SCHEMA = {
  type: 'object',
  properties: {
    scorer: { title: 'Scorer', type: 'object', properties: { name: { type: 'string' } }, default: SCORER },
    rates: { title: 'Rates', type: 'object', additionalProperties: { type: 'number' } },
  },
};

function Form({ start, original }: { start: Record<string, unknown>; original?: Record<string, unknown> }) {
  const [value, setValue] = useState(start);
  return (
    <>
      <SchemaForm schema={SCHEMA} value={value} onChange={setValue} original={original} />
      <output>{JSON.stringify(value)}</output>
    </>
  );
}
const value = () => JSON.parse(screen.getByRole('status').textContent!) as Record<string, unknown>;

describe('SchemaForm', () => {
  it('brings back a JSON value that was deleted or broken', async () => {
    const own = { name: 'label_set', labels: ['yes', 'no'] };
    render(<Form start={{ scorer: own }} original={{ scorer: own }} />);
    const box = screen.getByRole('textbox', { name: /Scorer/ });
    expect(screen.queryByRole('button', { name: 'Restore: Scorer' })).not.toBeInTheDocument();

    await userEvent.clear(box);
    expect(value().scorer).toBeUndefined();
    await userEvent.click(screen.getByRole('button', { name: 'Restore: Scorer' }));
    expect(value().scorer).toEqual(own);
    expect(screen.getByRole('textbox', { name: /Scorer/ })).toHaveValue(JSON.stringify(own, null, 2));

    await userEvent.type(screen.getByRole('textbox', { name: /Scorer/ }), 'x');
    expect(screen.getByText('Not valid JSON.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Restore: Scorer' }));
    expect(screen.queryByText('Not valid JSON.')).not.toBeInTheDocument();
  });

  it('goes back to the default, and offers an example when there is none', async () => {
    render(<Form start={{}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Restore: Scorer' }));
    await userEvent.click(screen.getByRole('button', { name: 'Fill an example: Rates' }));
    expect(value()).toEqual({ scorer: SCORER, rates: { match: 0.7 } });
  });
});
