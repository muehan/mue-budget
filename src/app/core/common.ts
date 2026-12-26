import {
  ChangeDetectorRef,
  Directive,
  Input,
  NgModule,
  OnChanges,
  OnDestroy,
  Pipe,
  PipeTransform,
  SimpleChanges,
  TemplateRef,
  ViewContainerRef,
} from 'src/framework/core';
import { Subscription } from './rx';

interface SubscribableLike<T> {
  subscribe(observer: {
    next?: (value: T) => void;
    error?: (error: any) => void;
    complete?: () => void;
  }): Subscription;
}

export class AppForContext<T> {
  public $implicit: T;
  public index: number;
  public first: boolean;
  public last: boolean;
  public even: boolean;
  public odd: boolean;

  constructor(value: T, index: number, count: number) {
    this.$implicit = value;
    this.index = index;
    this.first = index === 0;
    this.last = index === count - 1;
    this.even = index % 2 === 0;
    this.odd = !this.even;
  }
}

@Directive({
  selector: '[appIf]',
})
export class AppIfDirective implements OnChanges {
  @Input('appIf') public condition: any;
  @Input('appIfElse') public elseTemplate: TemplateRef<any> | null = null;

  private shown: 'if' | 'else' | null = null;

  constructor(
    private viewContainer: ViewContainerRef,
    private templateRef: TemplateRef<any>,
  ) {}

  public ngOnChanges(changes: SimpleChanges): void {
    const next = this.condition ? 'if' : this.elseTemplate ? 'else' : null;
    if (next === this.shown) return;

    this.viewContainer.clear();
    this.shown = next;

    if (next === 'if') {
      this.viewContainer.createEmbeddedView(this.templateRef);
    } else if (next === 'else' && this.elseTemplate) {
      this.viewContainer.createEmbeddedView(this.elseTemplate);
    }
  }
}

@Directive({
  selector: '[appFor][appForOf]',
})
export class AppForDirective implements OnChanges {
  @Input('appForOf') public items: any[] | null | undefined;

  private current: any[] = [];

  constructor(
    private viewContainer: ViewContainerRef,
    private templateRef: TemplateRef<AppForContext<any>>,
  ) {}

  public ngOnChanges(changes: SimpleChanges): void {
    const next = this.toArray(this.items);
    if (this.sameItems(next)) return;

    this.current = next;
    this.viewContainer.clear();

    next.forEach((item, index) => {
      this.viewContainer.createEmbeddedView(
        this.templateRef,
        new AppForContext(item, index, next.length),
      );
    });
  }

  private toArray(items: any): any[] {
    if (items === null || items === undefined) return [];
    if (Array.isArray(items)) return items;
    if (typeof items[Symbol.iterator] === 'function') return Array.from(items);
    return [];
  }

  private sameItems(items: any[]): boolean {
    if (items.length !== this.current.length) return false;
    return items.every((item, index) => item === this.current[index]);
  }
}

@Pipe({
  name: 'appAsync',
  pure: false,
})
export class AppAsyncPipe implements PipeTransform, OnDestroy {
  private input: any = null;
  private subscription: Subscription | null = null;
  private latest: any = null;
  private promiseId = 0;
  private destroyed = false;

  constructor(private changeDetector: ChangeDetectorRef) {}

  public transform(input: any): any {
    if (input === this.input) return this.latest;

    this.dispose();
    this.input = input;
    this.latest = null;

    if (input && typeof input.subscribe === 'function') {
      this.subscription = (input as SubscribableLike<any>).subscribe({
        next: value => {
          this.latest = value;
          this.markForCheck();
        },
        error: () => {
          this.latest = null;
          this.markForCheck();
        },
      });
    } else if (input && typeof input.then === 'function') {
      const id = ++this.promiseId;
      input.then(
        (value: any) => {
          if (this.destroyed || id !== this.promiseId) return;
          this.latest = value;
          this.markForCheck();
        },
        () => {
          if (this.destroyed || id !== this.promiseId) return;
          this.latest = null;
          this.markForCheck();
        },
      );
    } else {
      this.latest = input;
    }

    return this.latest;
  }

  public ngOnDestroy(): void {
    this.destroyed = true;
    this.dispose();
  }

  private dispose(): void {
    if (this.subscription) {
      this.subscription.unsubscribe();
      this.subscription = null;
    }
    this.promiseId++;
  }

  private markForCheck(): void {
    if (!this.destroyed) this.changeDetector.markForCheck();
  }
}

@Pipe({
  name: 'appNumber',
})
export class AppNumberPipe implements PipeTransform {
  public transform(value: any, format = '1.0-2'): string | null {
    if (value === null || value === undefined || value === '') return null;

    const numeric = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(numeric)) return null;

    const parts = format.split('.');
    const minimumIntegerDigits = Number.parseInt(parts[0], 10) || 1;
    const minimumFractionDigits = parts[1] ? Number.parseInt(parts[1], 10) : 0;
    const maximumFractionDigits = parts[2] ? Number.parseInt(parts[2], 10) : minimumFractionDigits;

    return new Intl.NumberFormat(undefined, {
      minimumIntegerDigits,
      minimumFractionDigits,
      maximumFractionDigits,
    }).format(numeric);
  }
}

@Pipe({
  name: 'appDate',
})
export class AppDatePipe implements PipeTransform {
  public transform(value: any): string | null {
    if (value === null || value === undefined || value === '') return null;

    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return null;

    return new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  }
}

@NgModule({
  declarations: [
    AppIfDirective,
    AppForDirective,
    AppAsyncPipe,
    AppNumberPipe,
    AppDatePipe,
  ],
  exports: [
    AppIfDirective,
    AppForDirective,
    AppAsyncPipe,
    AppNumberPipe,
    AppDatePipe,
  ],
})
export class AppCommonModule {}
