import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RecordingPrompts } from './RecordingPrompts';

describe('RecordingPrompts rail housing', () => {
  it('owns a concealed three-question bank on first render', () => {
    const markup = renderToStaticMarkup(<RecordingPrompts />);

    expect(markup).toContain('prompts-card--concealed');
    expect(markup).toContain('id="recording-prompts-card"');
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain('inert=""');
    expect(markup.match(/class="prompt-lock"/g)).toHaveLength(3);
    expect(markup).toContain('aria-label="Show message ideas"');
    expect(markup).not.toContain('prompts-shuffle');
  });
});
