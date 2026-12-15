import { BehaviorSubject, Observable, Subject } from '../core/rx';
import { distinctUntilChanged, filter, map } from '../core/rx';

export interface Action { type: string; [key: string]: any; }

type ActionCreator<T = any> = ((props?: T) => Action & T) & { type: string };

export function createAction(type: string): ActionCreator<void>;
export function createAction<T>(type: string, _config?: any): ActionCreator<T>;
export function createAction(type: string, _config?: any): ActionCreator<any> {
  const creator: any = (payload?: any) => ({ type, ...(payload || {}) });
  creator.type = type;
  return creator;
}

export function props<T>(): any { return null as any; }

type OnDef<S> = { type: string; reducer: (state: S, action: any) => S };
export function on<S>(creator: ActionCreator<any>, reducer: (state: S, action: any) => S): OnDef<S> {
  return { type: creator.type, reducer };
}

export function createReducer<S>(initialState: S, ...ons: OnDef<S>[]): (state: S | undefined, action: Action) => S {
  const mapOn = new Map<string, (state: S, action: any) => S>();
  for (const o of ons) mapOn.set(o.type, o.reducer);
  return (state: S | undefined = initialState, action: Action) => {
    const fn = mapOn.get(action && action.type);
    return fn ? (fn as any)(state, action) : (state as S);
  };
}

export function createSelector(...args: any[]): (state: any) => any {
  const selectors = args.slice(0, -1);
  const projector = args[args.length - 1];
  return (state: any) => projector(...selectors.map((s: any) => s(state)));
}

export function createFeatureSelector<T>(key: string): (state: any) => T {
  return (state: any) => (state ? state[key] : undefined) as T;
}

export class Store<S = any> {
  private state$ = new BehaviorSubject<S>({} as S);
  private reducer: ((state: S | undefined, action: Action) => S) | null = null;
  private actionsSubject = new Subject<Action>();
  readonly actions$ = this.actionsSubject.asObservable();

  init(reducer: (state: S | undefined, action: Action) => S): void {
    this.reducer = reducer;
    this.state$.next(reducer(undefined, { type: '@@init' }) as S);
  }

  dispatch(action: Action): void {
    if (!this.reducer) return;
    const next = this.reducer(this.state$.value, action);
    this.state$.next(next);
    this.actionsSubject.next(action);
  }

  select<T>(selector: ((state: S) => T)): Observable<T> {
    return this.state$.asObservable().pipe(map(selector), distinctUntilChanged());
  }
}

export function ofType(...types: any[]) {
  const names = new Set(types.map((t) => (typeof t === 'string' ? t : t.type)));
  return (source: Observable<Action>) => source.pipe(filter((a) => names.has(a.type)));
}
