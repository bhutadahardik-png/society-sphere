const SKIP = 'button, input, select, textarea, svg, canvas, img, [role=tablist], [aria-hidden=true], [data-no-speech], .recharts-wrapper';
const BLOCKS = new Set(['P', 'LI', 'H1', 'H2', 'H3', 'DIV', 'DD', 'TR', 'CAPTION', 'SECTION', 'ARTICLE', 'HEADER', 'FIGCAPTION']);

/** Turns what is on screen into sentences. Tables supply their full list in [data-speech]. */
export function readableText(root: Element): string {
  let out = '';
  const walk = (node: Node) => {
    if (node.nodeType === 3) { out += node.textContent; return; }
    if (!(node instanceof Element) || node.matches(SKIP)) return;
    const table = node.hasAttribute('data-table') ? node.querySelector('[data-speech]') : null;
    if (node.classList.contains('block')) out += '. '; // second line of a list item
    (table ?? node).childNodes.forEach(walk);
    if (node.tagName === 'DT') out += ': ';
    else if (BLOCKS.has(node.tagName)) out += '. ';
    else out += ' ';
  };
  walk(root);
  return out.replace(/\s+/g, ' ').replace(/([.।?!:])(\s*\.)+/g, '$1').replace(/^[.\s]+/, '').trim();
}

/** Browsers can cut off long speech, so it is read in short pieces. */
export function chunks(text: string, size = 180): string[] {
  const out: string[] = [];
  let current = '';
  for (const word of text.split(/\s+/)) {
    if (current && current.length + word.length + 1 > size) { out.push(current); current = ''; }
    current += current ? ` ${word}` : word;
    if (/[.।?!]$/.test(word) && current.length > size / 2) { out.push(current); current = ''; }
  }
  if (current) out.push(current);
  return out;
}
