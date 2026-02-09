import { defineModule } from '@accounting/sdk';
import type { CoreClient } from '@accounting/sdk';
import { setClient } from './db/connection.js';
import { dashboardRoutes } from './routes.js';

export default defineModule({
  name: 'dashboard',
  version: '1.0.0',
  routes: dashboardRoutes,
  initialize(client: CoreClient) { setClient(client); },
});
