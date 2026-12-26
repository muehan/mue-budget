import { NgModule } from 'src/framework/core';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { SharedModule } from './+shared/shared.module';
import { AuthModule } from './+auth/auth.module';
import { AuthEffects } from './+auth/effects/auth.effects';
import { BudgetModule } from './budget/budget.module';
import { ShopingListModule } from './shoping-list/shoping-list.module';
import { HomeComponent } from './containers/home/home.component';
import { MainTemplateComponent } from './containers/main-template/main-template.component';
import { MenuItemComponent } from './containers/menu-item/menu-item.component';
import { MueFooterComponent } from './containers/mue-footer/mue-footer.component';
import { AppStore } from './store/app-store.service';

@NgModule({
  declarations: [
    AppComponent,
    HomeComponent,
    MenuItemComponent,
    MainTemplateComponent,
    MueFooterComponent,
  ],
  imports: [
    AppRoutingModule,
    SharedModule,
    AuthModule,
    BudgetModule,
    ShopingListModule,
  ],
  providers: [AuthEffects, AppStore],
  bootstrap: [AppComponent]
})
export class AppModule { }
