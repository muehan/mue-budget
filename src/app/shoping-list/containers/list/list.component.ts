import { Component, OnInit } from "@angular/core";
import { Observable } from '../../../core/rx';
import { ShoppingItem } from "../../models/shopping-item";
import { UiDialogService } from "../../../core/ui-dialog.service";
import { ListService } from "../../services/list.service";
import { AddItemDialogComponent } from "../../dialogs/add-item/add-item.component";

@Component({
  selector: "mue-list",
  templateUrl: "./list.component.html",
  styleUrls: ["./list.component.scss"],
})
export class ListComponent implements OnInit {
  public items$: Observable<ShoppingItem[]>;

  constructor(public dialog: UiDialogService, private listService: ListService) {}

  ngOnInit() {
    this.listService.initialize();
    this.items$ = this.listService.getAll();
  }

  AddNewItem() {
    let dialogRef = this.dialog.open(AddItemDialogComponent);
    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.listService.add({ value: result, checked: false });
      }
    });
  }

  selectedItem(item) {
    this.listService.update(item);
  }

  removeChecked() {
    this.listService.removeCheckedItems();
  }
}
