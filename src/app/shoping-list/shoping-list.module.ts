import { NgModule } from 'src/framework/core';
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
    ]
})
export class ShopingListModule { }
