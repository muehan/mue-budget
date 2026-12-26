import { InjectionToken } from 'src/framework/core';

export const APP_DOCUMENT = new InjectionToken<Document>('APP_DOCUMENT', {
  providedIn: 'root',
  factory: () => document,
});
