import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentPropsWithoutRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NoteEditor } from './index';

vi.mock('next/navigation', () => ({ useRouter: () => ({ back: vi.fn() }) }));
vi.mock('next/link', () => ({ default: (props: ComponentPropsWithoutRef<'a'>) => <a {...props} /> }));
vi.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ from: vi.fn() }) }));
vi.mock('@/lib/offline/sync-queue', () => ({ enqueueOfflineItem: vi.fn() }));
vi.mock('@/components/features/ocr/ScanUpload', () => ({ ScanUpload: () => null }));

const originalCommand = Object.getOwnPropertyDescriptor(document, 'execCommand');
afterEach(() => {
  cleanup();
  if (originalCommand) Object.defineProperty(document, 'execCommand', originalCommand);
  else Reflect.deleteProperty(document, 'execCommand');
});

describe('NoteEditor visual toolbar', () => {
  it('keeps selected text visually bold with markers present only in the saved Markdown source', () => {
    // jsdom has no browser editing engine. Simulate its standard bold element,
    // exercising the real NoteEditor selection, toolbar and serialization logic.
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: vi.fn((command: string) => {
        if (command !== 'bold') return true;
        const selection = window.getSelection()!;
        const range = selection.getRangeAt(0);
        range.surroundContents(document.createElement('b'));
        return true;
      }),
    });
    render(<NoteEditor note={{ id: 'n1', title: 'New Note', content: 'hello Husnain Noor', style: 'handwritten' }} />);
    const editor = screen.getByRole('textbox', { name: 'Note content' });
    expect(editor.getAttribute('contenteditable')).toBe('true');
    const text = editor.firstElementChild!.firstChild!;
    const range = document.createRange();
    range.setStart(text, 6);
    range.setEnd(text, 18);
    editor.focus();
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);
    fireEvent.mouseUp(editor);
    fireEvent.click(screen.getByRole('button', { name: 'Bold' }));
    expect(editor.querySelector('b')?.textContent).toBe('Husnain Noor');
    expect(editor.textContent).toBe('hello Husnain Noor');
    fireEvent.click(screen.getByRole('button', { name: 'Markdown', exact: true }));
    const source = screen.getByPlaceholderText('Start writing here, or use the scan button to scan a textbook page') as HTMLTextAreaElement;
    expect(source.value).toBe('hello **Husnain Noor**');
    fireEvent.click(screen.getByRole('button', { name: 'Visual', exact: true }));
    expect(screen.getByRole('textbox', { name: 'Note content' }).querySelector('strong')?.textContent).toBe('Husnain Noor');
  });

  it('opens advanced Markdown as exact untouched source', () => {
    const content = 'Equation $x^2$\n```python\nprint("x")\n```';
    render(<NoteEditor note={{ id: 'n2', title: 'Math', content }} />);
    expect((screen.getByPlaceholderText('Start writing here, or use the scan button to scan a textbook page') as HTMLTextAreaElement).value).toBe(content);
    expect((screen.getByRole('button', { name: 'Visual', exact: true }) as HTMLButtonElement).disabled).toBe(true);
  });
});
