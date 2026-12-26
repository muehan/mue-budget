# Dependency Replacement Plan (mue-budget)

Goal: replace third-party runtime/build dependencies with in-repo code to eliminate external dependency vulnerabilities. This is effectively a staged rewrite; do it incrementally to keep the app working.

## Current dependency surface (audit)
- Framework/runtime: `@angular/*` (core/router/compiler/platform-browser; common remains only as an Angular platform peer), `zone.js`, `rxjs`, `tslib`
- State: app-owned `src/app/store/ngrx-mini.ts` + `AppStoreService`; no `@ngrx/*`
- UI: app-owned `ui-*` templates/styles + `UiDialogService`/`UiModule`; no Material/CDK/animations
- Backend: Firebase Auth/Realtime Database REST clients in `src/app/core`; no Firebase SDK/AngularFire
- Tooling/build: Angular CLI/build-angular, TypeScript, `@types/node`; karma/jasmine/protractor/tslint removed
- App size: ~19 components, 7 services, 1 guard, 1 pipe, ~88 TS/HTML/SCSS files under `src/app`.

## Strategy (safe order)
1. **Stabilize & isolate**: add seam interfaces around Firebase/Router/Store so features depend on app-owned interfaces.
2. **Replace low-coupling deps first** (pure TS/util deps), keep Angular running.
3. **Replace state/routing/data layers** with small custom implementations.
4. **Replace UI layer** ( hardest / most code ).
5. **Replace Angular framework/runtime** last (custom component/render/router system) or migrate to plain TS + Web Components.
6. **Replace build/test toolchain** with minimal custom scripts (esbuild/tsc-free? -> custom bundler is costly) / or plain tsc+rollup substitute.
7. Remove packages from `package.json` only after each seam is fully migrated.

## Step-by-step plan

### Phase 0 - Audit & plan (DONE)
- [x] Inventory dependencies and where used (Angular/RxJS/NgRx/Firebase/Material).
- [x] Identify app feature surface (auth, budget categories/subcategories/transactions, reporting, shopping list).
- [x] Create this plan with status tracking.

### Phase 1 - Create app-owned abstraction seams (IN PROGRESS)
- [x] Define `src/app/core/firebase-db.service.ts` and `src/app/core/auth-client.service.ts` as app-owned seams.
- [x] Wrap Firebase DB reads/writes behind `FirebaseDbService` (REST/polling) used by 5 services + monthly reporting.
- [x] Wrap Firebase Auth behind `AuthClientService` (REST) used by `AuthService`.
- [x] Wrap NgRx selectors/dispatch behind a small app store facade used by components (`src/app/store/app-store.service.ts`).
- [x] Acceptance (partial): store/db/auth seams centralized; AngularFire/Firebase SDK still in `SharedModule`/package deps until full removal.


### Phase 2 - Replace NgRx (small, good first win) (DONE)
- [x] Implement minimal store (`BehaviorSubject`-based) with `select`, `dispatch`, reducers/effects-lite for auth.
- [x] Rewire `app.module.ts`, `auth-guard.service.ts`, login/auth effects to custom store.
- [x] Remove `@ngrx/*` from code and `package.json`.
- [x] Acceptance: `ng build --configuration=test` succeeds; login/guard flow wired (runtime smoke test still TODO).

### Phase 3 - Replace RxJS usage with custom observables (SOURCE DONE)
- [x] Implement tiny observable utilities used: `BehaviorSubject`/`Observable`-lite, `map/switchMap/filter/tap/distinctUntilChanged` helpers in `src/app/core/rx.ts`.
- [x] Migrate services/components off `rxjs` operators and imports (no `from 'rxjs'` in `src/app`).
- [ ] Remove `rxjs` dependency (still required by Angular framework internals until Phase 6).
- [ ] Acceptance: CRUD streams still update UI (runtime smoke test still TODO).

### Phase 4 - Replace Firebase/AngularFire with own data/auth layer (IN PROGRESS)
- [x] Implement Firebase REST client for Realtime DB (fetch + auth token, polling) matching current API.
- [x] Implement auth (email/password) via Firebase Auth REST endpoints (no SDK).
- [x] Replace AngularFire usage in 5 services + auth/monthly component with app-owned clients.
- [x] Remove AngularFire/Firebase SDK imports from source and drop `firebase`/`@angular/fire` from `package.json` deps.
- [x] Remove unused `firebase-tools` from `package.json`.
- [ ] Move config out of SDK init; keep env config (still uses `environment.firebaseConfig`).
- [ ] Acceptance: login + CRUD + realtime updates work (needs runtime smoke test).

### Phase 5 - Replace Angular Material / UI components (DONE)
- [x] Replace MCC color picker with native `<input type="color">` in category dialogs; remove `MccColorPickerModule`.
- [x] Remove `material-community-components` and `mat-color-picker` from `package.json` (code no longer uses them).
- [x] Replace Material templates with native elements and app-owned CSS classes (`ui-*`); use native `<select>`, `<input type="date">`, `<input type="checkbox">`, `<details>`.
- [x] Replace Material dialog API with `UiDialogService`/`UiDialogRef`/`UI_DIALOG_DATA` (`src/app/core/ui-dialog.service.ts`).
- [x] Replace Material imports in `SharedModule` with `UiModule`; remove `BrowserAnimationsModule`.
- [x] Remove `@angular/material`, `@angular/cdk`, `@angular/animations` from `package.json`.
- [ ] Acceptance: UI renders and forms/dialogs function (runtime smoke test still TODO).

