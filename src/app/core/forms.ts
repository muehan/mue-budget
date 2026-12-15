export type FormValue = any;

export type FormValidator = (control: { value: FormValue }) => boolean;

export class Validators {
  public static required(control: { value: FormValue }): boolean {
    return control.value !== null && control.value !== undefined && control.value !== '';
  }
}

export class UntypedFormControl {
  public value: FormValue;

  private validators: FormValidator[];

  constructor(value: FormValue = null, validators: FormValidator[] = []) {
    this.value = value;
    this.validators = validators;
  }

  public setValue(value: FormValue): void {
    this.value = value;
  }

  public setValueFromEvent(event: Event): void {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    if (target.type === 'checkbox') {
      this.setValue((target as HTMLInputElement).checked);
      return;
    }
    if (target.type === 'number') {
      const value = target.value;
      this.setValue(value === '' ? null : Number(value));
      return;
    }
    this.setValue(target.value);
  }

  public get valid(): boolean {
    return this.validators.every(validator => validator(this));
  }

  public get invalid(): boolean {
    return !this.valid;
  }
}

export class UntypedFormGroup {
  public controls: { [name: string]: UntypedFormControl };

  constructor(controls: { [name: string]: UntypedFormControl }) {
    this.controls = controls;
  }

  public get(name: string): UntypedFormControl {
    return this.controls[name];
  }

  public get value(): { [name: string]: FormValue } {
    return Object.keys(this.controls).reduce((values, name) => {
      values[name] = this.controls[name].value;
      return values;
    }, {} as { [name: string]: FormValue });
  }

  public get valid(): boolean {
    return Object.keys(this.controls).every(name => this.controls[name].valid);
  }

  public get invalid(): boolean {
    return !this.valid;
  }
}
