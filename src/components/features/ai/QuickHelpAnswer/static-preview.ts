// Static preview only. Parse into a template's inert owner document, then
// rebuild a strict allowlist; model markup is never mounted in the app DOM.
const TAGS = new Set('main article section aside header footer nav div span p h1 h2 h3 h4 h5 h6 strong b em i u s small mark code pre blockquote hr br ul ol li dl dt dd table thead tbody tfoot tr th td caption colgroup col figure figcaption form fieldset legend button label input select optgroup option textarea img a address time abbr cite kbd samp sub sup q del ins output meter progress details summary'.split(' '));
const DROP = new Set('script iframe frame frameset object embed link meta base svg math canvas audio video source track noscript template'.split(' '));
const ATTRS = new Set('class id title alt width height colspan rowspan span lang dir role placeholder value checked selected disabled type style name for open multiple required readonly min max step rows cols size maxlength minlength datetime'.split(' '));
const HTML_NS = 'http://www.w3.org/1999/xhtml';
const MAX = 100_000;
const CSS_MAX = 50_000;
const CSP = "default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src 'none'; connect-src 'none'; object-src 'none'; frame-src 'none'; media-src 'none'; form-action 'none'; base-uri 'none'";

interface Fence { info: string; source: string }
interface Stylesheet { source: string; file?: string }
interface PreviewCss { sheets: Stylesheet[]; singleDocument: boolean }

