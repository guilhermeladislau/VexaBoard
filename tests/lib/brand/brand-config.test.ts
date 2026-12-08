import { describe, expect, it } from 'vitest';
import { DEFAULT_BRAND } from '@/lib/brand/brand-config';

describe('DEFAULT_BRAND (single-brand build)', () => {
  it('uses the VexaBoard product identity for full chrome', () => {
    expect(DEFAULT_BRAND.productName).toBe('VexaBoard');
    expect(DEFAULT_BRAND.shortName).toBe('VexaBoard');
    expect(DEFAULT_BRAND.markSrc).toBe('/vexaboard-mark.png');
    expect(DEFAULT_BRAND.themeColor).toBe('#1d4ed8');
  });

  it('marks its horizontal logo as already containing the wordmark', () => {
    expect(DEFAULT_BRAND.logoHasWordmark).toBe(true);
    expect(DEFAULT_BRAND.logoSrc).toBe('/vexaboard-logo-horizontal.png');
  });
});
