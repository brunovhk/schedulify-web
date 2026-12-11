export interface Environment {
  readonly production: boolean;
  /** Origin of schedulify-api, without the `/api` prefix (Sanctum routes live at the root). */
  readonly apiBaseUrl: string;
}
