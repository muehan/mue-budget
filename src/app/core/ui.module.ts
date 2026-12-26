import { Directive, HostBinding, HostListener, NgModule } from 'src/framework/core';

@Directive({ selector: 'ui-menu', exportAs: 'uiMenu' })
export class UiMenuDirective {
  open = false;
  @HostBinding('class.open') get opened() { return this.open; }
  @HostListener('click') close() { this.open = false; }
  toggle() { this.open = !this.open; }
}

@NgModule({
  declarations: [UiMenuDirective],
  exports: [UiMenuDirective],
})
export class UiModule {}
