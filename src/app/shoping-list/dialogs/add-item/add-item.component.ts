import { Component, OnInit } from '@angular/core';
import { UiDialogRef } from '../../../core/ui-dialog.service';

@Component({
  selector: 'mue-add-item',
  templateUrl: './add-item.component.html',
  styleUrls: ['./add-item.component.scss']
})
export class AddItemDialogComponent implements OnInit {

  public newItem: string;

  constructor(
      public dialogRef: UiDialogRef<any>
  ) { }

  ngOnInit() { }

  public close() {
    this.dialogRef.close(this.newItem);
  }

}
