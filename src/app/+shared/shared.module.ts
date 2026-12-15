import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { UiModule } from '../core/ui.module';
import { AppCommonModule } from '../core/common';
import { AppFormControlDirective } from '../core/forms.directive';

@NgModule({
  declarations: [AppFormControlDirective],
  imports: [
    RouterModule,
    UiModule,
    AppCommonModule,
  ],
  exports: [
    RouterModule,
    UiModule,
    AppCommonModule,
    AppFormControlDirective,
  ],
})
export class SharedModule { }
