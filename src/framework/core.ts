import {
  defineMetadata, getMetadata, getOwnMetadata,
  ANNOTATIONS, INPUTS, HOST_LISTENERS, HOST_BINDINGS,
} from './metadata';
import { Injector, InjectionToken, Provider, Type } from './di';
import { compileTemplate, translatePipes, TemplateSource } from './compiler';

// ---- Public Angular-compatible surface ----

export { Injector, InjectionToken, Inject, Injectable } from './di';
export type { Provider, Type } from './di';

export interface OnInit { ngOnInit(): void; }
export interface OnDestroy { ngOnDestroy(): void; }
export interface OnChanges { ngOnChanges(changes: SimpleChanges): void; }
export interface AfterViewInit { ngAfterViewInit(): void; }
export interface AfterViewChecked { ngAfterViewChecked(): void; }
export interface PipeTransform { transform(value: any, ...args: any[]): any; }
export interface SimpleChange { previousValue: any; currentValue: any; firstChange: boolean; }
export type SimpleChanges = Record<string, SimpleChange>;

export const ChangeDetectionStrategy = { Default: 0, OnPush: 1 } as const;
export const APP_INITIALIZER = new InjectionToken<Array<() => any>>('APP_INITIALIZER');

export class ElementRef<T = any> {
  constructor(public readonly nativeElement: T) {}
}

export class ChangeDetectorRef {
  constructor(private view: View) {}
  markForCheck(): void { this.view.markForCheck(); }
  detectChanges(): void { refreshView(this.view); }
}

export class TemplateRef<C = any> {
  constructor(private readonly factory: TemplateSource, private readonly letVar?: string) {}
  createEmbeddedView(context: C, parentView: View): EmbeddedViewRef {
    return createEmbeddedView(this.factory, context, parentView, this.letVar);
  }
}

export class ViewContainerRef {
  constructor(private anchor: Comment, private owner: View) {}

  private embedded: EmbeddedViewRef[] = [];
  private components: ComponentRef[] = [];

  get length(): number { return this.embedded.length + this.components.length; }

  clear(): void {
    for (const view of this.embedded.splice(0)) view.destroy();
    for (const comp of this.components.splice(0)) comp.destroy();
  }

  createEmbeddedView<C>(templateRef: TemplateRef<C>, context?: C): EmbeddedViewRef {
    const view = templateRef.createEmbeddedView(context as C, this.owner);
    view.insertAfter(this.anchor);
    this.embedded.push(view);
    return view;
  }

  createComponent<T>(component: Type<T>, options?: { injector?: Injector }): ComponentRef<T> {
    const comp = mountComponent(component, this.owner.doc, options?.injector || this.owner.injector);
    this.anchor.parentNode?.insertBefore(comp.location.nativeElement, this.anchor.nextSibling);
    this.components.push(comp);
    return comp;
  }
}

export interface ViewRef {
  readonly context: any;
  readonly destroyed: boolean;
  markForCheck(): void;
  destroy(): void;
}

export class EmbeddedViewRef implements ViewRef {
  constructor(private view: View) {}
  get context(): any { return this.view.scope; }
  get destroyed(): boolean { return this.view.destroyed; }
  markForCheck(): void { this.view.markForCheck(); }
  insertAfter(anchor: Node): void {
    for (const node of this.view.nodes) anchor.parentNode?.insertBefore(node, anchor.nextSibling);
  }
  detach(): void {
    for (const node of this.view.nodes) node.parentNode?.removeChild(node);
  }
  destroy(): void { this.view.destroy(); }
}

export class ComponentRef<T = any> implements ViewRef {
  constructor(
    public readonly instance: T,
    public readonly location: ElementRef<HTMLElement>,
    public readonly hostView: View,
  ) {}
  get context(): any { return this.instance; }
  get destroyed(): boolean { return this.hostView.destroyed; }
  markForCheck(): void { this.hostView.markForCheck(); }
  destroy(): void {
    this.hostView.destroy();
    this.location.nativeElement.parentNode?.removeChild(this.location.nativeElement);
  }
}

