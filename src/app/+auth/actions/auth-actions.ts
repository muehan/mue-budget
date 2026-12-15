import { FireBaseLoginModel } from "../models/firebase.models";
import { createAction, props } from "../../store/ngrx-mini";

export const Login = createAction<FireBaseLoginModel>("[Auth] Login");

export const LoginSuccess = createAction<{ user: any }>("[Auth] Login Success");

export const LoginFailer = createAction<{ error: any }>("[Auth] Login failed");

export const Initialize = createAction("[Auth] Login Initialize");
