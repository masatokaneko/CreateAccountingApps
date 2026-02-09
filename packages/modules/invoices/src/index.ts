import { defineModule } from '@accounting/sdk';
import type { CoreClient } from '@accounting/sdk';
import { setClient } from './db/connection.js';
import { invoiceRoutes } from './routes.js';
import { invoices, invoiceLines } from './db/schema.js';

export default defineModule({
  name: 'invoices',
  version: '1.0.0',
  dependencies: ['sales-orders'],
  routes: invoiceRoutes,
  schema: { invoices, invoiceLines },
  initialize(client: CoreClient) {
    setClient(client);
  },
});
