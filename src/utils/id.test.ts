import { describe, expect, it, vi } from 'vitest';
import { createUniqueId } from './id';

describe('id utility', () => {
  it('generates distinct unique identifiers', () => {
    const firstId = createUniqueId();
    const secondId = createUniqueId();
    expect(firstId.length).toBeGreaterThan(8);
    expect(firstId).not.toBe(secondId);
  });

  it('falls back safely when crypto.randomUUID is unavailable', () => {
    const spy = vi.spyOn(globalThis, 'crypto', 'get').mockReturnValue({} as Crypto);
    const fallbackId = createUniqueId();
    expect(fallbackId.startsWith('id-')).toBe(true);
    spy.mockRestore();
  });
});
