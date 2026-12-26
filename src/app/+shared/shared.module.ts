import { NgModule } from 'src/framework/core';
import { UiModule } from '../core/ui.module';
import { AppCommonModule } from '../core/common';
import { AppFormControlDirective } from '../core/forms.directive';
import { RouterCompatModule } from '../core/router';

@NgModule({
  declarations: [AppFormControlDirective],
  imports: [
    UiModule,
    AppCommonModule,
    RouterCompatModule,
  ],
  exports: [
    UiModule,
    AppCommonModule,
    AppFormControlDirective,
    RouterCompatModule,
  ],
})
export class SharedModule { }