export class ApplicationRef {
  views: View[] = [];
  attachView(view: View): void { if (!this.views.includes(view)) this.views.push(view); }
  detachView(view: View): void { this.views = this.views.filter((v) => v !== view); }
}

export class ComponentFactoryResolver {
  resolveComponentFactory<T>(component: Type<T>) {
    return {
      create: (injector?: Injector): ComponentRef<T> =>
        mountComponent(component, injector?.get(DOCUMENT, document), injector),
    };
  }
}

export const DOCUMENT = new InjectionToken<Document>('APP_DOCUMENT', { providedIn: 'root', factory: () => document });

// ---- Decorators ----

export interface ComponentMeta {
  selector: string;
  templateUrl?: string;
  template?: string;
  styleUrls?: string[];
  styles?: string[];
  providers?: Provider[];
  inputs?: string[];
  changeDetection?: number;
}
export interface DirectiveMeta {
  selector: string;
  exportAs?: string;
  providers?: Provider[];
  inputs?: string[];
}
export interface PipeMeta { name: string; pure?: boolean; }
export interface NgModuleMeta {
  declarations?: any[];
  imports?: any[];
  exports?: any[];
  providers?: Provider[];
  bootstrap?: any[];
}

export function Component(meta: ComponentMeta): ClassDecorator {
  return (target: any) => defineMetadata(ANNOTATIONS, { kind: 'component', ...meta }, target);
}
export function Directive(meta: DirectiveMeta): ClassDecorator {
  return (target: any) => defineMetadata(ANNOTATIONS, { kind: 'directive', ...meta }, target);
}
export function Pipe(meta: PipeMeta): ClassDecorator {
  return (target: any) => defineMetadata(ANNOTATIONS, { kind: 'pipe', ...meta }, target);
}
export function NgModule(meta: NgModuleMeta): ClassDecorator {
  return (target: any) => defineMetadata(ANNOTATIONS, { kind: 'module', ...meta }, target);
}

export function Input(alias?: string): PropertyDecorator {
  return (target: object, propertyKey: string | symbol) => {
    const map = getOwnMetadata(INPUTS, target) || {};
    map[alias || String(propertyKey)] = String(propertyKey);
    defineMetadata(INPUTS, map, target);
  };
}
export function Output(): PropertyDecorator { return () => {}; }

export interface HostListenerMeta { event: string; args: string[]; method: string; }
export function HostListener(event: string, args: string[] = []): MethodDecorator {
  return (target: object, propertyKey: string | symbol) => {
    const list = getOwnMetadata(HOST_LISTENERS, target) || [];
    list.push({ event, args, method: String(propertyKey) });
    defineMetadata(HOST_LISTENERS, list, target);
  };
}
export interface HostBindingMeta { key: string; property: string; }
export function HostBinding(key: string): PropertyDecorator {
  return (target: object, propertyKey: string | symbol) => {
    const list = getOwnMetadata(HOST_BINDINGS, target) || [];
    list.push({ key, property: String(propertyKey) });
    defineMetadata(HOST_BINDINGS, list, target);
  };
}

// ---- View & change detection ----

export interface View {
  readonly doc: Document;
  readonly scope: any;
  readonly injector: Injector;
  readonly parent: View | null;
  readonly nodes: Node[];
  readonly children: View[];
  readonly bindings: Array<() => void>;
  readonly afterChecks: Array<() => void>;
  readonly destroyHooks: Array<() => void>;
  readonly templateRefs: Record<string, TemplateRef>;
  readonly refScope: any;
  registerRef(name: string, value: any): void;
  readonly pipes: Record<string, any>;
  readonly cdr: ChangeDetectorRef;
  dirty: boolean;
  destroyed: boolean;
  markForCheck(): void;
  registerRef(name: string, value: any): void;
  destroy(): void;
}

class ViewImpl implements View {
  readonly nodes: Node[] = [];
  readonly children: View[] = [];
  readonly bindings: Array<() => void> = [];
  readonly afterChecks: Array<() => void> = [];
  readonly destroyHooks: Array<() => void> = [];
  readonly templateRefs: Record<string, TemplateRef> = {};
  readonly pipes: Record<string, any> = {};
  readonly cdr = new ChangeDetectorRef(this);
  readonly injector: Injector;
  readonly refScope: any;
  readonly parent: View | null;
  private readonly refs: Record<string, any> = Object.create(null);
  scope: any;
  dirty = true;
  destroyed = false;

