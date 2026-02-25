import { defineModule } from '@accounting/sdk';
import type { CoreClient } from '@accounting/sdk';
import { setClient } from './db/connection.js';
import { pipelineRoutes } from './routes.js';
import {
  pipelineDeals,
  pipelineQuotes,
  pipelineOrders,
  pipelineLicenseKeys,
  pipelineAgreements,
  pipelineInvoices,
} from './db/schema.js';

export default defineModule({
  name: 'document-pipeline',
  version: '0.1.0',
  routes: pipelineRoutes,
  schema: {
    pipelineDeals,
    pipelineQuotes,
    pipelineOrders,
    pipelineLicenseKeys,
    pipelineAgreements,
    pipelineInvoices,
  },
  initialize(client: CoreClient) {
    setClient(client);
  },
});
