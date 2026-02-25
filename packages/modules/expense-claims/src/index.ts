import { defineModule } from '@accounting/sdk';
import type { CoreClient } from '@accounting/sdk';
import { setClient } from './db/connection.js';
import { expenseClaimRoutes } from './routes.js';
import { expenseClaims, expenseClaimLines } from './db/schema.js';

export default defineModule({
  name: 'expense-claims',
  version: '1.0.0',
  routes: expenseClaimRoutes,
  schema: { expenseClaims, expenseClaimLines },
  initialize(client: CoreClient) {
    setClient(client);
  },
});
