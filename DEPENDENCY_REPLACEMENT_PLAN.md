# Dependency Replacement Plan (mue-budget)

Goal: replace third-party runtime/build dependencies with in-repo code to eliminate external dependency vulnerabilities. This is effectively a staged rewrite; do it incrementally to keep the app working.

## Current dependency surface (audit)
- Framework/runtime: `@angular/*` (core/common/router/forms/animations/platform-browser), `zone.js`, `rxjs`, `tslib`
- State: `@ngrx/store`, `@ngrx/effects`, `@ngrx/store-devtools` (small usage: auth state/actions/reducer/selectors)
- UI: `@angular/material` + CDK + `material-community-components`/`mat-color-picker` (used across dialogs/forms/lists/icons/menus/sidenav)
- Backend SDK: `firebase`, `@angular/fire` compat (Auth + Realtime Database in 5 services + auth module/shared module)
- Tooling/build/test: Angular CLI/build-angular, karma/jasmine/protractor/tslint/typescript, firebase-tools, etc.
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

### Phase 3 - Replace RxJS usage with custom observables (TODO)
- [ ] Implement tiny observable utilities used: `BehaviorSubject`/`Observable`-lite, `map/switchMap/filter/tap` helpers (or convert to async/Promise+signals).
- [ ] Migrate services/components off `rxjs` operators.
- [ ] Remove `rxjs` dependency.
- [ ] Acceptance: CRUD streams still update UI.

### Phase 4 - Replace Firebase/AngularFire with own data/auth layer (IN PROGRESS)
- [x] Implement Firebase REST client for Realtime DB (fetch + auth token, polling) matching current API.
- [x] Implement auth (email/password) via Firebase Auth REST endpoints (no SDK).
- [x] Replace AngularFire usage in 5 services + auth/monthly component with app-owned clients.
- [x] Remove AngularFire/Firebase SDK imports from source and drop `firebase`/`@angular/fire` from `package.json` deps.
- [x] Remove unused `firebase-tools` from `package.json`.
- [ ] Move config out of SDK init; keep env config (still uses `environment.firebaseConfig`).
- [ ] Acceptance: login + CRUD + realtime updates work (needs runtime smoke test).

### Phase 5 - Replace Angular Material / UI components (IN PROGRESS)
- [x] Replace MCC color picker with native `<input type="color">` in category dialogs; remove `MccColorPickerModule`.
- [x] Remove `material-community-components` and `mat-color-picker` from `package.json` (code no longer uses them).
- [ ] Build minimal design-system components/directives for used elements: button, icon, input/form-field, select, list, dialog, datepicker, card, toolbar/sidenav/menu.
- [ ] Replace Material imports in `SharedModule` with own components; update templates.
- [ ] Remove `@angular/material`, `@angular/cdk`.
- [ ] Acceptance: UI renders and forms/dialogs function.

### Phase 6 - Replace Angular router/common/forms/platform (TODO, large)
- [ ] Implement custom router (route table, outlet, navigation, guards) and template bindings.
- [ ] Replace reactive/forms directives used (formGroup/formControl/validators) with own implementation.
- [ ] Replace DI/bootstrap/module system with explicit composition.
- [ ] Migrate components one feature at a time: auth -> shared shell -> transactions -> reporting -> shopping-list.
- [ ] Acceptance: feature parity without `@angular/*`.

### Phase 7 - Replace build/test toolchain (TODO, large)
- [ ] Introduce custom build script (Node + esbuild/rollup replacement is itself a dep; truly dep-free means custom bundler/transpiler - high cost).
- [ ] Replace `zone.js`, `tslib` helpers with inlined/runtime code as needed.
- [ ] Replace karma/jasmine/protractor with minimal node test runner/assertions; or keep as dev-only (lower risk than runtime deps).
- [ ] Update scripts in `package.json`; remove replaced packages.
- [ ] Acceptance: `npm run build`/`start`/`test` use in-repo tooling.

### Phase 8 - Final cleanup & security verification (TODO)
- [ ] Remove unused packages/files, lockfile entries; regenerate lockfile.
- [ ] Run audit (`npm audit`) and confirm no vulnerable runtime deps remain.
- [ ] Smoke-test all routes and CRUD flows; document any behavior changes.
- [ ] Mark all steps DONE.

## Recommended next slice (smallest real progress)
Start with **Phase 2 (replace NgRx)** because it is isolated (auth-only state, ~23 refs) and removes 3 packages with no UI rewrite.

## Status summary
- DONE: Phase 0 (audit + plan); Phase 2 (NgRx removed, custom store wired); Phase 4 source migration (Firebase/AngularFire/NgRx removed from source).
- IN PROGRESS: Phase 1 (seams exist but RouterLike/StoreLike contracts not formalized), Phase 5 (MCC color picker removed/replaced; Angular Material still in use).
- TODO: Phase 3 (RxJS), Phase 6 (Angular runtime), Phase 7 (toolchain), Phase 8 (lockfile cleanup/audit).
- Verification: `npm run build:dev` passes on current changes.
- Blocker/risk: "replace all dependencies" includes Angular itself + build toolchain; this is a full framework rewrite. Needs incremental migration and clear parity tests.
