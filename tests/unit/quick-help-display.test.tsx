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

  it('renders a full document with linked CSS, embedded media and safe semantic attributes', () => {
    const content = '```html index.html\n<!doctype html><html class="theme" lang="en"><head><style>body{color:blue}</style><link rel="stylesheet" href="styles/main.css"><style media="(width < 900px)">a{display:block}</style></head><body class="layout" style="margin:0"><form id="login" action="https://evil.invalid"><label for="email">Email</label><input id="email" name="email" type="email"><button>Send</button></form><a href="https://evil.invalid">Open</a></body></html>\n```\n\n```css filename="styles/main.css"\nhtml.theme body.layout{display:grid} form#login{padding:12px} a[href]{color:red}\n```\n\n~~~css\nbody.layout{background:#fff}\n~~~';
    render(<AiAnswerRenderer content={content} card={false} quickHelp/>);
    fireEvent.click(screen.getByRole('button',{name:'Preview HTML'}));
    const frame=screen.getByTitle('Static HTML visual preview');
    const src=frame.getAttribute('srcdoc')!;
    expect(src).toContain('<html class="theme" lang="en">');
    expect(src).toContain('<body class="layout" style="margin:0">');
    expect(src).toContain('<form id="login" inert="">');
    expect(src).toContain('<label for="email">Email');
    expect(src).toContain('<a href="#" inert="">Open');
    expect(src).toContain('html.theme body.layout{display:grid}');
    expect(src).toContain('body.layout{background:#fff}');
    expect(src).toContain('media="(width &lt; 900px)"');
    expect(src.indexOf('body{color:blue}')).toBeLessThan(src.indexOf('html.theme body.layout'));
    expect(src).not.toContain('evil.invalid');
    expect(frame).toHaveAttribute('sandbox','');
    fireEvent.click(screen.getByRole('button',{name:'Full width preview'}));
    expect(screen.getByRole('button',{name:'Show code'})).toBeInTheDocument();
    expect(screen.getByTitle('Static HTML visual preview')).toBe(frame);
    expect(frame.getAttribute('srcdoc')).toBe(src);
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
    expect(doc).toContain('<form inert="">');
    expect(doc).not.toContain('action=');
    expect(doc).not.toContain('<svg');
    expect(doc).toContain("default-src 'none'");
    expect(doc).toContain("form-action 'none'");
    expect(doc).toContain('<a href="#" inert="">click</a>');
    expect(doc).toContain('<input name="secret" inert="">');
    expect(doc).toContain('>ok</div>');
  });
  it('keeps named styles separate for multiple HTML examples and ignores external links',()=>{
    const a='<link rel="stylesheet" href="a.css"><div class="a">A</div>';
    const b='<link rel="stylesheet" href="b.css"><div class="b">B</div>';
    const content='```html\n'+a+'\n```\n```html\n'+b+'\n```\n```css a.css\n.a{color:red}\n```\n```b.css\n.b{color:blue}\n```\n```css\nbody{color:green}\n```';
    const css=companionCss(content);
    expect(buildStaticPreview(a,css)).toContain('.a{color:red}');
    expect(buildStaticPreview(a,css)).not.toContain('.b{color:blue}');
    expect(buildStaticPreview(a,css)).not.toContain('body{color:green}');
    expect(buildStaticPreview(b,css)).toContain('.b{color:blue}');
    expect(buildStaticPreview('<link rel="stylesheet" href="https://example.test/a.css">',css)).not.toContain('.a{color:red}');
    expect(buildStaticPreview('<link rel="stylesheet" href="//a.css">',css)).not.toContain('.a{color:red}');
  });
  it('keeps CSS range queries valid while defending raw-style closing tags',()=>{
    const src=buildStaticPreview('<div data-mode="dark" style="color:red">Text</div>', '@media (width < 600px) { div { display:grid } } div:after{content:"</STYLE><script>bad</script>"}');
    expect(src).toContain('@media (width < 600px)');
    expect(src).toContain('data-mode="dark"');
    expect(src).not.toContain('<script>');
    expect(src).not.toContain('</STYLE>');
  });
  it('limits large previews and only locates unambiguous sibling CSS',()=>{
    expect(buildStaticPreview('x'.repeat(100001))).toBeNull();
    expect(isPreviewableHtml('python','print(1)')).toBe(false);
    expect(companionCss('```html\n<div>A</div>\n```\n```css\ndiv{color:blue}\n```').sheets[0].source).toContain('color:blue');
    expect(companionCss('```html\n<div>A</div>\n```\n```html\n<div>B</div>\n```\n```css\ndiv{color:blue}\n```').sheets).toEqual([]);
  });
});
