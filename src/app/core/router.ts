import {
  Directive,
  ElementRef,
  HostListener,
  Injectable,
  Input,
  NgModule,
  OnChanges,
  OnDestroy,
  OnInit,
  SimpleChanges,
  Type,
  ViewContainerRef,
  Injector,
  APP_INITIALIZER,
} from 'src/framework/core';
import { BehaviorSubject } from './rx';

async function toPromiseBool(value: any): Promise<boolean> {
  if (value && typeof value.subscribe === 'function') {
    return await new Promise<boolean>((resolve) => {
      const sub = value.subscribe((v: any) => { resolve(!!v); try { sub.unsubscribe(); } catch {} });
    });
  }
  const v = await Promise.resolve(value);
  return !!v;
}


export interface Route {
  path?: string;
  pathMatch?: 'prefix' | 'full';
  redirectTo?: string;
  component?: Type<any>;
  children?: Route[];
  canActivate?: any[];
  loadChildren?: () => Promise<any> | any;
}

export type Routes = Route[];

export interface CanActivate {
  canActivate(): any;
}

interface MatchResult {
  routes: Route[];
}

function normalizePath(path: string): string {
  const clean = (path || '/').split('?')[0].split('#')[0];
  const parts = clean.split('/').filter(Boolean);
  return '/' + parts.join('/');
}

function segments(path: string): string[] {
  const n = normalizePath(path);
  return n === '/' ? [] : n.slice(1).split('/');
}

function matchPath(routePath: string | undefined, urlSegs: string[], offset: number): { consumed: number } | null {
  const rp = routePath ?? '';
  const routeSegs = rp === '' ? [] : rp.split('/').filter(Boolean);
  for (let i = 0; i < routeSegs.length; i++) {
    const u = urlSegs[offset + i];
    const r = routeSegs[i];
    if (u === undefined) return null;
    if (r.startsWith(':')) continue;
    if (r !== u) return null;
  }
  return { consumed: routeSegs.length };
}

@Injectable({ providedIn: 'root' })
export class Router {
  public readonly url$ = new BehaviorSubject<string>('/');
  private routes: Routes = [];
  public injector: Injector | null = null;

  get url(): string { return this.url$.value; }

  configure(routes: Routes): void { this.routes = routes; }

  start(): void {
    window.addEventListener('hashchange', () => {
      void this.navigateByUrl(this.currentLocationPath(), false);
    });
    void this.navigateByUrl(this.currentLocationPath(), false);
  }

  private currentLocationPath(): string {
    const hash = window.location.hash;
    if (hash && hash.startsWith('#')) return normalizePath(hash.slice(1));
    return normalizePath(window.location.pathname || '/');
  }