  constructor(
    readonly doc: Document,
    scope: any,
    parent: View | null,
    extraProviders: Provider[] = [],
    parentInjector?: Injector,
  ) {
    this.scope = scope;
    const refs = this.refs;
    this.refScope = new Proxy(scope || {}, {
      get: (target, prop) => (prop in refs ? refs[prop as any] : (target as any)[prop]),
      set: (target, prop, value) => { (target as any)[prop] = value; return true; },
      has: (target, prop) => (prop in refs || prop in target),
    });
    this.parent = parent;
    this.injector = Injector.create({
      providers: [{ provide: ChangeDetectorRef, useValue: this.cdr }, ...extraProviders],
      parent: parentInjector || (parent ? parent.injector : null) || undefined,
    });
  }

  registerRef(name: string, value: any): void {
    this.refs[name] = value;
    this.templateRefs[name] = value;
  }

  markForCheck(): void {
    if (this.destroyed) return;
    this.dirty = true;
    if (this.parent) this.parent.markForCheck();
    scheduleRefresh();
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const child of this.children.slice()) child.destroy();
    this.children.length = 0;
    for (const hook of this.destroyHooks.slice()) {
      try { hook(); } catch (e) { console.error(e); }
    }
    this.destroyHooks.length = 0;
    for (const node of this.nodes) node.parentNode?.removeChild(node);
    this.nodes.length = 0;
    activeViews.delete(this);
  }
}

const activeViews = new Set<ViewImpl>();
let refreshScheduled = false;
let refreshing = false;

function scheduleRefresh(): void {
  if (refreshScheduled || refreshing) return;
  refreshScheduled = true;
  queueMicrotask(() => {
    refreshScheduled = false;
    flushRefresh();
  });
}

export function flushRefresh(): void {
  if (refreshing) return;
  refreshing = true;
  try {
    for (let pass = 0; pass < 20; pass++) {
      let anyDirty = false;
      for (const view of Array.from(activeViews)) {
        if (!view.destroyed && view.dirty) anyDirty = true;
      }
      if (!anyDirty) break;
      for (const view of Array.from(activeViews)) {
        if (!view.destroyed && view.dirty) refreshView(view);
      }
    }
  } finally {
    refreshing = false;
  }
}

function refreshView(view: View): void {
  if (view.destroyed) return;
  (view as ViewImpl).dirty = false;
  try {
    for (const binding of view.bindings.slice()) binding();
    for (const check of view.afterChecks.slice()) check();
    for (const child of view.children.slice()) refreshView(child);
  } catch (e) {
    console.error('Change detection error', e);
  }
}

// ---- Registry populated during bootstrap ----

interface SelectorRule { tag?: string; attrs: string[]; }

const components = new Map<string, Type>();
const directives: Array<{ rule: SelectorRule; type: Type; meta: DirectiveMeta }> = [];
const pipes = new Map<string, Type>();

function parseSelector(selector: string): SelectorRule {
  const rule: SelectorRule = { attrs: [] };
  const re = /(\[[^\]]+\]|[^\[\s,]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(selector))) {
    const token = m[0];
    if (token.startsWith('[') && token.endsWith(']')) rule.attrs.push(token.slice(1, -1));
    else rule.tag = token;
  }
  return rule;
}

function matchesRule(rule: SelectorRule, el: Element): boolean {
  if (rule.tag && el.tagName.toLowerCase() !== rule.tag.toLowerCase()) return false;
  return rule.attrs.every((attr) => el.hasAttribute(attr));
}

function inputAliases(type: Type, extra?: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  Object.assign(map, getOwnMetadata(INPUTS, type) || {});
  for (const name of extra || []) map[name] = name;
  return map;
}

function callHook(instance: any, name: string, ...args: any[]): void {
  const fn = instance && instance[name];
  if (typeof fn === 'function') fn.call(instance, ...args);
}

