// Static preview only. Parse in an inert template, then rebuild a strict allowlist
// of HTML elements; never mount original model-generated markup in the app DOM.
const TAGS = new Set('main article section aside header footer nav div span p h1 h2 h3 h4 h5 h6 strong b em i u s small mark code pre blockquote hr br ul ol li table thead tbody tfoot tr th td caption figure figcaption button label input select option textarea img a'.split(' '));
const DROP = new Set('script iframe frame frameset object embed link meta base svg math canvas audio video source track noscript template style'.split(' '));
const ATTRS = new Set('class id title alt width height colspan rowspan lang dir role aria-label placeholder value checked selected disabled type style'.split(' '));
const MAX = 100_000;
const CSS_MAX = 50_000;
const CSP = "default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src 'none'; connect-src 'none'; object-src 'none'; frame-src 'none'; media-src 'none'; form-action 'none'; base-uri 'none'";

export function isPreviewableHtml(language: string | undefined, source: string): boolean {
  if (!source.trim() || source.length > MAX) return false;
  return /^(html|htm|html5)$/i.test(language ?? '') ||
    ((!language || /^(xml|markup)$/i.test(language)) && /^\s*(?:<!doctype\s+html\b|<(?:html|head|body|main|div|section|article|header|p|h[1-6]|button)\b)/i.test(source));
}

/** Only use sibling CSS if the response contains exactly one HTML and one CSS fence. */
export function companionCss(content: string): string {
  if (content.length > 300_000) return '';
  const fenced = Array.from(content.matchAll(/^\s*```([^\n`]*)\n([\s\S]*?)^\s*```[ \t]*$/gm));
  const html = fenced.filter(m => isPreviewableHtml(m[1].trim(), m[2]));
  const css = fenced.filter(m => /^css$/i.test(m[1].trim()));
  return html.length === 1 && css.length === 1 && css[0][2].length <= CSS_MAX ? css[0][2] : '';
}

export function buildStaticPreview(html: string, css = ''): string | null {
  if (html.length > MAX || css.length > CSS_MAX || typeof document === 'undefined') return null;
  const template = document.createElement('template');
  template.innerHTML = html;
  const output = document.createElement('div');
  const styles: string[] = [];
  if (css) styles.push(css);
  let nodes = 0;
  const copy = (source: Node, target: HTMLElement, depth = 0): void => {
    if (++nodes > 3000 || depth > 40) return;
    if (source.nodeType === Node.TEXT_NODE) {
      target.appendChild(document.createTextNode(source.textContent ?? ''));
      return;
    }
    if (source.nodeType !== Node.ELEMENT_NODE) return;
    const element = source as HTMLElement;
    const tag = element.localName.toLowerCase();
    if (tag === 'style') {
      const value = element.textContent ?? '';
      if (value.length <= CSS_MAX) styles.push(value);
      return;
    }
    if (DROP.has(tag) || element.namespaceURI !== 'http://www.w3.org/1999/xhtml') return;
    if (!TAGS.has(tag)) {
      // Unknown containers and forms become noninteractive content only.
      for (const child of Array.from(element.childNodes)) copy(child,target,depth+1);
      return;
    }
    const safe = document.createElement(tag === 'a' ? 'span' : tag);
    for (const attr of Array.from(element.attributes)) {
      if (ATTRS.has(attr.name) && attr.value.length <= 4000) safe.setAttribute(attr.name,attr.value);
    }
    // No links or externally sourced media. Only bounded inline raster images.
    if (tag === 'img') {
      const src = element.getAttribute('src') ?? '';
      if (/^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/i.test(src) && src.length <= MAX)
        safe.setAttribute('src',src);
    }
    if (['input','select','textarea','button'].includes(tag)) safe.setAttribute('disabled','');
    for (const child of Array.from(element.childNodes)) copy(child,safe,depth+1);
    target.appendChild(safe);
  };
  for (const child of Array.from(template.content.childNodes)) copy(child,output,0);
  // Prevent raw style text from ever closing the style tag. CSP blocks all CSS
  // network requests and all script execution, including inline event handlers.
  const combined = styles.join('\n').slice(0,CSS_MAX).replace(/</g,'\\3c ');
  return '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+CSP+'"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font-family:system-ui,sans-serif;margin:12px;overflow-wrap:anywhere}img{max-width:100%;height:auto}'+combined+'</style></head><body>'+output.innerHTML+'</body></html>';
}
