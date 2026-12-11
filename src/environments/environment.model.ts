export interface Environment {
  readonly production: boolean;
  /** Same-origin path served by the BFF, which proxies it to schedulify-api. */
  readonly apiBaseUrl: string;
}
