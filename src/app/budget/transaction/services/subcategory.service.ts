import { Injectable } from 'src/framework/core';
import { Observable, of } from '../../../core/rx';
import { Subcategory } from "../model/subcategory";
import { FirebaseDbService } from "../../../core/firebase-db.service";

@Injectable({
  providedIn: "root",
})
export class SubcategoryService {
  constructor(private db: FirebaseDbService) {}

  public getAll(): Observable<Subcategory[]> {
    return this.db.list$<Subcategory>("subSubcategory") as Observable<Subcategory[]>;
  }

  public add(newItem: Subcategory): Observable<any> {
    this.db.push("subSubcategory", newItem);
    return of();
  }

  public edit(item: Subcategory): Promise<void> {
    return this.db.update<Subcategory>("subSubcategory", item.$key, {
      categoryName: item.categoryName,
      name: item.name,
    });
  }

  public remove(item: Subcategory): Promise<void> {
    return this.db.remove("subSubcategory", item.$key);
  }
}
