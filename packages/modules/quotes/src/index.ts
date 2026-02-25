import { defineModule } from '@accounting/sdk';
import type { CoreClient } from '@accounting/sdk';
import { setClient } from './db/connection.js';
import { quoteRoutes } from './routes.js';
import { quotes, quoteLines } from './db/schema.js';

export default defineModule({
  name: 'quotes',
  version: '1.0.0',
  routes: quoteRoutes,
  schema: { quotes, quoteLines },
  initialize(client: CoreClient) {
    setClient(client);
  },
});
