import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { UiModule } from '../core/ui.module';
import { AppFormControlDirective } from '../core/forms.directive';

@NgModule({
  declarations: [AppFormControlDirective],
  imports: [
    CommonModule,
    RouterModule,
    UiModule,
  ],
  exports: [
    CommonModule,
    RouterModule,
    UiModule,
    AppFormControlDirective,
  ],
})
export class SharedModule { }
