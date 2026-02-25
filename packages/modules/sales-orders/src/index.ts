import { defineModule } from '@accounting/sdk';
import type { CoreClient } from '@accounting/sdk';
import { setClient } from './db/connection.js';
import { salesOrderRoutes } from './routes.js';
import { salesOrders, salesOrderLines } from './db/schema.js';

export default defineModule({
  name: 'sales-orders',
  version: '1.0.0',
  dependencies: ['quotes'],
  routes: salesOrderRoutes,
  schema: { salesOrders, salesOrderLines },
  initialize(client: CoreClient) {
    setClient(client);
  },
});
