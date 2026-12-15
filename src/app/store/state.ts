import { AuthState, authReducer } from '../+auth/reducers/auth.reducer';
import { createFeatureSelector } from './ngrx-mini';

export interface AppState {
    auth: AuthState;
}

export const getAuthState = createFeatureSelector<AuthState>('auth');

export const APP_REDUCERS = {
    auth: authReducer,
};
