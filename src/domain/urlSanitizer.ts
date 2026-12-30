const MAX_URL_LENGTH = 2048;

export interface SanitizeUrlResult {
  valid: boolean;
  url: string | null;
  error?: string;
}

/**
 * Validates and sanitizes user-provided external URLs.
 * Allows only empty/null values or explicit http:// / https:// URLs to prevent XSS.
 */
export function sanitizeCustomUrl(raw: string | null | undefined): SanitizeUrlResult {
  if (raw == null) {
    return { valid: true, url: null };
  }

  const trimmed = raw.trim();
  if (trimmed === '') {
    return { valid: true, url: null };
  }

  if (trimmed.length > MAX_URL_LENGTH) {
    return {
      valid: false,
      url: null,
      error: `A URL deve ter no máximo ${MAX_URL_LENGTH} caracteres.`,
    };
  }

  // Reject control characters or whitespace inside URL
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) {
    return {
      valid: false,
      url: null,
      error: 'A URL contém caracteres inválidos.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      url: null,
      error: 'URL inválida. Use o formato completo iniciando com https:// ou http://.',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      valid: false,
      url: null,
      error: 'Apenas links http:// ou https:// são permitidos.',
    };
  }

  if (!parsed.hostname) {
    return {
      valid: false,
      url: null,
      error: 'A URL precisa incluir um domínio válido.',
    };
  }

  return { valid: true, url: parsed.toString() };
}

/**
 * Safe helper for rendering href attributes in UI: returns null if unsafe.
 */
export function getSafeExternalHref(url: string | null | undefined): string | null {
  const result = sanitizeCustomUrl(url);
  return result.valid ? result.url : null;
}
