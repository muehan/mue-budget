import type { View } from './core';

export type TemplateSource = (root: Node, scope: any, view: View, rt: any) => void;

interface HtmlAttr { name: string; value: string; }
interface HtmlNode {
  type: 'element' | 'text' | 'comment';
  tag?: string;
  attrs?: HtmlAttr[];
  selfClosing?: boolean;
  children?: HtmlNode[];
  value?: string;
}

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

export function parseTemplate(html: string): HtmlNode[] {
  const root: HtmlNode[] = [];
  const stack: HtmlNode[] = [];
  let i = 0;
  const len = html.length;

  const push = (node: HtmlNode) => {
    (stack.length ? stack[stack.length - 1].children! : root).push(node);
  };

  while (i < len) {
    const lt = html.indexOf('<', i);
    if (lt === -1) {
      const text = html.slice(i);
      if (text) push({ type: 'text', value: text });
      break;
    }
    if (lt > i) {
      const text = html.slice(i, lt);
      if (text) push({ type: 'text', value: text });
    }
    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4);
      i = end === -1 ? len : end + 3;
      continue;
    }
    if (html[lt + 1] === '/' ) {
      const gt = html.indexOf('>', lt + 2);
      i = gt === -1 ? len : gt + 1;
      for (let s = stack.length - 1; s >= 0; s--) {
        if (stack[s].tag === html.slice(lt + 2, gt).trim().toLowerCase()) {
          stack.length = s;
          break;
        }
      }
      continue;
    }
    if (html[lt + 1] === '!' || html[lt + 1] === '?') {
      const gt = html.indexOf('>', lt + 1);
      i = gt === -1 ? len : gt + 1;
      continue;
    }

    const nameMatch = /^<([a-zA-Z][\w:-]*)/.exec(html.slice(lt));
    if (!nameMatch) {
      push({ type: 'text', value: '<' });
      i = lt + 1;
      continue;
    }
    const tag = nameMatch[1].toLowerCase();
    i = lt + 1 + nameMatch[1].length;
    const attrs: HtmlAttr[] = [];
    let selfClosing = false;

    while (i < len) {
      while (i < len && /\s/.test(html[i])) i++;
      if (i >= len) break;
      if (html[i] === '>') { i++; break; }
      if (html.startsWith('/>', i)) { selfClosing = true; i += 2; break; }
      const m = /^([^\s=/>]+)(?:\s*=\s*)?/.exec(html.slice(i));
      if (!m) { i++; continue; }
      const attrName = m[1];
      i += m[0].length;
      let attrValue = '';
      if (html[i] === '=') {
        i++;
        while (i < len && /\s/.test(html[i])) i++;
        if (html[i] === '"' || html[i] === "'") {
          const quote = html[i++];
          const end = html.indexOf(quote, i);
          attrValue = end === -1 ? html.slice(i) : html.slice(i, end);
          i = end === -1 ? len : end + 1;
        } else {
          const end = i;
          while (i < len && !/[\s>]/.test(html[i])) i++;
          attrValue = html.slice(end, i);
        }
      }
      attrs.push({ name: attrName, value: attrValue });
    }

    const node: HtmlNode = { type: 'element', tag, attrs, selfClosing, children: [] };
    push(node);
    if (!selfClosing && !VOID_TAGS.has(tag)) stack.push(node);
  }
  return root;
}

// ---- Expression / pipe translation ----

