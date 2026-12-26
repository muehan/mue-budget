import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src');
const outDir = path.join(root, 'dist');
const prod = process.argv.includes('--prod');

// ---- Minimal SCSS -> CSS flattening (nested rules + rgba(#hex, a)) ----

function flattenScss(input) {
  let text = input
    .replace(/rgba\(#([0-9a-fA-F]{6}),\s*([\d.]+)\)/g, (_, hex, alpha) =>
      `rgba(${parseInt(hex.slice(0, 2), 16)}, ${parseInt(hex.slice(2, 4), 16)}, ${parseInt(hex.slice(4, 6), 16)}, ${alpha})`)
    .replace(/\/\*[\s\S]*?\*\//g, '');
  const imports = [];
  text = text.replace(/@import\s+([^;]+);/g, (_, url) => {
    if (url.trim().startsWith('url(')) imports.push(`@import ${url.trim()};`);
    return '';
  });

  function findMatchingBrace(str, openPos) {
    let depth = 0;
    for (let i = openPos; i < str.length; i++) {
      if (str[i] === '{') depth++;
      else if (str[i] === '}') {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1;
  }

  function parseBlock(str, pos = 0) {
    let body = '';
    const blocks = [];
    let start = pos;
    while (pos < str.length) {
      const ch = str[pos];
      if (ch === '{') {
        const header = str.slice(start, pos).trim();
        const idx = findMatchingBrace(str, pos);
        if (idx === -1) throw new Error('Unclosed SCSS block');
        blocks.push({ header, body: str.slice(pos + 1, idx) });
        pos = idx + 1;
        start = pos;
      } else if (ch === ';') {
        body += str.slice(start, pos + 1) + '\n';
        pos++;
        start = pos;
      } else {
        pos++;
      }
    }
    const tail = str.slice(start).trim();
    if (tail) body += tail + '\n';
    return { body, blocks };
  }

  function emit(str, parents = []) {
    const { body, blocks } = parseBlock(str);
    let css = parentInline(body);
    for (const block of blocks) {
      const header = block.header;
      if (header.startsWith('@media')) {
        css += `${header} {\n${emit(block.body, parents)}\n}\n`;
        continue;
      }
      const selectors = header.split(',').map((s) => s.trim());
      const combined = parents.length
        ? parents.flatMap((p) => selectors.map((s) => s.startsWith('&') ? s.replace(/&/g, p) : `${p} ${s}`))
        : selectors;
      const own = parentInline(block.body);
      if (own.trim()) css += `${combined.join(', ')} {\n${own}}\n`;
      css += emit(block.body, combined);
    }
    return css;
  }

  return [...imports, emit(text)].join('\n');
}

function parentInline(body) {
  return body.split('\n')
    .map((line) => line.trim())
    .filter((line) => line && line.includes(':') && !line.endsWith('{'))
    .join('\n') + '\n';
}

// ---- TypeScript transpile with templateUrl/styleUrls inlining ----

function decorateTransformer(program) {
  return (context) => {
    const visit = (node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'Component') {
        const arg = node.arguments[0];
        if (arg && ts.isObjectLiteralExpression(arg)) {
          const props = [];
          let templateFile = null;
          const styleFiles = [];
          for (const prop of arg.properties) {
            if (ts.isPropertyAssignment(prop) && prop.name.getText() === 'templateUrl' && ts.isStringLiteral(prop.initializer)) {
              templateFile = prop.initializer.text;
              continue;
            }
            if (ts.isPropertyAssignment(prop) && prop.name.getText() === 'styleUrls' && ts.isArrayLiteralExpression(prop.initializer)) {
              for (const item of prop.initializer.elements) {
                if (ts.isStringLiteral(item)) styleFiles.push(item.text);
              }
              continue;
            }
            props.push(prop);
          }
          const sf = node.getSourceFile();
          const dir = path.dirname(sf.fileName);
          if (templateFile) {
            const html = fs.readFileSync(path.join(dir, templateFile), 'utf8');
            props.push(ts.factory.createPropertyAssignment('template', ts.factory.createStringLiteral(html)));
          }
          if (styleFiles.length) {
            const css = styleFiles.map((f) => flattenScss(fs.readFileSync(path.join(dir, f), 'utf8'))).join('\n');
            props.push(ts.factory.createPropertyAssignment('styles', ts.factory.createArrayLiteralExpression([ts.factory.createStringLiteral(css)])));
          }
          return ts.factory.updateCallExpression(node, node.expression, node.typeArguments, [
            ts.factory.updateObjectLiteralExpression(arg, props),
          ]);
        }
      }
      if (prod && ts.isExpressionStatement(node) && ts.isCallExpression(node.expression)) {
        const call = node.expression;
        if (ts.isPropertyAccessExpression(call.expression) &&
            ts.isIdentifier(call.expression.expression) && call.expression.expression.text === 'console' &&
            call.expression.name.text === 'log') {
          return undefined;
        }
      }
      return ts.visitEachChild(node, visit, context);
    };
    return (sf) => ts.visitNode(sf, visit);
  };
}

// ---- Transpile all source files ----

const tsFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) tsFiles.push(full);
  }
}
walk(srcDir);

