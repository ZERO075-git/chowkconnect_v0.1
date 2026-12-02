import { describe, expect, it } from 'vitest';
import en from '../i18n/en.json';
import { formatInr } from '../utils/format';

describe('ChowkConnect Client Utilities & English Locale', () => {
  it('formats Indian Rupee amounts cleanly', () => {
    expect(formatInr(1800)).toContain('1,800');
    expect(formatInr(0)).toContain('0');
  });

  it('provides complete English translation sections', () => {
    expect(en.brand).toBe('ChowkConnect');
    expect(en.auth).toBeDefined();
    expect(en.features).toBeDefined();
    expect(en.worker).toBeDefined();
    expect(en.hirer).toBeDefined();
    expect(en.admin).toBeDefined();
  });
});
