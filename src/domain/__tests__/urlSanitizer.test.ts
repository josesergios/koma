import { describe, expect, it } from 'vitest';
import { getSafeExternalHref, sanitizeCustomUrl } from '../urlSanitizer';

describe('sanitizeCustomUrl', () => {
  it('accepts null, undefined, and empty strings as null', () => {
    expect(sanitizeCustomUrl(null)).toEqual({ valid: true, url: null });
    expect(sanitizeCustomUrl(undefined)).toEqual({ valid: true, url: null });
    expect(sanitizeCustomUrl('   ')).toEqual({ valid: true, url: null });
  });

  it('accepts valid https and http URLs and trims surrounding spaces', () => {
    const https = sanitizeCustomUrl('  https://crunchyroll.com/series/123?ep=4  ');
    expect(https.valid).toBe(true);
    expect(https.url).toBe('https://crunchyroll.com/series/123?ep=4');

    const http = sanitizeCustomUrl('http://example.org/manga/one-piece');
    expect(http.valid).toBe(true);
    expect(http.url).toBe('http://example.org/manga/one-piece');
  });

  it('blocks XSS vectors and dangerous protocols', () => {
    const maliciousInputs = [
      'javascript:alert(1)',
      'JAVASCRIPT:void(0)',
      '  javaScript:alert("xss")',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      'ftp://files.example.com/ep1.mkv',
    ];

    for (const input of maliciousInputs) {
      const result = sanitizeCustomUrl(input);
      expect(result.valid, `expected "${input}" to be rejected`).toBe(false);
      expect(result.url).toBeNull();
      expect(getSafeExternalHref(input)).toBeNull();
    }
  });

  it('rejects malformed URLs, control characters, and overly long URLs', () => {
    expect(sanitizeCustomUrl('not-a-url').valid).toBe(false);
    expect(sanitizeCustomUrl('https://example.com/\n<script>').valid).toBe(false);
    expect(sanitizeCustomUrl(`https://example.com/${'a'.repeat(2050)}`).valid).toBe(false);
  });
});
