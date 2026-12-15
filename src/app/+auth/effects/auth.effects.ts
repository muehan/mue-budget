import { Injectable } from "@angular/core";
import { AuthService } from "../services/auth.service";
import { AuthActions } from "../actions";
import { LoginFailer, LoginSuccess } from "../actions/auth-actions";
import { AppStore } from "../../store/app-store.service";

@Injectable()
export class AuthEffects {
  constructor(private authService: AuthService, private store: AppStore) {
    store.registerEffect(this);
  }

  handle(action: any): void {
    if (!action || action.type !== AuthActions.Login.type) return;
    this.authService
      .emailLogin(action.mail, action.password)
      .then((response) => this.store.dispatch(LoginSuccess({ user: response.user })))
      .catch((error) => this.store.dispatch(LoginFailer({ error: error })));
  }
}
