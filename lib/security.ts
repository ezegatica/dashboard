const SLUG_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/;

/**
 * Validates that a redirect target is a strictly relative same-origin path.
 * Rejects absolute URLs, protocol-relative URLs (//), backslash tricks (/\),
 * and ASCII control characters.
 */
export function sanitizeRedirectPath(
  raw: string | null | undefined,
  fallback = '/dashboard'
): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const value = raw.trim();
  if (!value.startsWith('/')) return fallback;
  if (value.startsWith('//') || value.startsWith('/\\')) return fallback;
  if (/[\x00-\x1f\x7f]/.test(value)) return fallback;

  try {
    const parsed = new URL(value, 'https://placeholder.invalid');
    if (parsed.origin !== 'https://placeholder.invalid') {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Ensures a URL string parses cleanly and uses strictly http: or https:.
 */
export function assertHttpUrl(raw: unknown, label = 'URL'): string {
  if (typeof raw !== 'string') {
    throw new Error(`${label} inválida`);
  }
  const value = raw.trim();
  if (!value || value.length > 2048) {
    throw new Error(`${label} inválida o demasiado larga`);
  }
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${label} inválida`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`${label} debe usar http:// o https://`);
  }
  return value;
}

/**
 * Validates a slug for safe path interpolation (no slashes, dots, or query chars).
 */
export function assertSafeSlug(raw: unknown, label = 'slug'): string {
  if (typeof raw !== 'string') {
    throw new Error(`${label} inválido`);
  }
  const value = raw.trim();
  if (!SLUG_REGEX.test(value)) {
    throw new Error(
      `${label} inválido (solo letras, números, guiones y guiones bajos, máx 128 caracteres)`
    );
  }
  return value;
}

/**
 * Strictly parses a positive integer (>= 1). Rejects partial strings like "12abc".
 */
export function parsePositiveInt(
  raw: unknown,
  options?: { max?: number }
): number | null {
  const str = typeof raw === 'number' ? String(raw) : typeof raw === 'string' ? raw.trim() : '';
  if (!/^\d+$/.test(str)) return null;
  const num = Number(str);
  if (!Number.isSafeInteger(num) || num < 1) return null;
  if (options?.max !== undefined && num > options.max) return options.max;
  return num;
}

/**
 * Validates a string field with required/max bounds.
 */
export function assertBoundedString(
  raw: unknown,
  label: string,
  maxLength: number,
  options?: { allowEmpty?: boolean }
): string {
  if (typeof raw !== 'string') {
    throw new Error(`${label} inválido`);
  }
  const value = raw.trim();
  if (!options?.allowEmpty && value.length === 0) {
    throw new Error(`${label} es obligatorio`);
  }
  if (value.length > maxLength) {
    throw new Error(`${label} no puede superar ${maxLength} caracteres`);
  }
  return value;
}
