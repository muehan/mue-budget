import { NgModule } from 'src/framework/core';
import { TransactionModule } from './transaction/transaction.module';
import { ReportingModule } from './reporting/reporting.module';
import { SharedModule } from '../+shared/shared.module';

@NgModule({
  declarations: [
  ],
  imports: [
    SharedModule,
    TransactionModule,
    ReportingModule,
  ]
})
export class BudgetModule { }
