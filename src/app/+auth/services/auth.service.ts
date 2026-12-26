import { Injectable } from 'src/framework/core';
import { BehaviorSubject, Observable } from '../../core/rx';
import { AppStore } from "../../store/app-store.service";
import { Initialize, LoginFailer, LoginSuccess } from "../actions/auth-actions";
import { AuthClientService } from "../../core/auth-client.service";
import { Router } from "../../core/router";

@Injectable({
  providedIn: "root",
})
export class AuthService {
  private user: any = null;
  private isLoading$: BehaviorSubject<Boolean> = new BehaviorSubject<Boolean>(true);

  constructor(
    private firebaseAuth: AuthClientService,
    private store: AppStore,
    private router: Router
  ) {
    this.store.dispatch(Initialize());
    this.firebaseAuth.authState.subscribe((user) => {
      if (user) {
        this.user = user;
        this.store.dispatch(LoginSuccess({ user }));
      } else {
        this.store.dispatch(LoginFailer({ error: "relogin failed" }));
      }
    });
  }

  public get loading$(): Observable<Boolean> {
    return this.isLoading$.asObservable();
  }

  public get authenticated(): boolean {
    return this.user !== null;
  }

  public get currentUser() {
    return this.firebaseAuth.user;
  }

  public emailLogin(email: string, password: string): Promise<any> {
    console.log("login with mail");
    return this.firebaseAuth.signInWithEmailAndPassword(email, password);
  }

  public logout() {
    this.firebaseAuth.signOut().finally(() => {
      this.user = null;
      this.router.navigate(["/login"]);
    });
  }

  public resetPassword(newPassword: string, oldPassword: string): Promise<any> {
    return Promise.reject('resetPassword not implemented in dependency-free auth client yet');
  }
}
