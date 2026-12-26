import { AfterViewChecked, Directive, ElementRef, HostListener, Input } from 'src/framework/core';
import { UntypedFormControl } from './forms';

@Directive({
  selector: '[appFormControl]',
})
export class AppFormControlDirective implements AfterViewChecked {
  @Input('appFormControl') public control: UntypedFormControl;

  constructor(private elementRef: ElementRef<HTMLInputElement | HTMLSelectElement>) {}

  @HostListener('input', ['$event'])
  @HostListener('change', ['$event'])
  public onInput(event: Event): void {
    if (this.control) {
      this.control.setValueFromEvent(event);
    }
  }

  public ngAfterViewChecked(): void {
    if (!this.control) {
      return;
    }

    const element = this.elementRef.nativeElement;
    const value = this.control.value;

    if (element instanceof HTMLInputElement && element.type === 'checkbox') {
      element.checked = Boolean(value);
      return;
    }

    const nextValue = value === null || value === undefined ? '' : String(value);
    if (element.value !== nextValue) {
      element.value = nextValue;
    }
  }
}
