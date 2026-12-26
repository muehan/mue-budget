export type Teardown = (() => void) | { unsubscribe(): void } | void;

export interface Observer<T> {
  next?: (value: T) => void;
  error?: (err: any) => void;
  complete?: () => void;
}

export class Subscription {
  private closed = false;
  private teardowns: Teardown[] = [];
  constructor(private _unsubscribe?: () => void) {}
  add(teardown: Teardown) {
    if (this.closed) this.exec(teardown);
    else this.teardowns.push(teardown);
  }
  unsubscribe() {
    if (this.closed) return;
    this.closed = true;
    if (this._unsubscribe) this._unsubscribe();
    for (const t of this.teardowns.splice(0)) this.exec(t);
  }
  private exec(t: Teardown) {
    if (!t) return;
    if (typeof t === 'function') t();
    else if (typeof (t as any).unsubscribe === 'function') (t as any).unsubscribe();
  }
}

export class Observable<T> {
  constructor(private _subscribe?: (observer: Observer<T>) => Teardown) {}
  subscribe(observerOrNext?: Observer<T> | ((value: T) => void), error?: (err: any) => void, complete?: () => void): Subscription {
    const observer: Observer<T> = typeof observerOrNext === 'function'
      ? { next: observerOrNext, error, complete }
      : (observerOrNext || {});
    const sub = new Subscription();
    if (this._subscribe) {
      try {
        const teardown = this._subscribe({
          next: (v) => { if (!sub['closed'] && observer.next) observer.next(v); },
          error: (e) => { if (!sub['closed']) { if (observer.error) observer.error(e); else console.error(e); } },
          complete: () => { if (!sub['closed'] && observer.complete) observer.complete(); },
        });
        sub.add(teardown);
      } catch (e) {
        if (observer.error) observer.error(e); else console.error(e);
      }
    }
    return sub;
  }
  pipe(...ops: Array<(source: Observable<any>) => Observable<any>>): Observable<any> {
    return ops.reduce((prev, op) => op(prev), this as any);
  }
}

export class Subject<T> extends Observable<T> {
  private observers: Observer<T>[] = [];
  constructor() {
    super((observer) => {
      this.observers.push(observer);
      return () => { this.observers = this.observers.filter((o) => o !== observer); };
    });
  }
  next(value: T) { for (const o of this.observers.slice()) o.next && o.next(value); }
  error(err: any) { for (const o of this.observers.slice()) o.error && o.error(err); }
  complete() { for (const o of this.observers.slice()) o.complete && o.complete(); }
  asObservable(): Observable<T> { return new Observable<T>((obs) => this.subscribe(obs)); }
}

export class BehaviorSubject<T> extends Subject<T> {
  constructor(private _value: T) { super(); }
  get value(): T { return this._value; }
  next(value: T) { this._value = value; super.next(value); }
  subscribe(observerOrNext?: Observer<T> | ((value: T) => void), error?: (err: any) => void, complete?: () => void): Subscription {
    const sub = super.subscribe(observerOrNext as any, error, complete);
    const observer: Observer<T> = typeof observerOrNext === 'function' ? { next: observerOrNext, error, complete } : (observerOrNext || {});
    if (observer.next) observer.next(this._value);
    return sub;
  }
}

export function of<T>(...values: T[]): Observable<T> {
  return new Observable<T>((obs) => {
    values.forEach((v) => obs.next && obs.next(v));
    obs.complete && obs.complete();
  });
}

export function map<T, R>(project: (value: T) => R) {
  return (source: Observable<T>) => new Observable<R>((obs) => source.subscribe({
    next: (v) => obs.next && obs.next(project(v)),
    error: (e) => obs.error && obs.error(e),
    complete: () => obs.complete && obs.complete(),
  }));
}

export function filter<T>(predicate: (value: T) => boolean) {
  return (source: Observable<T>) => new Observable<T>((obs) => source.subscribe({
    next: (v) => { if (predicate(v)) obs.next && obs.next(v); },
    error: (e) => obs.error && obs.error(e),
    complete: () => obs.complete && obs.complete(),
  }));
}

export function tap<T>(fn: (value: T) => void) {
  return (source: Observable<T>) => new Observable<T>((obs) => source.subscribe({
    next: (v) => { fn(v); obs.next && obs.next(v); },
    error: (e) => obs.error && obs.error(e),
    complete: () => obs.complete && obs.complete(),
  }));
}

export function distinctUntilChanged<T>(compare?: (a: T, b: T) => boolean) {
  return (source: Observable<T>) => new Observable<T>((obs) => {
    let has = false; let last: T;
    return source.subscribe({
      next: (v) => {
        const same = has && (compare ? compare(last, v) : last === v);
        if (!same) { has = true; last = v; obs.next && obs.next(v); }
      },
      error: (e) => obs.error && obs.error(e),
      complete: () => obs.complete && obs.complete(),
    });
  });
}

export function switchMap<T, R>(project: (value: T) => Observable<R>) {
  return (source: Observable<T>) => new Observable<R>((obs) => {
    let inner: Subscription | null = null;
    let outerDone = false;
    let innerDone = false;
    const checkComplete = () => { if (outerDone && innerDone) obs.complete && obs.complete(); };
    const outer = source.subscribe({
      next: (v) => {
        if (inner) inner.unsubscribe();
        innerDone = false;
        inner = project(v).subscribe({
          next: (iv) => obs.next && obs.next(iv),
          error: (e) => obs.error && obs.error(e),
          complete: () => { innerDone = true; checkComplete(); },
        });
      },
      error: (e) => obs.error && obs.error(e),
      complete: () => { outerDone = true; if (!inner) obs.complete && obs.complete(); else checkComplete(); },
    });
    return () => { if (inner) inner.unsubscribe(); outer.unsubscribe(); };
  });
}
