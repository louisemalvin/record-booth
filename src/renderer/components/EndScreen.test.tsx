import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { EndScreen } from './EndScreen';

describe('EndScreen', () => {
  it('shows the thank-you immediately with its reset rail', () => {
    const markup = renderToStaticMarkup(
      <EndScreen remainingSeconds={0} />
    );

    expect(markup).toContain('Thank you');
    expect(markup).toContain('Resetting in');
  });

  it('shows the reset countdown while finalization runs in the background', () => {
    const markup = renderToStaticMarkup(
      <EndScreen remainingSeconds={15} onReset={vi.fn()} />
    );

    expect(markup).toContain('Resetting in');
    expect(markup).toContain('15');
    expect(markup).toContain('Reset now');
  });
});
