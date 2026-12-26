import { NgModule } from 'src/framework/core';
import { SharedModule } from '../../+shared/shared.module';
import { PerformanceComponent } from './containers/performance/performance.component';
import { MonthlyComponent } from './components/monthly/monthly.component';
import { FilterByCategoryPipe } from '../pipes/filter-by-category.pipe';

@NgModule({
  declarations: [
    PerformanceComponent,
    MonthlyComponent,
    FilterByCategoryPipe,
  ],
  imports: [
    SharedModule,
  ]
})
export class ReportingModule { }
