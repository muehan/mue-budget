// Minimal decorator metadata support (replaces reflect-metadata).

const ownStore = new WeakMap<object, Map<string, any>>();

function bucket(target: object, create: boolean): Map<string, any> | undefined {
  let map = ownStore.get(target);
  if (!map && create) {
    map = new Map<string, any>();
    ownStore.set(target, map);
  }
  return map;
}

export function defineMetadata(key: string, value: any, target: object, propertyKey?: string | symbol): void {
  const owner = propertyKey !== undefined ? (target as any)[propertyKey] ?? target : target;
  bucket(owner, true)!.set(key, value);
}

export function getOwnMetadata(key: string, target: object, propertyKey?: string | symbol): any {
  const owner = propertyKey !== undefined ? (target as any)[propertyKey] : target;
  if (!owner) return undefined;
  return bucket(owner, false)?.get(key);
}

export function getMetadata(key: string, target: object, propertyKey?: string | symbol): any {
  let current: any = propertyKey !== undefined ? (target as any)[propertyKey] : target;
  while (current) {
    const value = getOwnMetadata(key, current);
    if (value !== undefined) return value;
    current = Object.getPrototypeOf(current);
  }
  return undefined;
}

// TypeScript's __metadata helper (emitted with emitDecoratorMetadata) delegates here.
(Reflect as any).metadata = (key: string, value: any) =>
  (target: object, propertyKey?: string | symbol) => defineMetadata(key, value, target, propertyKey);

export const ANNOTATIONS = 'mue:annotations';
export const PARAM_TOKENS = 'mue:paramTokens';
export const INPUTS = 'mue:inputs';
export const HOST_LISTENERS = 'mue:hostListeners';
export const HOST_BINDINGS = 'mue:hostBindings';

export function annotationOf<T>(target: any): T | undefined {
  return getOwnMetadata(ANNOTATIONS, target);
}
