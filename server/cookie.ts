const COOKIE_NAME = 'schedulify_token';

export function readTokenCookie(header: string | undefined): string | null {
  for (const part of header?.split(';') ?? []) {
    const separator = part.indexOf('=');

    if (separator !== -1 && part.slice(0, separator).trim() === COOKIE_NAME) {
      return decodeToken(part.slice(separator + 1).trim());
    }
  }

  return null;
}

export function tokenCookie(token: string, expiresAt: string | null, secure: boolean): string {
  const maxAge =
    expiresAt === null
      ? null
      : Math.max(0, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000));

  return serialize(encodeURIComponent(token), maxAge, secure);
}

export function expiredTokenCookie(secure: boolean): string {
  return serialize('', 0, secure);
}

function serialize(value: string, maxAge: number | null, secure: boolean): string {
  return [
    `${COOKIE_NAME}=${value}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/api',
    ...(secure ? ['Secure'] : []),
    ...(maxAge === null ? [] : [`Max-Age=${String(maxAge)}`]),
  ].join('; ');
}

/** Only printable ASCII may reach the Authorization header. */
function decodeToken(value: string): string | null {
  try {
    const token = decodeURIComponent(value);
    return /^[\x21-\x7e]+$/.test(token) ? token : null;
  } catch {
    return null;
  }
}