const compilerOptions = {
  baseUrl: root,
  target: ts.ScriptTarget.ES2020,
  module: ts.ModuleKind.CommonJS,
  moduleResolution: ts.ModuleResolutionKind.NodeJs,
  experimentalDecorators: true,
  emitDecoratorMetadata: true,
  importHelpers: false,
  esModuleInterop: false,
  skipLibCheck: true,
  strict: false,
  noEmitOnError: false,
  sourceMap: false,
  lib: ['lib.es2020.d.ts', 'lib.dom.d.ts'],
};

const program = ts.createProgram(tsFiles, compilerOptions);
const diagnostics = ts.getPreEmitDiagnostics(program);
if (diagnostics.length) {
  for (const d of diagnostics) {
    const msg = ts.flattenDiagnosticMessageText(d.messageText, '\n');
    const loc = d.file ? `${path.relative(root, d.file.fileName)}:${d.file.getLineAndCharacterOfPosition(d.start).line + 1}` : '';
    console.error(`${loc} ${msg}`);
  }
  process.exit(1);
}

const modules = new Map();
for (const sf of program.getSourceFiles()) {
  if (sf.isDeclarationFile || !sf.fileName.startsWith(srcDir + path.sep)) continue;
  const id = path.relative(root, sf.fileName).split(path.sep).join('/');
  const out = program.emit(sf, (fileName, content) => {
    if (fileName.endsWith('.js')) modules.set(id, content);
  }, undefined, false, { before: [decorateTransformer(program)] });
  if (out.emitSkipped) throw new Error(`Failed to emit ${id}`);
}

for (const rel of ['src/git-version.json']) {
  const full = path.join(root, rel);
  if (fs.existsSync(full)) {
    modules.set(rel, `module.exports = ${fs.readFileSync(full, 'utf8').trim()};`);
  }
}

// ---- Tiny CommonJS bundler ----

function normalize(id, fromId) {
  let resolved;
  if (id.startsWith('.')) resolved = path.posix.normalize(path.posix.join(path.posix.dirname(fromId), id));
  else if (id.startsWith('src/')) resolved = id;
  else throw new Error(`Unsupported import "${id}" in ${fromId}`);
  if (modules.has(resolved)) return resolved;
  if (modules.has(resolved + '.ts')) return resolved + '.ts';
  if (modules.has(resolved + '/index.ts')) return resolved + '/index.ts';
  if (modules.has(resolved + '.json')) return resolved + '.json';
  throw new Error(`Cannot resolve "${id}" from ${fromId} (tried ${resolved})`);
}

const entry = 'src/main.ts';
const included = new Set();
const queue = [entry];
while (queue.length) {
  const id = queue.shift();
  if (included.has(id)) continue;
  included.add(id);
  const code = modules.get(id);
  const re = /require\(["']([^"']+)["']\)/g;
  let m;
  while ((m = re.exec(code))) {
    const dep = normalize(m[1], id);
    if (!included.has(dep)) queue.push(dep);
  }
}

const factories = [];
for (const id of included) {
  const safeId = JSON.stringify(id);
  factories.push(`__factories[${safeId}] = function(module, exports, require) {\n${modules.get(id)}\n};`);
}

const bundle = `(function() {
var __factories = {};
var __cache = {};
function __require(id, from) {
  var resolved;
  if (id.charAt(0) === '.') {
    var parts = from.split('/').slice(0, -1).concat(id.split('/'));
    for (var i = 0; i < parts.length; i++) {
      if (parts[i] === '.' || parts[i] === '') { parts.splice(i, 1); i--; }
      else if (parts[i] === '..') { parts.splice(i - 1, 2); i -= 2; }
    }
    resolved = parts.join('/');
  } else resolved = id;
  if (__cache[resolved]) return __cache[resolved].exports;
  if (!__factories[resolved]) {
    var alt = [resolved + '.ts', resolved + '/index.ts', resolved + '.json'].find(function(x){ return !!__factories[x]; });
    if (!alt) throw new Error('Cannot resolve ' + id + ' from ' + from);
    resolved = alt;
  }
  var mod = __cache[resolved] = { exports: {} };
  __factories[resolved](mod, mod.exports, function(req) { return __require(req, resolved); });
  return mod.exports;
}
${factories.join('\n')}
__require(${JSON.stringify(entry)}, '');
})();
`;

// ---- Write output ----

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'main.js'), bundle);
fs.writeFileSync(path.join(outDir, 'styles.css'), flattenScss(fs.readFileSync(path.join(srcDir, 'styles.scss'), 'utf8')));

const indexHtml = fs.readFileSync(path.join(srcDir, 'index.html'), 'utf8')
  .replace('</body>', '    <script src="main.js"></script>\n</body>');
fs.writeFileSync(path.join(outDir, 'index.html'), indexHtml);

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dst);
    else fs.copyFileSync(src, dst);
  }
}
copyDir(path.join(srcDir, 'assets'), path.join(outDir, 'assets'));
for (const file of ['favicon.ico', 'manifest.json']) {
  const full = path.join(srcDir, file);
  if (fs.existsSync(full)) fs.copyFileSync(full, path.join(outDir, file));
}

console.log(`Built ${included.size} modules -> dist/main.js (${(bundle.length / 1024).toFixed(1)} kB)${prod ? ' [prod]' : ''}`);