// ---- View creation & mounting ----

function createView(scope: any, parent: View | null, doc: Document, extraProviders?: Provider[], parentInjector?: Injector): ViewImpl {
  const view = new ViewImpl(doc, scope, parent, extraProviders, parentInjector);
  activeViews.add(view);
  return view;
}

function createEmbeddedView(factory: TemplateSource, context: any, parentView: View, letVar?: string): EmbeddedViewRef {
  const scope = context && typeof context === 'object'
    ? Object.assign(Object.create(parentView.scope), letVar ? { [letVar]: context.$implicit } : {}, context)
    : parentView.scope;
  const view = createView(scope, parentView, parentView.doc);
  Object.setPrototypeOf((view as unknown as ViewImpl)['refs'], (parentView as unknown as ViewImpl)['refs']);
  const fragment = view.doc.createDocumentFragment();
  factory(fragment, view.refScope, view, runtime);
  view.nodes.push(...Array.from(fragment.childNodes));
  view.dirty = true;
  return new EmbeddedViewRef(view);
}

export function mountComponent<T>(
  component: Type<T>,
  doc: Document,
  parentInjector: Injector,
  providerOverrides?: Provider[],
): ComponentRef<T> {
  const meta = getOwnMetadata(ANNOTATIONS, component) as ComponentMeta;
  if (!meta) throw new Error(`Not a component: ${component.name}`);
  const el = doc.createElement(meta.selector);
  const view = createView(null, null, doc, providerOverrides, parentInjector);
  view.scope = view.injector.instantiate(component);
  view.nodes.push(el);
  view.destroyHooks.push(() => callHook(view.scope, 'ngOnDestroy'));
  view.afterChecks.push(() => callHook(view.scope, 'ngAfterViewChecked'));

  callHook(view.scope, 'ngOnInit');
  injectStyles(doc, meta);

  const compiled = compileTemplate(meta.template || '');
  compiled(el, view.refScope, view, runtime);
  callViewInitHooks(view);
  scheduleRefresh();
  return new ComponentRef(view.scope, new ElementRef(el), view);
}

function callViewInitHooks(view: View): void {
  for (const check of view.afterChecks.slice()) check();
  for (const child of view.children.slice()) callViewInitHooks(child);
}

const styleTags = new Set<string>();
function injectStyles(doc: Document, meta: ComponentMeta): void {
  const css = (meta.styles || []).join('\n');
  if (!css || styleTags.has(css)) return;
  styleTags.add(css);
  const style = doc.createElement('style');
  style.textContent = css;
  doc.head.appendChild(style);
}

// ---- Runtime helpers used by compiled templates ----

const exprCache = new Map<string, (scope: any, view: View, p: any, a: any) => any>();
const stmtCache = new Map<string, (scope: any, view: View, $event: any, a: any) => void>();
const anyFn = (x: any) => x;

function compileExpr(src: string) {
  let fn = exprCache.get(src);
  if (!fn) {
    const translated = translatePipes(src);
    fn = new Function('scope', 'view', '__p', '__any', `with(scope){ return (${translated}); }`) as any;
    exprCache.set(src, fn);
  }
  return fn;
}

function compileStmt(src: string) {
  let fn = stmtCache.get(src);
  if (!fn) {
    fn = new Function('scope', 'view', '$event', '__any', `with(scope){ ${src}\n }`) as any;
    stmtCache.set(src, fn);
  }
  return fn;
}

function pipeFn(view: View) {
  return (name: string, value: any, ...args: any[]) => {
    const type = pipes.get(name);
    if (!type) throw new Error(`Unknown pipe: ${name}`);
    let instance = view.pipes[name];
    if (!instance) {
      instance = Injector.create({
        providers: [{ provide: ChangeDetectorRef, useValue: view.cdr }],
        parent: view.injector,
      }).instantiate(type);
      view.pipes[name] = instance;
      view.destroyHooks.push(() => callHook(instance, 'ngOnDestroy'));
    }
    return instance.transform(value, ...args);
  };
}

