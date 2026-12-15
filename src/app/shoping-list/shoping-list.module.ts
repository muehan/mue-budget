import { NgModule } from '@angular/core';
import { ShopingListRoutingModule } from './shoping-list-routing.module';
import { ListComponent } from './containers/list/list.component';
import { SharedModule } from '../+shared/shared.module';
import { AddItemDialogComponent } from './dialogs/add-item/add-item.component';

@NgModule({
    declarations: [
        ListComponent,
        AddItemDialogComponent,
    ],
    imports: [
        SharedModule,
        ShopingListRoutingModule,
    ]
})
export class ShopingListModule { }