function splitTopLevel(src: string, sep: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let ternary = 0;
  let quote = '';
  let start = 0;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
    if (ch === '(' || ch === '[' || ch === '{') depth++;
    else if (ch === ')' || ch === ']' || ch === '}') depth--;
    else if (depth === 0 && ch === '?') ternary++;
    else if (depth === 0 && ch === ':' && ternary > 0) ternary--;
    else if (depth === 0 && ternary === 0 && ch === sep) {
      parts.push(src.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(src.slice(start));
  return parts;
}

function transformParens(src: string): string {
  let out = '';
  let start = 0;
  let depth = 0;
  let quote = '';
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
    if (ch === '(') {
      if (depth === 0) { out += src.slice(start, i + 1); start = i + 1; }
      depth++;
    } else if (ch === ')') {
      depth--;
      if (depth === 0) {
        const inner = src.slice(start, i);
        out += splitTopLevel(inner, '|').length > 1 ? translatePipes(inner) : inner;
        out += ')';
        start = i + 1;
      }
    }
  }
  return out + src.slice(start);
}

export function translatePipes(src: string): string {
  const segments = splitTopLevel(src, '|');
  let result = transformParens(segments[0]);
  for (let i = 1; i < segments.length; i++) {
    const pieces = splitTopLevel(segments[i], ':');
    const name = pieces[0].trim();
    const args = pieces.slice(1).map((a) => transformParens(a.trim()));
    result = `__p(${JSON.stringify(name)}, ${result}${args.map((a) => ', ' + a).join('')})`;
  }
  return result;
}

function parseInterpolation(text: string): Array<string | string[]> {
  const parts: Array<string | string[]> = [];
  const re = /\{\{([\s\S]*?)\}\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push([m[1].trim()]);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.length ? parts : [text];
}

const STRUCTURAL_MAP: Record<string, { directive: string; alias: string }> = {
  appIf: { directive: 'appIf', alias: 'appIf' },
  appFor: { directive: 'appFor', alias: 'appForOf' },
};

function parseFor(src: string): { expr: string; letVar: string } {
  const m = /^\s*let\s+(\w+)\s+of\s+([\s\S]+)$/.exec(src);
  return { expr: m ? m[2].trim() : src, letVar: m ? m[1] : '$implicit' };
}

function parseIf(src: string): { expr: string; elseRef?: string } {
  const m = /^([\s\S]*?);\s*else\s+(\w+)\s*$/.exec(src);
  return m ? { expr: m[1].trim(), elseRef: m[2] } : { expr: src.trim() };
}

const cache = new Map<string, TemplateSource>();

export function compileTemplate(html: string): TemplateSource {
  const cached = cache.get(html);
  if (cached) return cached;

  const nodes = parseTemplate(html);
  let counter = 0;
  const lines: string[] = ['var d = view.doc;'];
  const varName = (prefix: string) => `${prefix}${counter++}`;

  function emitNodes(list: HtmlNode[], parentVar: string): void {
    for (const node of list) {
      if (node.type === 'comment') continue;
      if (node.type === 'text') {
        if (!node.value || !node.value.trim()) continue;
        const parts = parseInterpolation(node.value);
        const t = varName('t');
        lines.push(`var ${t} = rt.text(d, ${JSON.stringify(parts)}, view);`);
        lines.push(`rt.append(${parentVar}, ${t});`);
        continue;
      }
      emitElement(node, parentVar);
    }
  }

  function emitElement(node: HtmlNode, parentVar: string): void {
    const tag = node.tag!;
    const attrs = node.attrs || [];
    const structuralAttr = attrs.find((a) => a.name.startsWith('*'));
    const refAttrs = attrs.filter((a) => a.name.startsWith('#'));
    const normalAttrs = attrs.filter((a) => !a.name.startsWith('*') && !a.name.startsWith('#'));

    if (tag === 'ng-template') {
      for (const ref of refAttrs) {
        const name = ref.name.slice(1);
        const refVar = varName('tmpl');
        lines.push(`var ${refVar} = rt.templateRef(function(root, scope, view, rt){`);
        emitNodes(node.children || [], 'root');
        lines.push(`}, view);`);
        lines.push(`rt.registerRef(view, ${JSON.stringify(name)}, ${refVar});`);
      }
      return;
    }

    if (structuralAttr) {
      const info = STRUCTURAL_MAP[structuralAttr.name.slice(1)];
      if (info) {
        const anchor = varName('a');
        const tmpl = varName('st');
        lines.push(`var ${anchor} = rt.anchor(d, ${JSON.stringify(structuralAttr.name)});`);
        lines.push(`rt.append(${parentVar}, ${anchor});`);
        lines.push(`var ${tmpl} = rt.templateRef(function(root, scope, view, rt){`);
        emitElement({ ...node, attrs: normalAttrs }, 'root');
        lines.push(`}, view${structuralAttr.name === '*appFor' ? `, ${JSON.stringify(parseFor(structuralAttr.value).letVar)}` : ''});`);
        if (structuralAttr.name === '*appFor') {
          const { expr } = parseFor(structuralAttr.value);
          lines.push(`rt.structural(${anchor}, rt.resolve.structural(${JSON.stringify(info.directive)}), view, ${tmpl}, [{alias:${JSON.stringify(info.alias)}, expr:${JSON.stringify(expr)}}]);`);
        } else {
          const { expr, elseRef } = parseIf(structuralAttr.value);
          const inputs = `[{alias:${JSON.stringify(info.alias)}, expr:${JSON.stringify(expr)}}` +
            (elseRef ? `,{alias:"appIfElse", expr:${JSON.stringify(elseRef)}, template:true}` : '') + ']';
          lines.push(`rt.structural(${anchor}, rt.resolve.structural(${JSON.stringify(info.directive)}), view, ${tmpl}, ${inputs});`);
        }
        return;
      }
    }

    const el = varName('n');
    lines.push(`var ${el} = rt.el(d, ${JSON.stringify(tag)});`);
    lines.push(`rt.append(${parentVar}, ${el});`);

    const staticAttrs: Record<string, string> = {};
    for (const attr of normalAttrs) {
      if (attr.name.startsWith('[') && attr.name.endsWith(']')) continue;
      if (attr.name.startsWith('(') && attr.name.endsWith(')')) continue;
      if (attr.value.includes('{{')) {
        lines.push(`rt.attr(${el}, ${JSON.stringify(attr.name)}, ${JSON.stringify(parseInterpolation(attr.value))}, view);`);
      } else {
        staticAttrs[attr.name] = attr.value;
      }
    }
    for (const [k, v] of Object.entries(staticAttrs)) {
      lines.push(`${el}.setAttribute(${JSON.stringify(k)}, ${JSON.stringify(v)});`);
    }

    const boundAttrs = normalAttrs.filter((a) => a.name.startsWith('[') && a.name.endsWith(']'));
    const eventAttrs = normalAttrs.filter((a) => a.name.startsWith('(') && a.name.endsWith(')'));
    const componentInputs = boundAttrs
      .map((a) => ({ alias: a.name.slice(1, -1), expr: a.value }))
      .filter((a) => !/^(style|class|attr)\./.test(a.alias));

    const comp = `rt.resolve.component(${JSON.stringify(tag)})`;
    lines.push(`var comp_${el} = ${comp};`);
    lines.push(`if (comp_${el}) {`);
    lines.push(`  rt.component(${el}, comp_${el}, view, ${JSON.stringify(staticAttrs)}, ${JSON.stringify(componentInputs)});`);
    for (const attr of eventAttrs) {
      lines.push(`  rt.on(${el}, ${JSON.stringify(attr.name.slice(1, -1))}, ${JSON.stringify(attr.value)}, view);`);
    }
    lines.push(`} else {`);
    const dirs = varName('dirs');
    lines.push(`  var ${dirs} = rt.directives(${el}, view, ${JSON.stringify(staticAttrs)});`);
    for (const ref of refAttrs) {
      const name = ref.name.slice(1);
      const value = ref.value ? `${dirs}[${JSON.stringify(ref.value)}]` : el;
      lines.push(`  rt.registerRef(view, ${JSON.stringify(name)}, ${value});`);
    }
    for (const attr of boundAttrs) {
      const alias = attr.name.slice(1, -1);
      lines.push(`  rt.directiveInput(${el}, ${JSON.stringify(alias)}, ${JSON.stringify(attr.value)}, view);`);
      lines.push(`  if (!rt.hasDirectiveInput(${el}, ${JSON.stringify(alias)})) rt.prop(${el}, ${JSON.stringify(alias)}, ${JSON.stringify(attr.value)}, view);`);
    }
    for (const attr of eventAttrs) {
      lines.push(`  rt.on(${el}, ${JSON.stringify(attr.name.slice(1, -1))}, ${JSON.stringify(attr.value)}, view);`);
    }
    lines.push(`}`);
    emitNodes(node.children || [], el);
  }

  emitNodes(nodes, 'root');
  const fn = new Function('root', 'scope', 'view', 'rt', lines.join('\n')) as TemplateSource;
  cache.set(html, fn);
  return fn;
}