### Phase 6 - Replace Angular router/platform (IN PROGRESS, large)
- [x] Replace reactive/template forms with `src/app/core/forms.ts` + `AppFormControlDirective`; remove `@angular/forms` source dependency.
- [x] Replace `@angular/common` template surface with `AppCommonModule` (`appIf`, `appFor`, `appAsync`, `appNumber`, `appDate`) and native style bindings; remove source imports from app code.
- [x] Implement custom router (`src/app/core/router.ts`: hash-based route table, `router-outlet`, `routerLink`, guard-aware navigation) and rewire app routes.
- [x] Remove `@angular/router` from source and `package.json`; flatten lazy Angular route modules into root route config.
- [ ] Replace DI/bootstrap/module system with explicit composition.
- [ ] Migrate components one feature at a time: auth -> shared shell -> transactions -> reporting -> shopping-list.
- [x] Acceptance (router slice): login/guard redirect, all routes, sidebar/header `routerLink`, and logout verified in headless Chromium with mocked Firebase REST endpoints; zero page/console errors.
- [ ] Acceptance (full framework): feature parity without `@angular/*`.

### Phase 7 - Replace build/test toolchain (TODO, large)
- [ ] Introduce custom build script (Node + esbuild/rollup replacement is itself a dep; truly dep-free means custom bundler/transpiler - high cost).
- [ ] Replace `zone.js`, `tslib` helpers with inlined/runtime code as needed.
- [x] Remove unused karma/jasmine/protractor/tslint/e2e scaffolding and scripts.
- [ ] Replace Angular CLI/build-angular with in-repo build/serve tooling.
- [x] Add `npm run typecheck` as a lint-free TypeScript gate; `npm run build:dev` remains the Angular template/typecheck gate.
- [ ] Acceptance: `npm run build`/`start` use in-repo tooling.

### Phase 8 - Final cleanup & security verification (TODO)
- [ ] Remove unused packages/files, lockfile entries; regenerate lockfile.
- [ ] Run audit (`npm audit`) and confirm no vulnerable runtime deps remain.
- [x] Smoke-test all routes and shopping-list add-item flow with mocked Firebase REST endpoints (unauth redirect, login, all routes, routerLink navigation, logout). Remaining CRUD dialog flows still need smoke tests.
- [ ] Mark all steps DONE.

## Recommended next slice (smallest real progress)
Replace DI/bootstrap/module system with explicit composition so `@angular/core` + `@angular/platform-browser` can be removed; keep Angular CLI/build-angular until Phase 7.

## Status summary
- DONE: Phase 0 (audit + plan); Phase 2 (NgRx removed, custom store wired); Phase 4 source migration (Firebase/AngularFire removed from source); Phase 5 (Angular Material/CDK/animations removed from source and deps); Phase 3 source migration (RxJS imports replaced by `src/app/core/rx.ts`).
- IN PROGRESS: Phase 1 (seams exist but RouterLike/StoreLike contracts not formalized); Phase 3 package removal (rxjs remains as Angular framework peer).
- DONE: Phase 7 test/lint scaffolding cleanup (karma/jasmine/protractor/tslint/e2e files, scripts, and dev deps removed; `typecheck` script added).
- DONE: Forms replacement (`@angular/forms` removed from source and `package.json`; app-owned `UntypedFormGroup`, `UntypedFormControl`, `Validators.required`, and `AppFormControlDirective`).
- DONE: Common template replacement (`AppCommonModule`: `appIf`, `appFor`, `appAsync`, `appNumber`, `appDate`; native `[style.*]`; no `@angular/common` source imports; `DOCUMENT` replaced by `APP_DOCUMENT` token).
- DONE: Router replacement (`@angular/router`, `@angular/common`, `@angular/platform-browser-dynamic` removed from `package.json`; source uses `src/app/core/router.ts`; `ShopingListModule` imported eagerly in `AppModule` to preserve AOT directive/pipe scope).
- TODO: Phase 6 remaining Angular runtime (bootstrap/DI/platform-browser/core), remaining Phase 7 (Angular CLI/build-angular), Phase 8 (audit + remaining CRUD flow smoke tests).
- Verification: `npm run typecheck`, `npm run build`, `npm run build:dev`, and `npm run build:prod` pass; `build:dev` initial total ~202.8 kB. Headless Chromium smoke test (mocked Firebase Auth/DB REST) covers unauth redirect, login, all 6 routes, sidebar/header navigation, shopping-list add-item POST, and logout with zero page/console errors. `npm audit` still reports vulnerabilities from Angular 14/build-toolchain transitive packages.
- Blocker/risk: "replace all dependencies" includes Angular itself + build toolchain; this is a full framework rewrite. Needs incremental migration and clear parity tests.
