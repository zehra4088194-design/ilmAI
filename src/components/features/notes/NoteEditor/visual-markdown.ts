/**
 * The visual note editor deliberately accepts only the lossless subset exposed by
 * its toolbar. Rich Markdown (math, code, links, HTML, etc.) stays in source mode.
 */
type NoteLine = { prefix: '' | '## ' | '- '; text: string };

export function parseVisualNote(markdown: string): NoteLine[] | null {
  const lines: NoteLine[] = [];
  for (const line of markdown.split('\n')) {
    // Reject syntax outside our supported subset rather than reinterpret it.
    if (/\r|\t|`|\$|[<>]|\\|\[|\]|^\s{4}|^\s*\d+[.)]\s|^\s*[+*]\s|^\s*(?:#{1,6}\s|>)/.test(line)
      && !/^## (?!#)/.test(line)) return null;
    const prefix = line.startsWith('## ') ? '## ' : line.startsWith('- ') ? '- ' : '';
    const body = line.slice(prefix.length);
    if (/[`$<>\\\[\]\t\r]/.test(body) || /(?:^|\s)_{1,2}\S|\S_{1,2}(?:\s|$)|~~/.test(body)
      || /^\s*(?:[-*_]\s*){3,}$/.test(body)) return null;
    const plain = body.replace(/\*\*([^*\n]+)\*\*/g, (match, text: string) => text.trim() === text ? '' : match);
    if (plain.includes('*')) return null;
    lines.push({ prefix, text: body });
  }
  return lines;
}

function appendInline(parent: HTMLElement, text: string) {
  const doc = parent.ownerDocument;
  if (!text) { parent.append(doc.createElement('br')); return; }
  let offset = 0;
  for (const match of text.matchAll(/\*\*([^*\n]+)\*\*/g)) {
    const index = match.index!;
    if (index > offset) parent.append(doc.createTextNode(text.slice(offset, index)));
    const strong = doc.createElement('strong');
    strong.textContent = match[1];
    parent.append(strong);
    offset = index + match[0].length;
  }
  if (offset < text.length) parent.append(doc.createTextNode(text.slice(offset)));
}

/** DOM creation only: no user-generated HTML is ever parsed or assigned. */
export function renderVisualNote(root: HTMLElement, markdown: string) {
  const lines = parseVisualNote(markdown);
  if (!lines) return false;
  const doc = root.ownerDocument;
  const children = doc.createDocumentFragment();
  let list: HTMLUListElement | null = null;
  for (const { prefix, text } of lines) {
    if (prefix === '- ') {
      if (!list) {
        list = doc.createElement('ul');
        children.append(list);
      }
      const item = doc.createElement('li');
      appendInline(item, text);
      list.append(item);
      continue;
    }
    list = null;
    const line = doc.createElement(prefix === '## ' ? 'h2' : 'div');
    appendInline(line, text);
    children.append(line);
  }
  root.replaceChildren(children);
  return true;
}

function inline(node: Node, alreadyBold = false): string {
  if (node.nodeType === 3) return node.textContent || '';
  if (!(node instanceof HTMLElement)) return '';
  if (node.tagName === 'BR') return '\n';
  const bold = node.tagName === 'B' || node.tagName === 'STRONG'
    || /^(bold|[6-9]00)$/.test(node.style.fontWeight);
  const text = Array.from(node.childNodes).map(child => inline(child, alreadyBold || bold)).join('');
  return bold && !alreadyBold && text ? text.split('\n').map(line => {
    if (!line.trim()) return line;
    // Leave surrounding spaces outside the delimiters so Markdown actually renders them.
    const leading = line.match(/^\s*/)?.[0] || '';
    const trailing = line.match(/\s*$/)?.[0] || '';
    const body = line.trim();
    return leading + '**' + body + '**' + trailing;
  }).join('\n') : text;
}

function lineText(node: HTMLElement) {
  // Browsers keep an otherwise empty editing block alive with a placeholder BR.
  const children = Array.from(node.childNodes).filter(child => child.nodeType !== 3 || child.textContent !== '');
  if (children.length === 1 && children[0] instanceof HTMLBRElement) return '';
  return Array.from(node.childNodes).map(child => inline(child)).join('');
}

/** Only text and the three supported presentation tags are serialized. */
export function serializeVisualNote(root: HTMLElement) {
  if (root.childNodes.length === 1 && root.firstChild instanceof HTMLBRElement) return '';
  const lines: string[] = [];
  let pendingInline = '';
  let pending = false;
  const flush = () => {
    if (!pending) return;
    lines.push(pendingInline);
    pendingInline = '';
    pending = false;
  };
  for (const node of Array.from(root.childNodes)) {
    if (node instanceof HTMLElement && ['DIV', 'P', 'H2', 'UL'].includes(node.tagName)) {
      flush();
      if (node.tagName === 'UL') {
        for (const item of Array.from(node.children)) {
          if (item.tagName === 'LI') lines.push('- ' + lineText(item as HTMLElement));
        }
      } else {
        lines.push((node.tagName === 'H2' ? '## ' : '') + lineText(node));
      }
    } else {
      pending = true;
      pendingInline += inline(node);
    }
  }
  flush();
  return lines.join('\n');
}