/** A name is only an identifier for matching supplied code, never a URL to fetch. */
function localCssPath(value: string): string | undefined {
  const local = value.trim().replace(/^["']|["']$/g, '');
  if (local.startsWith('//')) return undefined;
  const path = local.split(/[?#]/,1)[0].replace(/^(?:\.\/|\/)+/, '');
  return /^[\w.-]+(?:\/[\w.-]+)*\.css$/i.test(path) && !path.split('/').includes('..') ? path : undefined;
}

function fenceLanguage(info: string | undefined): string {
  const first = (info ?? '').trim().split(/\s+/,1)[0].toLowerCase();
  if (/\.css$/i.test(first)) return 'css';
  if (/\.html?$/i.test(first)) return 'html';
  return first;
}

export function isPreviewableHtml(language: string | undefined, source: string): boolean {
  if (!source.trim() || source.length > MAX) return false;
  const lang = fenceLanguage(language);
  return /^(html|htm|html5)$/.test(lang) ||
    ((!lang || /^(xml|markup)$/.test(lang)) && /^\s*(?:<!doctype\s+html\b|<(?:html|head|body|main|div|section|article|header|p|h[1-6]|button|form|nav|style)\b)/i.test(source));
}

/** Follow Markdown fence boundaries (including tilde fences, indentation and
 * CRLF). Treat longer fences as single blocks rather than misreading nested code. */
function fences(content: string): Fence[] {
  const result: Fence[] = [];
  let pending: { mark: string; size: number; indent: number; info: string; lines: string[] } | undefined;
  for (const line of content.replace(/\r\n?/g, '\n').split('\n')) {
    if (!pending) {
      const start = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(line);
      if (start && !(start[2][0] === '`' && start[3].includes('`'))) {
        pending = { mark: start[2][0], size: start[2].length, indent: start[1].length, info: start[3].trim(), lines: [] };
      }
      continue;
    }
    const end = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line);
    if (end && end[1][0] === pending.mark && end[1].length >= pending.size) {
      result.push({ info: pending.info, source: pending.lines.join('\n') });
      pending = undefined;
    } else {
      pending.lines.push(line.replace(new RegExp(`^ {0,${pending.indent}}`), ''));
    }
  }
  return result;
}

/** Include all separately supplied CSS for a single HTML example. With multiple
 * HTML examples, only unique named stylesheet files linked by that HTML apply. */
export function companionCss(content: string): PreviewCss {
  if (content.length > 300_000) return { sheets: [], singleDocument: false };
  const blocks = fences(content);
  const singleDocument = blocks.filter(m => isPreviewableHtml(m.info, m.source)).length === 1;
  const sheets: Stylesheet[] = [];
  let size = 0;
  for (const block of blocks) {
    if (fenceLanguage(block.info) !== 'css') continue;
    // Examples: css, css style.css, css filename="styles/main.css", main.css.
    const file = block.info.split(/\s+/).map(token => localCssPath(token.replace(/^(?:filename|file)=/i,''))).find(Boolean);
    if ((!singleDocument && !file) || size + block.source.length > CSS_MAX) continue;
    sheets.push({ source: block.source, file });
    size += block.source.length;
  }
  return { sheets, singleDocument };
}

function copySafeAttributes(source: Element, target: Element) {
  for (const attr of Array.from(source.attributes)) {
    if ((ATTRS.has(attr.name) || /^(?:data|aria)-[\w-]+$/.test(attr.name)) && attr.value.length <= 4000) {
      target.setAttribute(attr.name, attr.value);
    }
  }
}

// HTML fragment parsing in an <html> context keeps body attributes but not the
// outer html attributes. Read just that optional opening tag in an inert template.
function copyRootAttributes(html: string, template: HTMLTemplateElement, target: HTMLElement) {
  const opening = /^(?:\s|<!--[\s\S]*?-->|<!doctype[^>]*>)*<html(?=[\s/>])((?:"[^"]*"|'[^']*'|[^"'<>])*)>/i.exec(html);
  if (!opening) return;
  template.innerHTML = `<div${opening[1]}></div>`;
  const root = template.content.firstElementChild;
  if (root) copySafeAttributes(root, target);
}

function escapeAttribute(value: string) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function buildStaticPreview(html: string, css: string | PreviewCss = ''): string | null {
  if (html.length > MAX || (typeof css === 'string' && css.length > CSS_MAX) || typeof document === 'undefined') return null;
  const template = document.createElement('template');
  const inert = template.content.ownerDocument;
  const parsed = inert.createElement('html');
  parsed.innerHTML = html;
  const safeHtml = inert.createElement('html');
  const safeBody = inert.createElement('body');
  copyRootAttributes(html, template, safeHtml);
  const body = parsed.querySelector('body');
  if (body) copySafeAttributes(body, safeBody);

  const styles: Array<{ source: string; media?: string }> = [];
  const sheets: Stylesheet[] = typeof css === 'string' ? (css ? [{ source: css }] : []) : css.sheets;
  const singleDocument = typeof css === 'string' || css.singleDocument;
  // Resolve link references to supplied fenced stylesheets only. Never load href.
  const links = Array.from(parsed.querySelectorAll('link')).filter(link =>
    /(?:^|\s)stylesheet(?:\s|$)/i.test(link.getAttribute('rel') || '') && localCssPath(link.getAttribute('href') || ''));
  const linked = new Map<Element, Stylesheet[]>();
  const used = new Set<Stylesheet>();
  for (const link of links) {
    const path = localCssPath(link.getAttribute('href') || '');
    const named = sheets.filter(sheet => sheet.file === path && path !== undefined);
    const matching = named.length === 1 ? named : (singleDocument && links.length === 1 && named.length === 0 ? sheets.filter(sheet => !sheet.file) : []);
    linked.set(link, matching);
    matching.forEach(sheet => used.add(sheet));
  }
  if (singleDocument) {
    for (const sheet of sheets) if (!used.has(sheet)) styles.push({ source: sheet.source });
  }

  let nodes = 0;
  let size = 0;
  let tooLarge = false;
  const addStyle = (source: string, media?: string) => {
    size += source.length;
    if (size > CSS_MAX) { tooLarge = true; return; }
    styles.push({ source, media });
  };
  // Account for fallback sheets first; preserve embedded style/link cascade order.
  size = styles.reduce((sum, sheet) => sum + sheet.source.length, 0);
  const copy = (source: Node, target: HTMLElement, depth = 0): void => {
    if (++nodes > 3000 || depth > 40) return;
    if (source.nodeType === Node.TEXT_NODE) {
      target.appendChild(inert.createTextNode(source.textContent ?? ''));
      return;
    }
    if (source.nodeType !== Node.ELEMENT_NODE) return;
    const element = source as HTMLElement;
    const tag = element.localName.toLowerCase();
    if (element.namespaceURI !== HTML_NS) return;
    if (tag === 'style') {
      if (!element.getAttribute('type') || element.getAttribute('type')?.toLowerCase() === 'text/css')
        addStyle(element.textContent ?? '', element.getAttribute('media') ?? undefined);
      return;
    }
    if (tag === 'link') {
      for (const sheet of linked.get(element) || []) addStyle(sheet.source, element.getAttribute('media') ?? undefined);
      return;
    }
    if (DROP.has(tag)) return;
    if (!TAGS.has(tag)) {
      for (const child of Array.from(element.childNodes)) copy(child,target,depth+1);
      return;
    }
    const safe = inert.createElement(tag);
    copySafeAttributes(element, safe);
    // Keep the original CSS tag/attribute relationships without live behavior.
    if (tag === 'a') {
      if (element.hasAttribute('href')) safe.setAttribute('href', '#');
      safe.setAttribute('inert','');
    }
    if (tag === 'form' || ['input','select','textarea','button'].includes(tag)) safe.setAttribute('inert','');
    if (tag === 'img') {
      const src = element.getAttribute('src') ?? '';
      if (/^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/i.test(src) && src.length <= MAX)
        safe.setAttribute('src',src);
    }
    for (const child of Array.from(element.childNodes)) copy(child,safe,depth+1);
    target.appendChild(safe);
  };
  const head = parsed.querySelector('head');
  // Only CSS sources in head participate; don't display titles/head text.
  for (const child of Array.from(head?.children ?? [])) if (['style','link'].includes(child.localName)) copy(child,safeBody,0);
  for (const child of Array.from(body?.childNodes ?? [])) copy(child,safeBody,0);
  if (tooLarge || size > CSS_MAX) return null;
  // HTML raw-text closing tags must never be emitted from CSS. Escape tag-like
  // sequences without breaking CSS range queries like @media (width < 600px).
  const styleTags = styles.map(sheet => `<style${sheet.media ? ` media="${escapeAttribute(sheet.media.slice(0,4000))}"` : ''}>${sheet.source.replace(/<(?=\/?[A-Za-z!])/g,'\\3c ')}</style>`).join('');
  // Serialize only the allowlisted root attributes; insert the separate head and body.
  const root = safeHtml.outerHTML.replace(/<\/html>$/, '');
  return '<!doctype html>'+root+'<head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+CSP+'"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font-family:system-ui,sans-serif;margin:12px;overflow-wrap:anywhere}img{max-width:100%;height:auto}</style>'+styleTags+'</head>'+safeBody.outerHTML+'</html>';
}
