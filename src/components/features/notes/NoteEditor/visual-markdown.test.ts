import { afterEach, describe, expect, it } from 'vitest';
import { parseVisualNote, renderVisualNote, serializeVisualNote } from './visual-markdown';

afterEach(() => document.body.replaceChildren());

describe('Note visual formatting', () => {
  it.each([
    '',
    'Hello\n\n**Husnain Noor**\n',
    '## Heading\n- one\n- **two**\nسلام **دنیا**',
    'Plain text with  two spaces',
  ])('round-trips existing notes exactly: %s', markdown => {
    const root = document.createElement('div');
    expect(renderVisualNote(root, markdown)).toBe(true);
    expect(serializeVisualNote(root)).toBe(markdown);
    expect(root.textContent).not.toContain('**');
  });

  it.each(['`code`', '```js\nfoo\n```', '$x^2$', '<img src=x>', '[link](https://example.com)', 'ordinary *italic* text', '# Heading', '1. item'])(
    'keeps unsupported source intact: %s', markdown => {
      const root = document.createElement('div');
      root.textContent = 'untouched';
      expect(parseVisualNote(markdown)).toBeNull();
      expect(renderVisualNote(root, markdown)).toBe(false);
      expect(root.textContent).toBe('untouched');
    },
  );

  it('serializes the actual bold element produced by a browser editing operation', () => {
    const root = document.createElement('div');
    renderVisualNote(root, 'plain bold text');
    const line = root.firstElementChild!;
    const range = document.createRange();
    range.setStart(line.firstChild!, 6);
    range.setEnd(line.firstChild!, 10);
    const strong = document.createElement('b');
    range.surroundContents(strong);
    expect(strong.textContent).toBe('bold');
    expect(root.textContent).toBe('plain bold text');
    expect(serializeVisualNote(root)).toBe('plain **bold** text');
    expect(renderVisualNote(root, serializeVisualNote(root))).toBe(true);
    expect(root.querySelector('strong')?.textContent).toBe('bold');
  });

  it('never executes or inserts raw HTML from note content', () => {
    const root = document.createElement('div');
    renderVisualNote(root, '**safe note**');
    expect(root.querySelector('strong')?.textContent).toBe('safe note');
    expect(renderVisualNote(root, '<script>alert(1)</script>')).toBe(false);
    expect(root.querySelector('script')).toBeNull();
  });
});
