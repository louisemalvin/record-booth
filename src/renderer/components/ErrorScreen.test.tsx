import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ErrorScreen } from './ErrorScreen';

describe('ErrorScreen', () => {
  it('renders the mapped out-of-service reason and instruction', () => {
    const markup = renderToStaticMarkup(
      <ErrorScreen
        heading="Storage is full"
        instruction="Restart the booth after freeing space."
        detail="ENOSPC: no space left on device"
      />
    );

    expect(markup).toContain('Out of service');
    expect(markup).toContain('Storage is full');
    expect(markup).toContain('Restart the booth after freeing space.');
    expect(markup).toContain('visually-hidden');
  });
});
