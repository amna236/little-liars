import { useState } from "react";

const PREFIX = "little-liars:";

export function read<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(PREFIX + key) ?? "null") ?? fallback; } catch { return fallback; }
}
export function write(key: string, value: unknown) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* private mode: play on without it */ }
}
export function useStored<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => read(key, fallback));
  const set = (next: T) => { setValue(next); write(key, next); };
  return [value, set] as const;
}
