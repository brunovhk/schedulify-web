import { createBff } from './bff.ts';
import { loadConfig } from './config.ts';

const config = loadConfig(process.env);

createBff(config).listen(config.port, config.host, () => {
  console.log(`BFF listening on http://${config.host}:${String(config.port)}`);
});
