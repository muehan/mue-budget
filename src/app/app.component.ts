import { Component, OnInit } from "@angular/core";
import { AppStore } from "./store/app-store.service";
import { AuthEffects } from "./+auth/effects/auth.effects";
import { getIsAuthenticated, getLoggingInProgress } from "./+auth/reducers";
import { Observable } from "rxjs/internal/Observable";
import { filter } from "rxjs/operators";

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
    this.isAuthenticated$.pipe(filter((x) => x === true)).subscribe((_) => {})
      .unsubscribe;
  }
}
