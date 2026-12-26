import { Injectable } from 'src/framework/core';
import { BehaviorSubject } from './rx';
import { environment } from '../../environments/environment';
import { AuthSessionService } from './auth-session.service';

export interface AuthUser {
  uid: string;
  email: string;
  displayName?: string;
  emailVerified?: boolean;
}

@Injectable({ providedIn: 'root' })
export class AuthClientService {
  private apiKey = environment.firebaseConfig.apiKey;
  private authState$ = new BehaviorSubject<AuthUser | null>(this.session.getUser<AuthUser>());

  constructor(private session: AuthSessionService) {}

  get authState() {
    return this.authState$.asObservable();
  }

  get user() {
    return this.authState$.asObservable();
  }

  async signInWithEmailAndPassword(email: string, password: string) {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${this.apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    });
    const data = await res.json();
    if (!res.ok) throw data.error || data;
    const user: AuthUser = { uid: data.localId, email: data.email, displayName: data.displayName };
    this.session.setSession(data.idToken, user);
    this.authState$.next(user);
    return { user };
  }

  async signOut() {
    this.session.clear();
    this.authState$.next(null);
  }

  get currentUser() {
    return Promise.resolve(this.session.getUser<AuthUser>());
  }
}
