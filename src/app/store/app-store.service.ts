import { Injectable } from '@angular/core';
import { Store } from './ngrx-mini';
import { APP_REDUCERS, AppState } from './state';

@Injectable({ providedIn: 'root' })
export class AppStore extends Store<AppState> {
  private effects: Array<{ handle: (action: any) => void }> = [];

  constructor() {
    super();
    const reducer = (state: AppState | undefined, action: any): AppState => {
      const s = state || ({} as AppState);
      return {
        auth: APP_REDUCERS.auth(s.auth, action),
      };
    };
    this.init(reducer);
  }

  registerEffect(effect: { handle: (action: any) => void }): void {
    this.effects.push(effect);
  }

  dispatch(action: any): void {
    super.dispatch(action);
    for (const effect of this.effects.slice()) effect.handle(action);
  }
}