  navigate(commands: any[]): Promise<boolean> {
    const path = '/' + commands.map(c => String(c).replace(/^\//, '').replace(/^#\//, '')).filter(Boolean).join('/');
    return this.navigateByUrl(path, true);
  }

  private lastNavigated: string | null = null;

  async navigateByUrl(url: string, push = true): Promise<boolean> {
    const normalized = normalizePath(url);
    const match = await this.resolve(normalized, this.routes, 0);
    if (!match) {
      this.lastNavigated = normalized;
      if (push) this.pushHash(normalized);
      this.url$.next(normalized);
      return false;
    }
    if (match.redirectTo !== undefined) {
      return this.navigateByUrl(match.redirectTo, true);
    }

    if (this.lastNavigated === normalized && this.url$.value === normalized) {
      if (push) this.pushHash(normalized);
      return true;
    }

    for (const route of match.routes) {
      if (route.canActivate && route.canActivate.length) {
        for (const guardToken of route.canActivate) {
          const guard = this.resolveGuard(guardToken);
          const ok = await toPromiseBool(guard && guard.canActivate ? guard.canActivate() : true);
          if (!ok) return false;
        }
      }
    }

    this.lastNavigated = normalized;
    if (push) this.pushHash(normalized);
    this.url$.next(normalized);
    return true;
  }

  private pushHash(path: string): void {
    const target = '#' + path;
    if (window.location.hash !== target) window.location.hash = target;
  }

  private resolveGuard(token: any): any {
    if (!token) return null;
    if (typeof token === 'object' && typeof token.canActivate === 'function') return token;
    if (this.injector) {
      try { return this.injector.get(token); } catch { /* ignore */ }
    }
    return null;
  }

  private async resolve(url: string, routes: Routes, offset: number): Promise<(MatchResult & { redirectTo?: string }) | null> {
    const urlSegs = segments(url);
    for (const route of routes) {
      const rp = route.path ?? '';
      const isEmpty = rp === '';
      const m = isEmpty
        ? (route.pathMatch === 'full' ? (offset === urlSegs.length ? { consumed: 0 } : null) : { consumed: 0 })
        : matchPath(rp, urlSegs, offset);
      if (!m) continue;

      const consumed = offset + m.consumed;
      if (route.redirectTo !== undefined) {
        if (route.pathMatch === 'full') {
          if (consumed === urlSegs.length) return { routes: [route], redirectTo: route.redirectTo };
        } else {
          // typical '' redirect
          if (isEmpty && offset === 0) return { routes: [route], redirectTo: route.redirectTo };
          if (consumed === urlSegs.length) return { routes: [route], redirectTo: route.redirectTo };
        }
      }

      let children = route.children || [];
      if (route.loadChildren) {
        const loaded: any = await route.loadChildren();
        children = Array.isArray(loaded)
          ? loaded
          : (loaded?.routes || loaded?.ROUTES || loaded?.default || (Array.isArray(loaded?.ROUTING) ? loaded.ROUTING : []));
      }

      if (children.length) {
        const child = await this.resolve(url, children, consumed);
        if (child) return { routes: [route, ...child.routes], redirectTo: child.redirectTo };
        if (consumed === urlSegs.length && route.component) return { routes: [route] };
        continue;
      }

      if (consumed === urlSegs.length) return { routes: [route] };
    }
    return null;
  }

  async getActiveRoutes(): Promise<Route[]> {
    const match = await this.resolve(this.url, this.routes, 0);
    if (!match || match.redirectTo !== undefined) return [];
    return match.routes;
  }
}

@Injectable({ providedIn: 'root' })
export class RouterOutletRegistry {
  outlets: RouterOutletDirective[] = [];
  register(outlet: RouterOutletDirective) { this.outlets.push(outlet); this.outlets.sort((a,b)=>a.depth-b.depth); }
  unregister(outlet: RouterOutletDirective) { this.outlets = this.outlets.filter(o => o !== outlet); }
}

@Directive({ selector: 'router-outlet' })
export class RouterOutletDirective implements OnInit, OnDestroy {
  depth = 0;
  private sub: any;
  private currentType: Type<any> | null = null;
  private destroyed = false;
  private updateToken = 0;

  constructor(
    private vcr: ViewContainerRef,
    private router: Router,
    private registry: RouterOutletRegistry,
    private injector: Injector,
  ) {
    // depth based on number of outlets already registered (ancestor-first creation in Angular)
    this.depth = this.registry.outlets.length;
  }

  ngOnInit(): void {
    this.registry.register(this);
    this.sub = this.router.url$.subscribe(() => { void this.update(); });
    void this.update();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.registry.unregister(this);
    if (this.sub && this.sub.unsubscribe) this.sub.unsubscribe();
  }

  private async update(): Promise<void> {
    const token = ++this.updateToken;
    const routes = await this.router.getActiveRoutes();
    if (this.destroyed || token !== this.updateToken) return;
    const route = routes[this.depth];
    const comp = (route && route.component) ? route.component : null;
    if (comp === this.currentType) return;
    if (this.destroyed || token !== this.updateToken) return;
    try {
      this.vcr.clear();
      this.currentType = comp;
      if (comp) {
        if (this.destroyed || token !== this.updateToken) return;
        this.vcr.createComponent(comp as any);
      }
    } catch (e) {
      // Outlet may have been torn down by a concurrent navigation.
      if (!this.destroyed && token === this.updateToken) {
        console.error('router-outlet createComponent failed', e);
      }
    }
  }
}

@Directive({ selector: '[routerLink]' })
export class RouterLinkDirective implements OnChanges {
  @Input() routerLink: any;
  private url = '/';

  constructor(private router: Router, private el: ElementRef<HTMLElement>) {
    (this.el.nativeElement as any).style.cursor = 'pointer';
  }

  ngOnChanges(_changes: SimpleChanges): void {
    if (this.routerLink === null || this.routerLink === undefined || this.routerLink === '') {
      this.url = '';
      return;
    }
    this.url = Array.isArray(this.routerLink) ? '/' + this.routerLink.join('/') : String(this.routerLink);
  }

  @HostListener('click', ['$event'])
  onClick(ev: Event): void {
    if (!this.url) return;
    ev.preventDefault();
    void this.router.navigateByUrl(this.url, true);
  }
}

export const APP_ROUTES = 'APP_ROUTES';

export function initAppRouter(router: Router, routes: Routes, injector: Injector) {
  return () => {
    router.injector = injector;
    router.configure(flattenRoutes(routes));
    router.start();
  };
}

// Angular RouterModule.forChild merges into root; to keep this tiny, we flatten eagerly at root config time.
// But our modules still import RouterModule.forChild. We'll support it by collecting routes via a simple registry.
const childRouteSets: Routes[] = [];
export function registerChildRoutes(routes: Routes) {
  childRouteSets.push(routes);
}
export function consumeChildRoutes(): Routes {
  return ([] as Routes).concat(...childRouteSets.splice(0, childRouteSets.length));
}

function flattenRoutes(routes: Routes): Routes {
  // also append any child routes registered by forChild modules that were imported.
  // In our migrated app we will pass full tree from root; this is just a safety net.
  const extras = consumeChildRoutes();
  return [...routes, ...extras];
}

@NgModule({
  declarations: [RouterOutletDirective, RouterLinkDirective],
  exports: [RouterOutletDirective, RouterLinkDirective],
})
export class RouterCompatModule {
  static forRoot(routes: Routes) {
    return {
      ngModule: RouterCompatModule,
      providers: [
        { provide: APP_ROUTES, useValue: routes },
        { provide: APP_INITIALIZER, useFactory: initAppRouter, deps: [Router, APP_ROUTES, Injector], multi: true },
      ],
    };
  }
  static forChild(routes: Routes) {
    // no-op; routes are included by root via eager imports in this app.
    return {
      ngModule: RouterCompatModule,
      providers: [],
    };
  }
}
