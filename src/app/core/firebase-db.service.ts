import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthSessionService } from './auth-session.service';

export interface QueryOptions {
  orderByChild?: string;
  startAt?: number | string;
  endAt?: number | string;
  limitToLast?: number;
}

@Injectable({ providedIn: 'root' })
export class FirebaseDbService {
  private base = environment.firebaseConfig.databaseURL;

  constructor(private session: AuthSessionService) {}

  list$<T>(path: string, query?: QueryOptions): Observable<Array<T & { $key: string }>> {
    const subject = new BehaviorSubject<Array<T & { $key: string }>>([]);
    const load = async () => {
      try {
        const url = this.buildUrl(path, query);
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        const arr: Array<T & { $key: string }> = [];
        if (data && typeof data === 'object') {
          for (const key of Object.keys(data)) {
            arr.push({ $key: key, ...(data[key] as any) });
          }
        }
        subject.next(arr);
      } catch (e) {
        // keep last value
      }
    };
    load();
    const timer = setInterval(load, 3000);
    // teardown when no subscribers? simple: return observable that clears on finalize
    return new Observable<Array<T & { $key: string }>>((sub) => {
      const s = subject.subscribe(sub);
      return () => { s.unsubscribe(); if ((subject as any).observers?.length === 0) clearInterval(timer); };
    });
  }

  async push<T>(path: string, value: T): Promise<any> {
    const res = await fetch(this.buildUrl(path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(value),
    });
    return res.json();
  }

  async update<T>(path: string, key: string, value: Partial<T>): Promise<void> {
    await fetch(this.buildUrl(`${path}/${key}`), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(value),
    });
  }

  async remove(path: string, key: string): Promise<void> {
    await fetch(this.buildUrl(`${path}/${key}`), { method: 'DELETE' });
  }

  private buildUrl(path: string, query?: QueryOptions): string {
    const clean = path.replace(/^\//, '');
    const url = new URL(`${this.base}/${clean}.json`);
    const token = this.session.getToken();
    if (token) url.searchParams.set('auth', token);
    if (query) {
      if (query.orderByChild) url.searchParams.set('orderBy', JSON.stringify(query.orderByChild));
      if (query.startAt !== undefined) url.searchParams.set('startAt', JSON.stringify(query.startAt));
      if (query.endAt !== undefined) url.searchParams.set('endAt', JSON.stringify(query.endAt));
      if (query.limitToLast !== undefined) url.searchParams.set('limitToLast', String(query.limitToLast));
    }
    return url.toString();
  }
}
