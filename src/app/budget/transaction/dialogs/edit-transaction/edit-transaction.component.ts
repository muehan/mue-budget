import { Component, OnInit, Inject } from '@angular/core';
import { UntypedFormControl, UntypedFormGroup, Validators } from '../../../../core/forms';
import { UiDialogRef, UI_DIALOG_DATA } from '../../../../core/ui-dialog.service';
import { Observable } from '../../../../core/rx';
import { Category } from '../../model/categroy';
import { Transaction } from '../../model/transaction';
import { Subcategory } from '../../model/subcategory';
import { map } from '../../../../core/rx';

export interface IEditTransactionData {
  transaction: Transaction;
  categories$: Observable<Category[]>;
  subcategeories$: Observable<Subcategory[]>;
}

@Component({
  selector: 'mue-edit-transaction',
  templateUrl: './edit-transaction.component.html',
  styleUrls: ['./edit-transaction.component.scss']
})
export class EditTransactionComponent implements OnInit {

  public transactionFormGroup: UntypedFormGroup;
  public subcategeoriesFilterd$: Observable<Subcategory[]> = this.data.subcategeories$.pipe(
    map(x => {
      return x.filter(sub => sub.categoryName == this.data.transaction.category);
    })
  );

  constructor(
    public dialogRef: UiDialogRef<any>,
    @Inject(UI_DIALOG_DATA) public data: IEditTransactionData) { }

  ngOnInit() {
    this.transactionFormGroup = new UntypedFormGroup({
      'valueForm': new UntypedFormControl(this.data.transaction.value, [Validators.required]),
      'categoryNameForm': new UntypedFormControl(this.data.transaction.category, [Validators.required]),
      'subcategoryName': new UntypedFormControl(this.data.transaction.subCategory, [Validators.required]),
      'dateForm': new UntypedFormControl(toDateInputValue(new Date(this.data.transaction.date)), [Validators.required]),
    });
  }

  public create() {

    let result = {
      ...this.data.transaction,
      value: this.transactionFormGroup.get('valueForm').value,
      category: this.transactionFormGroup.get('categoryNameForm').value,
      subCategory: this.transactionFormGroup.get('subcategoryName').value,
      date: new Date(this.transactionFormGroup.get('dateForm').value).getTime(),
    };

    this.dialogRef.close(result);
  }

  public categoryChanged(categoryName: string) {
    this.subcategeoriesFilterd$ = this.data.subcategeories$.pipe(
      map(x => x.filter(sub => sub.categoryName == categoryName))
    );
  }

  public close() {
    this.dialogRef.close();
  }
}

function toDateInputValue(date: Date): string {
  return date.toISOString().slice(0, 10);
}
