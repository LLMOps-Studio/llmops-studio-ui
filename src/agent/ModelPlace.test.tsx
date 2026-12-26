import { render, screen } from '@testing-library/react';
import { ModelPlace } from './ModelPlace';

it('tells this computer, an own Ollama and a provider apart', () => {
  render(
    <>
      <ModelPlace place={{ name: 'a', provider: 'ollama', local: true }} />
      <ModelPlace place={{ name: 'b', provider: 'ollama', local: false }} />
      <ModelPlace bare place={{ name: 'c', provider: 'groq', local: false }} />
      <ModelPlace place={{ name: 'd', provider: 'x', local: null }} />
    </>,
  );
  expect(screen.getByText('This computer')).toBeInTheDocument();
  expect(screen.getByText('Your Ollama')).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Cloud · groq' })).toBeInTheDocument();
  expect(screen.queryByText(/· x/)).not.toBeInTheDocument();
});
