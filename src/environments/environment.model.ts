export interface Environment {
  readonly production: boolean;
  /** Same-origin path served by the BFF, which proxies it to schedulify-api. */
  readonly apiBaseUrl: string;
  /** Lists the API's demo accounts on the sign-in page. Turn it off for a real deployment. */
  readonly demoAccess: boolean;
}
