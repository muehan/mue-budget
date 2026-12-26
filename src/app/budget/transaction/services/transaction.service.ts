import { Injectable } from 'src/framework/core';
import { BehaviorSubject, Observable, of } from '../../../core/rx';
import { map, switchMap } from '../../../core/rx';
import { Transaction } from "../model/transaction";
import { FirebaseDbService } from "../../../core/firebase-db.service";

@Injectable({
  providedIn: "root",
})
export class TransactionService {
  private transactions$: BehaviorSubject<Transaction[]> = new BehaviorSubject<Transaction[]>([]);
  count$: BehaviorSubject<number | null>;

  constructor(private db: FirebaseDbService) {
    this.count$ = new BehaviorSubject(null);
  }

  public getTransactions(count: number): Observable<Transaction[]> {
    this.count$.next(count);
    return this.count$.pipe(
      switchMap((c) => this.db.list$<Transaction>("/transactions", c ? { limitToLast: c } : undefined)),
      map((transactions) => (transactions as Transaction[]).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()))
    );
  }

  public LoadMoreTransactions(skip: number, load: number): Observable<Transaction[]> {
    this.db.list$<Transaction>("transactions", { limitToLast: load })
      .subscribe((transactions) => this.transactions$.next(transactions as Transaction[]));
    return this.transactions$.asObservable();
  }

  public add(newItem: Transaction): Observable<any> {
    this.db.push("transactions", newItem);
    return of();
  }

  public edit(item: Transaction): Promise<void> {
    return this.db.update<Transaction>("transactions", item.$key, {
      category: item.category,
      subCategory: item.subCategory,
      value: item.value,
      date: item.date,
    } as any);
  }

  public remove(item: Transaction): Promise<void> {
    return this.db.remove("transactions", item.$key);
  }
}
