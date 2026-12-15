import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { UiModule } from '../core/ui.module';

@NgModule({
  imports: [
    CommonModule,
    RouterModule,
    UiModule,
    FormsModule,
    ReactiveFormsModule,
  ],
  exports: [
    CommonModule,
    RouterModule,
    UiModule,
    FormsModule,
    ReactiveFormsModule,
  ],
})
export class SharedModule { }
