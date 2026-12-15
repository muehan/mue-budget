import { DOCUMENT } from '@angular/common';
import {
  ApplicationRef,
  ComponentFactoryResolver,
  Inject,
  Injectable,
  Injector,
  Type,
} from '@angular/core';
import { InjectionToken } from '@angular/core';
import { Observable, Subject } from './rx';

export const UI_DIALOG_DATA = new InjectionToken<any>('UI_DIALOG_DATA');

export interface UiDialogConfig {
  width?: string;
  height?: string;
  maxWidth?: string;
  data?: any;
}

export class UiDialogRef<R = any> {
  private closed = new Subject<R>();
  private done = false;
  private componentRef: { destroy(): void } | null = null;
  private backdrop: HTMLElement | null = null;

  attach(componentRef: { destroy(): void }, backdrop: HTMLElement): void {
    this.componentRef = componentRef;
    this.backdrop = backdrop;
  }

  afterClosed(): Observable<R> {
    return this.closed.asObservable();
  }

  close(result?: R): void {
    if (this.done) return;
    this.done = true;
    this.closed.next(result as R);
    this.closed.complete();
    if (this.componentRef) this.componentRef.destroy();
    if (this.backdrop && this.backdrop.parentNode) {
      this.backdrop.parentNode.removeChild(this.backdrop);
    }
  }
}

@Injectable({ providedIn: 'root' })
export class UiDialogService {
  constructor(
    private resolver: ComponentFactoryResolver,
    private injector: Injector,
    private appRef: ApplicationRef,
    @Inject(DOCUMENT) private document: Document,
  ) {}

  open<T, R = any>(component: Type<T>, config: UiDialogConfig = {}): UiDialogRef<R> {
    const ref = new UiDialogRef<R>();
    const childInjector = Injector.create({
      providers: [
        { provide: UiDialogRef, useValue: ref },
        { provide: UI_DIALOG_DATA, useValue: config.data },
      ],
      parent: this.injector,
    });
    const factory = this.resolver.resolveComponentFactory(component as any);
    const componentRef = factory.create(childInjector);
    this.appRef.attachView(componentRef.hostView);

    const backdrop = this.document.createElement('div');
    backdrop.className = 'ui-dialog-backdrop';
    const pane = this.document.createElement('div');
    pane.className = 'ui-dialog-pane';
    if (config.width) pane.style.width = config.width;
    if (config.height) pane.style.height = config.height;
    if (config.maxWidth) pane.style.maxWidth = config.maxWidth;
    pane.appendChild(componentRef.location.nativeElement);
    backdrop.appendChild(pane);
    this.document.body.appendChild(backdrop);
    ref.attach(componentRef, backdrop);
    return ref;
  }
}
