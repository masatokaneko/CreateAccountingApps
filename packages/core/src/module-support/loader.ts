import type { Hono } from 'hono';
import type { AccountingModule } from '@accounting/sdk';
import type { AppEnv } from '../api/types.js';
import { LocalCoreClient } from './local-client.js';

export async function loadModules(app: Hono<AppEnv>, moduleNames: string[]): Promise<AccountingModule[]> {
  const client = new LocalCoreClient();
  const loaded: AccountingModule[] = [];

  for (const name of moduleNames) {
    try {
      const mod = await import(`@accounting/module-${name}`);
      const plugin: AccountingModule = mod.default;

      // Verify dependencies are loaded — fail if required module is missing
      if (plugin.dependencies) {
        const missing = plugin.dependencies.filter(dep => !loaded.some(m => m.name === dep));
        if (missing.length > 0) {
          throw new Error(
            `Module "${name}" requires [${missing.join(', ')}] to be loaded first. ` +
            `Ensure dependent modules appear earlier in accounting.config.ts`
          );
        }
      }

      plugin.initialize(client);
      client.registerModule(plugin.name, plugin.routes);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      app.route('/', plugin.routes as any);

      loaded.push(plugin);
      console.log(`Module loaded: ${plugin.name}@${plugin.version}`);
    } catch (error) {
      console.error(`Failed to load module: ${name}`, error);
    }
  }

  return loaded;
}
