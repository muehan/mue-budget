import { Injectable } from 'src/framework/core';
import { BehaviorSubject, map, Observable, switchMap } from '../../../core/rx';
import { Transaction } from "../../transaction/model/transaction";
import { FirebaseDbService } from "../../../core/firebase-db.service";

@Injectable({
  providedIn: "root",
})
export class TransactionReportingService {
  filter$: BehaviorSubject<{from: number, to:number} | null>;

  constructor(private db: FirebaseDbService) {
    this.filter$ = new BehaviorSubject(null);
  }

  public getTransactions(from: number, to: number): Observable<Transaction[]> {
    this.filter$.next({from, to});
    return this.filter$.pipe(
      switchMap((filter) => this.db.list$<Transaction>("/transactions", {
        orderByChild: "date",
        startAt: filter.from,
        endAt: filter.to,
      }))
    );
  }
}
