import { spawnSync } from 'node:child_process';
import { API_DIR, E2E_PREFIX } from './support/env';

/**
 * Appointments cannot be deleted through the API, so records created by the suite are removed
 * from inside the API container: appointments first, then clients and providers.
 */
const PHP = `
$like = '${E2E_PREFIX} %';
$clients = App\\Models\\Client::where('name', 'like', $like)->pluck('id');
$providers = App\\Models\\Provider::where('name', 'like', $like)->pluck('id');
$services = App\\Models\\Service::where('name', 'like', $like)->pluck('id');
App\\Models\\Appointment::whereIn('client_id', $clients)->orWhereIn('provider_id', $providers)->orWhereIn('service_id', $services)->delete();
App\\Models\\Client::whereIn('id', $clients)->delete();
App\\Models\\Provider::whereIn('id', $providers)->delete();
App\\Models\\Service::whereIn('id', $services)->delete();
echo 'cleaned';
`;

export default function globalTeardown(): void {
  const result = spawnSync(
    'docker',
    ['compose', 'exec', '-T', 'app', 'php', 'artisan', 'tinker', '--execute', PHP],
    { cwd: API_DIR, encoding: 'utf8' },
  );
  if (result.status !== 0) {
    console.warn(
      `E2E cleanup skipped (is Docker running in ${API_DIR}?). Remove records named "${E2E_PREFIX} …" by hand.`,
    );
  }
}
