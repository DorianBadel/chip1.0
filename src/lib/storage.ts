/**
 * Tiny key-value persistence. Uses the native `ChipStorage` module when the
 * host app provides it, otherwise an in-memory map (Lynx Explorer, tests).
 */

const memory = new Map<string, string>();

function nativeStorage() {
  const nm = (globalThis as { NativeModules?: Record<string, unknown> })
    .NativeModules;
  return nm?.ChipStorage as
    | {
        getItem(key: string, cb: (v: string | null) => void): void;
        setItem(key: string, v: string): void;
        removeItem(key: string): void;
      }
    | undefined;
}

export function getItem(key: string): Promise<string | null> {
  const mod = nativeStorage();
  if (!mod) return Promise.resolve(memory.get(key) ?? null);
  return new Promise((resolve) => mod.getItem(key, (v) => resolve(v ?? null)));
}

export function setItem(key: string, value: string): void {
  const mod = nativeStorage();
  if (mod) mod.setItem(key, value);
  else memory.set(key, value);
}

export function removeItem(key: string): void {
  const mod = nativeStorage();
  if (mod) mod.removeItem(key);
  else memory.delete(key);
}

export async function getJSON<T>(key: string, fallback: T): Promise<T> {
  const raw = await getItem(key);
  if (raw == null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function setJSON(key: string, value: unknown): void {
  setItem(key, JSON.stringify(value));
}
