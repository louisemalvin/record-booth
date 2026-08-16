import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ErrorScreen } from './ErrorScreen';

describe('ErrorScreen', () => {
  it('renders the mapped out-of-service reason and instruction', () => {
    const markup = renderToStaticMarkup(
      <ErrorScreen
        reason="storage-full"
      />
    );

    expect(markup).toContain('Out of service');
    expect(markup).toContain('Storage is full');
    expect(markup).toContain('Restart the booth after freeing space.');
    expect(markup).not.toContain('ENOSPC');
    expect(markup).not.toContain('visually-hidden');
  });
});
