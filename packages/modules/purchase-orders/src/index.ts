import { defineModule } from '@accounting/sdk';
import type { CoreClient } from '@accounting/sdk';
import { setClient } from './db/connection.js';
import { purchaseOrderRoutes } from './routes.js';
import { purchaseOrders, purchaseOrderLines } from './db/schema.js';

export default defineModule({
  name: 'purchase-orders',
  version: '1.0.0',
  routes: purchaseOrderRoutes,
  schema: { purchaseOrders, purchaseOrderLines },
  initialize(client: CoreClient) {
    setClient(client);
  },
});
