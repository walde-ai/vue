import { none, some, type Option } from '@walde.ai/sdk/browser';

const ASCII_CONTROL_LIMIT = 32;
const ASCII_DELETE = 127;
const ASCII_BACKSLASH = 92;

function hasForbiddenCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < ASCII_CONTROL_LIMIT || code === ASCII_DELETE || code === ASCII_BACKSLASH) {
      return true;
    }
  }
  return false;
}

/**
 * Turns a raw `redirect` query value into a normalized same-origin path
 * (`pathname + search + hash`) when all open-redirect invariants hold, and
 * `none()` otherwise.
 */
export function safeRedirectTarget(raw: unknown, origin: string): Option<string> {
  if (typeof raw !== 'string') {
    return none();
  }
  if (raw.length === 0 || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) {
    return none();
  }
  if (hasForbiddenCharacter(raw)) {
    return none();
  }

  try {
    const base = new URL(origin);
    if (base.origin === 'null') {
      return none();
    }
    const parsed = new URL(raw, base.origin);
    if (parsed.origin !== base.origin) {
      return none();
    }
    const normalized = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    if (!normalized.startsWith('/') || normalized.startsWith('//')) {
      return none();
    }
    return some(normalized);
  } catch {
    return none();
  }
}
