import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AIProviderSelector } from '@/components/features/ai-selector/AIProviderSelector';

vi.mock('@/components/features/ai-selector/ProviderLogo', () => ({ ProviderLogo: () => <span /> }));
afterEach(cleanup);

describe('Quick Help panel-aligned Assistant selector', () => {
  it('anchors to the panel header and keeps menu scrollable while preserving model selection', () => {
    const onChange = vi.fn();
    const view = render(<header className="relative z-20"><AIProviderSelector provider="groq" tier="mini" isFreeTier compact panelAligned onChange={onChange} /></header>);
    const trigger = screen.getByRole('button', { name: 'Assistant · Free Lite' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByText('AI Provider').parentElement!;
    expect(menu).toHaveClass('right-2', 'overflow-y-auto');
    expect(menu).not.toHaveClass('left-0');
    expect(menu.parentElement).not.toHaveClass('relative');
    expect(menu.closest('header')).toBe(view.container.firstElementChild);
    fireEvent.click(screen.getByRole('button', {name:'Gemini Flash-Lite'}));
    expect(onChange).toHaveBeenCalledWith('gemini', 'mini');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('AI Provider')).not.toBeInTheDocument();
  });
  it('retains original left anchoring for unrelated selectors', () => {
    render(<AIProviderSelector provider="groq" tier="mini" isFreeTier onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', {name:'Assistant · Free Lite'}));
    const menu = screen.getByText('AI Provider').parentElement!;
    expect(menu).toHaveClass('left-0');
    expect(menu.parentElement).toHaveClass('relative');
    expect(menu).not.toHaveClass('right-2');
  });
});
