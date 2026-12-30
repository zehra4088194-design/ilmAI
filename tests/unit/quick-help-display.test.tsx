import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AiAnswerRenderer } from '@/components/features/ai/AiAnswerRenderer';
import { buildStaticPreview, companionCss, isPreviewableHtml } from '@/components/features/ai/QuickHelpAnswer/static-preview';

describe('Quick Help presentation only', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver',class { observe(){} unobserve(){} disconnect(){} });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {writeText: vi.fn().mockResolvedValue(undefined)} });
    Object.defineProperty(HTMLDialogElement.prototype,'showModal',{configurable:true,value:function(this:HTMLDialogElement){this.setAttribute('open','')}});
    Object.defineProperty(HTMLDialogElement.prototype,'close',{configurable:true,value:function(this:HTMLDialogElement){this.removeAttribute('open');this.dispatchEvent(new Event('close'))}});
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('styles only Arabic-script response text, preserving English, code and the ordinary renderer', () => {
    const content='### کیا مدد چاہیے؟\n\nHello دنیا, physics.\n\n```text\nیہ literal code\n```';
    const result=render(<AiAnswerRenderer content={content} card={false} quickHelp/>);
    expect(result.container.querySelectorAll('.quick-help-urdu')).toHaveLength(2);
    expect(screen.getByText('دنیا')).toHaveAttribute('lang','ur');
    expect(screen.getByText('دنیا').closest('p')).toHaveAttribute('dir','auto');
    expect(result.container.querySelector('pre .quick-help-urdu')).toBeNull();
    expect(screen.getByText('Hello', {exact:false})).toBeInTheDocument();
    result.rerender(<AiAnswerRenderer content={content} card={false}/>);
    expect(result.container.querySelector('.quick-help-urdu')).toBeNull();
    expect(screen.queryByRole('button',{name:/copy code/i})).toBeNull();
  });

  it('copies exact highlighted code and plain fenced text without rendering code as markup', async () => {
    const code='const x = "<b>hello</b>";';
    const content= '```javascript\n'+code+'\n```\n\n```text\nplain text\nline 2\n```';
    render(<AiAnswerRenderer content={content} card={false} quickHelp/>);
    const buttons=screen.getAllByRole('button',{name:'Copy code or text'});
    fireEvent.click(buttons[0]);
    await waitFor(()=>expect(navigator.clipboard.writeText).toHaveBeenCalledWith(code));
    fireEvent.click(buttons[1]);
    await waitFor(()=>expect(navigator.clipboard.writeText).toHaveBeenCalledWith('plain text\nline 2'));
    expect(screen.queryByRole('button',{name:'Preview HTML'})).toBeNull();
  });

  it('opens a sandboxed static HTML preview only on click with sibling CSS', () => {
    const content='```html\n<html><head><link href="style.css" rel="stylesheet"></head><body><h1>Cake</h1></body></html>\n```\n\n```css\nh1 {color: red;}\n```';
    render(<AiAnswerRenderer content={content} card={false} quickHelp/>);
    expect(screen.queryByTitle('Static HTML visual preview')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Preview HTML'}));
    const frame=screen.getByTitle('Static HTML visual preview');
    expect(frame).toHaveAttribute('sandbox','');
    expect(frame.getAttribute('srcdoc')).toContain('<h1>Cake</h1>');
    expect(frame.getAttribute('srcdoc')).toContain('h1 {color: red;}');
    expect(frame.getAttribute('srcdoc')).not.toContain('style.css');
    expect(frame.getAttribute('srcdoc')).toContain("script-src 'none'");
  });

  it('preserves KaTeX markup and existing visual chart conversion', () => {
    const content='اردو $x^2$\n\n```chart\n'+JSON.stringify({type:'bar',title:'Example chart',series:[{name:'A',data:[{x:'X',y:5}]}]})+'\n```';
    const view=render(<AiAnswerRenderer content={content} card={false} quickHelp/>);
    expect(view.container.querySelector('.katex')).not.toBeNull();
    expect(view.container.querySelector('.katex .quick-help-urdu')).toBeNull();
    expect(screen.getByText('Example chart')).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Copy code or text'})).toBeNull();
  });

  it('does not change the existing chart behavior or show a preview for unrelated code', () => {
    const content='```json\n{"x":1}\n```';
    render(<AiAnswerRenderer content={content} card={false} quickHelp/>);
    expect(screen.queryByRole('button',{name:'Preview HTML'})).toBeNull();
    expect(screen.getByRole('button',{name:'Copy code or text'})).toBeInTheDocument();
  });
});

describe('Static preview isolation',()=>{
  it('rejects document navigation, external resources, scripts and active embeds',()=>{
    const doc=buildStaticPreview('<meta http-equiv="refresh" content="0;url=https://evil.invalid"><script>alert(1)</script><img src="https://evil.invalid/img" onerror="alert(1)"><a href="https://evil.invalid">click</a><iframe src="/private"></iframe><svg><script>bad</script></svg><form action="/private"><input name="secret" /></form><div onclick="bad()" style="color:red">ok</div>','h1:after{content:"</style><script>bad</script>"}');
    expect(doc).not.toContain('evil.invalid');
    expect(doc).not.toContain('<script');
    expect(doc).not.toContain('onclick');
    expect(doc).not.toContain('<iframe');
    expect(doc).not.toContain('<form');
    expect(doc).not.toContain('<svg');
    expect(doc).toContain("default-src 'none'");
    expect(doc).toContain("form-action 'none'");
    expect(doc).toContain('>click</span>');
    expect(doc).toContain('disabled');
    expect(doc).toContain('>ok</div>');
  });
  it('limits large previews and only locates unambiguous sibling CSS',()=>{
    expect(buildStaticPreview('x'.repeat(100001))).toBeNull();
    expect(isPreviewableHtml('python','print(1)')).toBe(false);
    expect(companionCss('```html\n<div>A</div>\n```\n```css\ndiv{color:blue}\n```')).toContain('color:blue');
    expect(companionCss('```html\n<div>A</div>\n```\n```html\n<div>B</div>\n```\n```css\ndiv{color:blue}\n```')).toBe('');
  });
});
