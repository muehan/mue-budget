import { NgModule } from 'src/framework/core';
import { Routes } from './core/router';
import { RouterCompatModule } from './core/router';
import { LoginComponent } from './+auth/containers/login/login.component';
import { HomeComponent } from './containers/home/home.component';
import { AuthGuardService } from './services/auth-guard.service';
import { MainTemplateComponent } from './containers/main-template/main-template.component';
import { TransactionsComponent } from './budget/transaction/containers/transactions/transactions.component';
import { CategoryComponent } from './budget/transaction/containers/category/category.component';
import { SubcategoryComponent } from './budget/transaction/containers/subcategory/subcategory.component';
import { PerformanceComponent } from './budget/reporting/containers/performance/performance.component';
import { ListComponent } from './shoping-list/containers/list/list.component';

const routes: Routes = [
  { path: '', redirectTo: '/home', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  {
    path: '',
    component: MainTemplateComponent,
    canActivate: [AuthGuardService],
    children: [
      { path: 'home', component: HomeComponent },
      { path: 'budget', redirectTo: '/budget/transaction/list', pathMatch: 'full' },
      { path: 'budget/transaction/list', component: TransactionsComponent },
      { path: 'budget/transaction/category', component: CategoryComponent },
      { path: 'budget/transaction/subcategory', component: SubcategoryComponent },
      { path: 'budget/reporting/performance', component: PerformanceComponent },
      { path: 'shopinglist', redirectTo: '/shopinglist/list', pathMatch: 'full' },
      { path: 'shopinglist/list', component: ListComponent },
    ],
  },
];

@NgModule({
  imports: [RouterCompatModule.forRoot(routes)],
  exports: [RouterCompatModule]
})
export class AppRoutingModule { }