function bind(view: View, get: (scope: any, view: View) => any, apply: (value: any) => void): void {
  let first = true;
  let prev: any;
  const run = () => {
    const value = get(view.refScope, view);
    if (first || value !== prev || (value && typeof value === 'object')) {
      first = false;
      prev = value;
      apply(value);
    }
  };
  view.bindings.push(run);
  run();
}

function bindInput(
  view: View,
  target: any,
  prop: string,
  alias: string,
  get: (scope: any, view: View) => any,
): void {
  bind(view, get, (value) => {
    if (target[prop] === value) return;
    const prev = target[prop];
    target[prop] = value;
    if (typeof target.ngOnChanges === 'function') {
      target.ngOnChanges({ [alias]: { previousValue: prev, currentValue: value, firstChange: false } });
    }
  });
}

function applyHostBinding(el: Element, key: string, value: any): void {
  if (key.startsWith('class.')) {
    el.classList.toggle(key.slice(6), !!value);
  } else if (key.startsWith('attr.')) {
    const name = key.slice(5);
    if (value === null || value === undefined || value === false) el.removeAttribute(name);
    else el.setAttribute(name, String(value));
  } else {
    (el as any)[key] = value;
  }
}

const elementDirectives = new WeakMap<Element, Array<{ instance: any; type: Type }>>();

function attachDirectives(el: Element, view: View, staticAttrs: Record<string, string>): Record<string, any> {
  const refs: Record<string, any> = {};
  const instances: Array<{ instance: any; type: Type }> = [];
  elementDirectives.set(el, instances);
  const elInjector = Injector.create({
    providers: [
      { provide: ElementRef, useValue: new ElementRef(el) },
      { provide: ViewContainerRef, useValue: new ViewContainerRef(view.doc.createComment('vcr'), view) },
    ],
    parent: view.injector,
  });

  for (const entry of directives) {
    if (!matchesRule(entry.rule, el)) continue;
    const meta = entry.meta;
    const instance = elInjector.instantiate(entry.type);
    instances.push({ instance, type: entry.type });
    const aliases = inputAliases(entry.type, meta.inputs);
    for (const [alias, prop] of Object.entries(aliases)) {
      if (alias in staticAttrs) {
        instance[prop] = staticAttrs[alias];
        callHook(instance, 'ngOnChanges', { [alias]: { previousValue: undefined, currentValue: staticAttrs[alias], firstChange: true } });
      }
    }
    view.destroyHooks.push(() => callHook(instance, 'ngOnDestroy'));
    for (const hl of (getMetadata(HOST_LISTENERS, entry.type) || []) as HostListenerMeta[]) {
      el.addEventListener(hl.event, (ev) => {
        const args = hl.args.map((a) => a === '$event' ? ev : undefined);
        (instance as any)[hl.method](...args);
        view.markForCheck();
      });
    }
    for (const hb of (getMetadata(HOST_BINDINGS, entry.type) || []) as HostBindingMeta[]) {
      bind(view, () => instance[hb.property], (value) => applyHostBinding(el, hb.key, value));
    }
    view.afterChecks.push(() => callHook(instance, 'ngAfterViewChecked'));
    if (meta.exportAs) refs[meta.exportAs] = instance;
  }
  return refs;
}

function mountChildComponent(
  el: Element,
  type: Type,
  view: View,
  attrs: Record<string, string>,
  boundInputs: Array<{ alias: string; expr: string }>,
): void {
  const meta = getOwnMetadata(ANNOTATIONS, type) as ComponentMeta;
  const aliases = inputAliases(type, meta.inputs);
  const childView = createView(null, view, view.doc, meta.providers);
  childView.scope = childView.injector.instantiate(type);
  childView.nodes.push(el);
  view.children.push(childView);
  childView.destroyHooks.push(() => callHook(childView.scope, 'ngOnDestroy'));

  for (const [alias, prop] of Object.entries(aliases)) {
    if (alias in attrs) childView.scope[prop] = attrs[alias];
  }
  callHook(childView.scope, 'ngOnInit');
  injectStyles(view.doc, meta);
  compileTemplate(meta.template || '')(el, childView.refScope, childView, runtime);

  for (const { alias, expr } of boundInputs) {
    const prop = aliases[alias] || alias;
    const get = makeExprGetter(expr, view);
    bind(view, get, (value) => {
      const prev = childView.scope[prop];
      childView.scope[prop] = value;
      if (prev !== value && typeof childView.scope.ngOnChanges === 'function') {
        childView.scope.ngOnChanges({ [alias]: { previousValue: prev, currentValue: value, firstChange: false } });
      }
      childView.markForCheck();
    });
  }
  childView.afterChecks.push(() => callHook(childView.scope, 'ngAfterViewChecked'));
  callHook(childView.scope, 'ngAfterViewInit');
}

