import { Component, OnInit } from 'src/framework/core';
import { AppStore } from "./store/app-store.service";
import { AuthEffects } from "./+auth/effects/auth.effects";
import { getIsAuthenticated, getLoggingInProgress } from "./+auth/reducers";
import { Observable } from './core/rx';
import { filter } from './core/rx';

@Component({
  selector: "app-root",
  templateUrl: "./app.component.html",
  styleUrls: ["./app.component.scss"],
})
export class AppComponent implements OnInit {
  public isLoggingIn$: Observable<boolean> =
    this.store.select(getLoggingInProgress);

  public isAuthenticated$: Observable<boolean> =
    this.store.select(getIsAuthenticated);

  constructor(private store: AppStore, private authEffects: AuthEffects) {}

  ngOnInit(): void {
    // Keep subscription hook for future side effects; auth routing is handled by guards/login.
  }
}
