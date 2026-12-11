import { environment } from '../../../environments/environment';

export function apiUrl(path: `/${string}`): string {
  return `${environment.apiBaseUrl}${path}`;
}

export function isApiRequest(url: string): boolean {
  return url.startsWith(`${environment.apiBaseUrl}/`);
}
