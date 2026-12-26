import { ANNOTATIONS, defineMetadata, getMetadata, getOwnMetadata, PARAM_TOKENS } from './metadata';

export class InjectionToken<T> {
  private readonly _factory?: () => T;
  constructor(public readonly _desc: string, factoryOrOptions?: (() => T) | { providedIn?: string; factory?: () => T }) {
    this._factory = typeof factoryOrOptions === 'function'
      ? factoryOrOptions
      : factoryOrOptions?.factory;
  }
  toString(): string { return `InjectionToken(${this._desc})`; }
  get factory(): (() => T) | undefined { return this._factory; }
}

export type Token<T = any> = (new (...args: any[]) => T) | InjectionToken<T> | any;

export interface Type<T = any> {
  new (...args: any[]): T;
}

export interface ClassProvider { provide: any; useClass: Type; multi?: boolean; }
export interface ValueProvider { provide: any; useValue: any; multi?: boolean; }
export interface FactoryProvider { provide: any; useFactory: (...args: any[]) => any; deps?: any[]; multi?: boolean; }
export interface ExistingProvider { provide: any; useExisting: any; multi?: boolean; }
export type Provider = Type | InjectionToken<any> | ClassProvider | ValueProvider | FactoryProvider | ExistingProvider;

export function Inject(token: any): ParameterDecorator {
  return (target: object, _key: string | symbol | undefined, index: number) => {
    const tokens = getOwnMetadata(PARAM_TOKENS, target) || [];
    tokens[index] = token;
    defineMetadata(PARAM_TOKENS, tokens, target);
  };
}

export interface InjectableMeta {
  providedIn?: 'root' | null;
}

export function Injectable(meta: InjectableMeta = {}): ClassDecorator {
  return (target: any) => {
    defineMetadata(ANNOTATIONS, { kind: 'injectable', ...meta }, target);
  };
}

interface Record {
  build: (inj: Injector) => any;
  built: boolean;
  cache: any;
}

function normalizeProvider(provider: Provider): { token: any; build: (inj: Injector) => any; multi: boolean } {
  if (provider instanceof InjectionToken) {
    return {
      token: provider,
      build: () => {
        if (!provider.factory) throw new Error(`No factory for ${provider._desc}`);
        return provider.factory();
      },
      multi: false,
    };
  }
  if (typeof provider === 'function') {
    return { token: provider, build: (inj) => inj.instantiate(provider), multi: false };
  }
  const multi = !!provider.multi;
  if ('useValue' in provider) return { token: provider.provide, build: () => provider.useValue, multi };
  if ('useClass' in provider) return { token: provider.provide, build: (inj) => inj.instantiate(provider.useClass), multi };
  if ('useExisting' in provider) return { token: provider.provide, build: (inj) => inj.get(provider.useExisting), multi };
  if ('useFactory' in provider) {
    return {
      token: provider.provide,
      build: (inj) => provider.useFactory(...(provider.deps || []).map((d) => inj.get(d))),
      multi,
    };
  }
  throw new Error('Invalid provider');
}

export class Injector {
  private records = new Map<any, Record>();
  private multiBuilders = new Map<any, Array<(inj: Injector) => any>>();
  readonly root: Injector;

  constructor(
    providers: Provider[] = [],
    public readonly parent: Injector | null = null,
    root?: Injector,
  ) {
    this.root = root || this;
    for (const p of providers) {
      const { token, build, multi } = normalizeProvider(p);
      if (multi) {
        const list = this.multiBuilders.get(token) || [];
        list.push(build);
        this.multiBuilders.set(token, list);
      } else {
        this.records.set(token, { build, built: false, cache: undefined });
      }
    }
  }

  static create(options: { providers?: Provider[]; parent?: Injector }): Injector {
    const parent = options.parent || null;
    return new Injector(options.providers || [], parent, parent ? parent.root : undefined);
  }

  instantiate<T>(token: Type<T>): T {
    const explicit = getOwnMetadata(PARAM_TOKENS, token) || [];
    const paramTypes: any[] = getMetadata('design:paramtypes', token) || [];
    const deps = paramTypes.map((dep, i) => explicit[i] !== undefined ? explicit[i] : dep);
    const args = deps.map((dep, i) => {
      if (dep === undefined || dep === Object) {
        throw new Error(`Cannot resolve dependency #${i} of ${token.name}`);
      }
      return this.get(dep);
    });
    return new token(...args);
  }

  get<T>(token: Type<T> | InjectionToken<T>, notFoundValue?: T): T;
  get<T = any>(token: any, notFoundValue?: T): T;
  get<T>(token: any, notFoundValue?: T): T {
    const builders = this.multiBuilders.get(token);
    if (builders) {
      return builders.map((b) => b(this)) as any;
    }
    const rec = this.records.get(token);
    if (rec) {
      if (!rec.built) {
        rec.cache = rec.build(this);
        rec.built = true;
      }
      return rec.cache;
    }
    if (this.parent) return this.parent.get(token, notFoundValue);

    if (typeof token === 'function') {
      const ann = getOwnMetadata(ANNOTATIONS, token);
      if (ann?.providedIn === 'root') {
        const instance = this.root.instantiate(token) as T;
        this.root.records.set(token, { build: () => instance, built: true, cache: instance });
        return instance;
      }
    } else if (token instanceof InjectionToken && token.factory) {
      const value = token.factory() as T;
      this.root.records.set(token, { build: () => value, built: true, cache: value });
      return value;
    }

    if (arguments.length > 1) return notFoundValue as T;
    throw new Error(`No provider for ${typeof token === 'function' ? token.name : String(token)}`);
  }
}