function setDomValue(el: Element, prop: string, value: any): void {
  if (prop.startsWith('style.')) {
    const cssProp = prop.slice(6).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
    if (value === null || value === undefined || value === false) (el as HTMLElement).style.removeProperty(cssProp);
    else (el as HTMLElement).style.setProperty(cssProp, String(value));
  } else if (prop.startsWith('class.')) {
    el.classList.toggle(prop.slice(6), !!value);
  } else if (prop.startsWith('attr.')) {
    const name = prop.slice(5);
    if (value === null || value === undefined || value === false) el.removeAttribute(name);
    else el.setAttribute(name, String(value));
  } else {
    (el as any)[prop] = value === null || value === undefined ? '' : value;
  }
}

export interface CompiledTemplateFunction {
  (root: Node, scope: any, view: View, rt: typeof runtime): void;
}

function makeExprGetter(expr: string, view: View) {
  const compiled = compileExpr(expr);
  const p = pipeFn(view);
  return (scope: any, v: View) => compiled(scope, v, p, anyFn);
}

function makeInterpolation(parts: Array<string | string[]>, view: View) {
  const getters = parts.map((part) => Array.isArray(part) ? makeExprGetter(part[0], view) : () => part);
  return (scope: any, v: View) =>
    getters.map((g) => {
      const value = g(scope, v);
      return value === null || value === undefined ? '' : String(value);
    }).join('');
}

export const runtime = {
  el(doc: Document, tag: string): Element {
    return doc.createElement(tag);
  },
  text(doc: Document, parts: Array<string | string[]>, view: View): Text {
    const node = doc.createTextNode('');
    const get = makeInterpolation(parts, view);
    bind(view, get, (value) => { node.textContent = value; });
    return node;
  },
  anchor(doc: Document, label: string): Comment {
    return doc.createComment(label);
  },
  append(parent: Node, child: Node): void {
    parent.appendChild(child);
  },
  prop(el: Element, prop: string, expr: string, view: View): void {
    bind(view, makeExprGetter(expr, view), (value) => setDomValue(el, prop, value));
  },
  attr(el: Element, name: string, parts: Array<string | string[]>, view: View): void {
    const get = makeInterpolation(parts, view);
    bind(view, get, (value) => el.setAttribute(name, value));
  },
  on(el: Element, event: string, stmt: string, view: View): void {
    const compiled = compileStmt(stmt);
    el.addEventListener(event, (ev) => {
      try {
        compiled(view.refScope, view, ev, anyFn);
        view.markForCheck();
      } catch (e) {
        console.error(`Event handler error (${event}):`, e);
      }
    });
  },
  directives(el: Element, view: View, staticAttrs: Record<string, string>): Record<string, any> {
    return attachDirectives(el, view, staticAttrs);
  },
  hasDirectiveInput(el: Element, alias: string): boolean {
    return (elementDirectives.get(el) || []).some(({ type }) => alias in inputAliases(type));
  },
  directiveInput(el: Element, alias: string, expr: string, view: View): void {
    for (const { instance, type } of elementDirectives.get(el) || []) {
      const prop = inputAliases(type)[alias];
      if (prop) bindInput(view, instance, prop, alias, makeExprGetter(expr, view));
    }
  },
  component(el: Element, type: Type, view: View, attrs: Record<string, string>, inputs: Array<{ alias: string; expr: string }>): void {
    mountChildComponent(el, type, view, attrs, inputs);
  },
  templateRef(factory: TemplateSource, letVar?: string): TemplateRef {
    return new TemplateRef(factory, letVar);
  },
  registerRef(view: View, name: string, value: any): void {
    view.registerRef(name, value);
  },
  resolve: {
    component(selector: string): Type | undefined {
      return components.get(selector);
    },
    structural(attr: string): Type | undefined {
      return directives.find((d) => d.rule.attrs.includes(attr))?.type;
    },
  },
  structural(anchor: Comment, type: Type, view: View, templateRef: TemplateRef, inputs: Array<{ alias: string; expr: string; template?: boolean }>): void {
    const vcr = new ViewContainerRef(anchor, view);
    const instance = Injector.create({
      providers: [
        { provide: ViewContainerRef, useValue: vcr },
        { provide: TemplateRef, useValue: templateRef },
      ],
      parent: view.injector,
    }).instantiate(type);
    view.destroyHooks.push(() => callHook(instance, 'ngOnDestroy'));
    const aliases = inputAliases(type, (getOwnMetadata(ANNOTATIONS, type) as DirectiveMeta)?.inputs);
    for (const { alias, expr, template } of inputs) {
      const prop = aliases[alias] || alias;
      const get = template
        ? (scope: any, v: View) => v.templateRefs[expr.trim()]
        : makeExprGetter(expr, view);
      bindInput(view, instance, prop, alias, get);
    }
  },
};

