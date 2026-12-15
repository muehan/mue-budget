import { Injectable } from '@angular/core';
import { Router, CanActivate } from '@angular/router';
import { filter } from '../core/rx';
import { switchMap } from '../core/rx';
import { tap } from '../core/rx';
import { Observable, of } from '../core/rx';
import { AppStore } from '../store/app-store.service';
import { getLoggingInProgress, getIsAuthenticated } from '../+auth/reducers';

@Injectable({
  providedIn: 'root'
})
export class AuthGuardService implements CanActivate {
  
  constructor(
    private store: AppStore,
    private router: Router,
  ) { }

  canActivate(): any {
    console.log('authguard canActivate');
    return this.store.select(getLoggingInProgress).pipe(
      filter((status) => status === false),
      switchMap(() => this.store.select(getIsAuthenticated)),
      tap((auth) => {
        console.log(auth);
        if (!auth) {
          this.router.navigate(['/login']);
        }
      }),
    );
  }
}
