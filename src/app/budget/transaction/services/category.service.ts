import { Injectable } from 'src/framework/core';
import { Category } from "../model/categroy";
import { BehaviorSubject, Observable, of } from '../../../core/rx';
import { FirebaseDbService } from "../../../core/firebase-db.service";

@Injectable({
  providedIn: "root",
})
export class CategoryService {
  private categories$: BehaviorSubject<Category[]> = new BehaviorSubject<Category[]>([]);

  constructor(private db: FirebaseDbService) {
    this.db.list$<Category>("category").subscribe((x) => this.categories$.next(x as Category[]));
  }

  public getAll(): Observable<Category[]> {
    return this.categories$.asObservable();
  }

  public add(newItem: Category): Observable<any> {
    this.db.push("category", newItem);
    return of();
  }

  public edit(item: Category): Promise<void> {
    return this.db.update<Category>("category", item.$key, { color: item.color, name: item.name });
  }

  public remove(item: Category): Promise<void> {
    return this.db.remove("category", item.$key);
  }
}