// ---- Bootstrap ----

function collectModule(moduleType: Type, visited = new Set<Type>()): void {
  if (visited.has(moduleType)) return;
  visited.add(moduleType);
  const meta = getOwnMetadata(ANNOTATIONS, moduleType) as NgModuleMeta;
  if (!meta) throw new Error(`Not an NgModule: ${moduleType.name}`);
  for (const decl of meta.declarations || []) {
    const ann = getOwnMetadata(ANNOTATIONS, decl);
    if (ann?.kind === 'component') components.set(ann.selector, decl);
    else if (ann?.kind === 'directive') directives.push({ rule: parseSelector(ann.selector), type: decl, meta: ann });
    else if (ann?.kind === 'pipe') pipes.set(ann.name, decl);
  }
  for (const imp of meta.imports || []) {
    const mod = typeof imp === 'function' ? imp : imp?.ngModule;
    if (typeof mod === 'function' && getOwnMetadata(ANNOTATIONS, mod)) collectModule(mod, visited);
  }
}

export function bootstrapModule(moduleType: Type, doc: Document = document): Promise<any> {
  collectModule(moduleType);
  const meta = getOwnMetadata(ANNOTATIONS, moduleType) as NgModuleMeta;
  const providers: Provider[] = [DOCUMENT, ApplicationRef, ComponentFactoryResolver];

  function addModuleProviders(type: Type, seen = new Set<Type>()) {
    if (seen.has(type)) return;
    seen.add(type);
    const m = getOwnMetadata(ANNOTATIONS, type) as NgModuleMeta;
    if (!m) return;
    providers.push(...(m.providers || []));
    for (const imp of m.imports || []) {
      const mod = typeof imp === 'function' ? imp : imp?.ngModule;
      if (typeof mod === 'function') addModuleProviders(mod, seen);
    }
  }
  addModuleProviders(moduleType);

  const injector = new Injector(providers);
  const appRef = injector.get(ApplicationRef);
  const boot = meta.bootstrap && meta.bootstrap[0];
  if (boot) {
    const compMeta = getOwnMetadata(ANNOTATIONS, boot) as ComponentMeta;
    const host = doc.querySelector(compMeta.selector);
    if (!host) throw new Error(`Bootstrap host not found: ${compMeta.selector}`);
    const ref = mountComponent(boot, doc, injector);
    while (host.firstChild) host.removeChild(host.firstChild);
    host.appendChild(ref.location.nativeElement);
    appRef.attachView(ref.hostView);
  }
  for (const init of (injector.get(APP_INITIALIZER, []) || [])) init();
  flushRefresh();
  return Promise.resolve();
}

export function enableProdMode(): void {}
