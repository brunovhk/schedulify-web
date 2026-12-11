export const DEFAULT_RETURN_URL = '/dashboard';

/** Accepts only in-app paths, so a crafted link cannot redirect elsewhere after sign-in. */
export function safeReturnUrl(url: string | null): string {
  const isInternal = url !== null && /^\/(?![/\\])/.test(url) && !/^\/login([/?#]|$)/.test(url);

  return isInternal ? url : DEFAULT_RETURN_URL;
}
