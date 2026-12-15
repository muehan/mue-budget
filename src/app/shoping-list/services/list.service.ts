import { Injectable } from '@angular/core';
import { Observable, Subscription } from '../../core/rx';
import { ShoppingItem } from '../models/shopping-item';
import { map } from '../../core/rx';
import { FirebaseDbService } from '../../core/firebase-db.service';

@Injectable({
  providedIn: 'root'
})
export class ListService {

  private items$: Observable<ShoppingItem[]>;
  private itemArray: Array<ShoppingItem>;
  private itemsSubscription: Subscription;

  constructor(private db: FirebaseDbService) {
    console.log('list service constructor is called');
  }

  public initialize() {
    this.items$ = this.db.list$<ShoppingItem>('items').pipe(map(x => (x as ShoppingItem[]).sort(compareFn)));
    this.itemsSubscription = this.items$.subscribe(x => this.itemArray = x);
  }

  public unSubscribe() {
    if (this.itemsSubscription) {
      this.itemsSubscription.unsubscribe();
    }
  }

  public getAll(): Observable<ShoppingItem[]> {
    return this.items$.pipe(map(x => x.sort((a, b) => a.orderPosition < b.orderPosition ? -1 : 1)));
  }

  public add(newItem: Partial<ShoppingItem>): any {
    newItem.orderPosition = this.getnextOrderPosition();
    this.db.push('items', newItem);
  }

  public update(item: ShoppingItem) {
    let key = item.$key;
    delete item.$key;
    this.db.update('items', key, item as any);
  }

  public removeCheckedItems() {
    (this.itemArray || []).filter(x => x.checked).forEach(item => this.db.remove('items', item.$key));
  }

  remove(item: ShoppingItem) {
    this.db.remove('items', item.$key).then(_ => console.log('item deleted'));
  }

  private getnextOrderPosition(): number {
    if(!this.itemArray){ return 0; }
    let highestNumber = Math.max(...this.itemArray.map(x => x.orderPosition));
    if (highestNumber <= 0 || highestNumber === Number.NEGATIVE_INFINITY || highestNumber === Number.POSITIVE_INFINITY) {
      return 1;
    }
    return highestNumber + 1;
  }
}

const compareFn = (a, b) => {
  if (a.orderPosition < b.orderPosition) return -1;
  if (a.orderPosition > b.orderPosition) return 1;
  return 0;
};
