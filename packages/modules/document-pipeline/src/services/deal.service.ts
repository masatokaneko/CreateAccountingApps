import { ApiError } from '@accounting/sdk';
import { dealRepo } from '../repositories/deal.repo.js';
import { quoteRepo } from '../repositories/quote.repo.js';
import { orderRepo } from '../repositories/order.repo.js';
import type { CreateDealInput, UpdateDealInput } from '../validators/deal.schema.js';

const EDITABLE_STATUSES = ['open', 'qualified', 'proposed'];
const TERMINAL_STATUSES = ['won', 'lost', 'cancelled'];

const VALID_TRANSITIONS: Record<string, string[]> = {
  open: ['qualified', 'cancelled'],
  qualified: ['proposed', 'cancelled'],
  proposed: ['won', 'lost', 'cancelled'],
};

export const dealService = {
  async list(
    filters: Parameters<typeof dealRepo.findAll>[0],
    pagination: Parameters<typeof dealRepo.findAll>[1],
  ) {
    return dealRepo.findAll(filters, pagination);
  },

  async get(id: string) {
    const deal = await dealRepo.findById(id);
    if (!deal) throw new ApiError('NOT_FOUND', 'Deal not found');
    return deal;
  },

  async create(input: CreateDealInput, createdBy?: string) {
    const dealNumber = await dealRepo.generateDealNumber();
    return dealRepo.create({
      dealNumber,
      title: input.title,
      customerName: input.customer_name,
      customerContact: input.customer_contact ?? null,
      customerEmail: input.customer_email ?? null,
      status: 'open',
      expectedAmount: input.expected_amount ?? null,
      expectedCloseDate: input.expected_close_date ?? null,
      assignedTo: input.assigned_to ?? null,
      notes: input.notes ?? null,
      metadata: input.metadata ?? {},
      createdBy: createdBy ?? null,
    });
  },

  async update(id: string, input: UpdateDealInput) {
    const existing = await dealRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Deal not found');
    if (!EDITABLE_STATUSES.includes(existing.status)) {
      throw new ApiError('CONFLICT', `Cannot update deal in '${existing.status}' status`);
    }

    const updated = await dealRepo.update(id, {
      ...(input.title !== undefined && { title: input.title }),
      ...(input.customer_name !== undefined && { customerName: input.customer_name }),
      ...(input.customer_contact !== undefined && { customerContact: input.customer_contact ?? null }),
      ...(input.customer_email !== undefined && { customerEmail: input.customer_email ?? null }),
      ...(input.expected_amount !== undefined && { expectedAmount: input.expected_amount ?? null }),
      ...(input.expected_close_date !== undefined && { expectedCloseDate: input.expected_close_date ?? null }),
      ...(input.assigned_to !== undefined && { assignedTo: input.assigned_to ?? null }),
      ...(input.notes !== undefined && { notes: input.notes ?? null }),
      ...(input.metadata !== undefined && { metadata: input.metadata }),
    });
    if (!updated) throw new ApiError('NOT_FOUND', 'Deal not found');
    return updated;
  },

  async transition(id: string, action: string) {
    const existing = await dealRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Deal not found');

    const allowed = VALID_TRANSITIONS[existing.status];
    const targetStatus = actionToStatus(action);

    if (!allowed || !allowed.includes(targetStatus)) {
      throw new ApiError('CONFLICT', `Cannot ${action} deal in '${existing.status}' status`);
    }

    // BRD-02: won requires accepted Quote with corresponding Order
    if (targetStatus === 'won') {
      const quotes = await quoteRepo.findByDealId(id);
      const acceptedQuote = quotes.find((q) => q.status === 'accepted');
      if (!acceptedQuote) {
        throw new ApiError('CONFLICT', 'Cannot mark deal as won: no accepted quote found');
      }
      const order = await orderRepo.findByQuoteId(acceptedQuote.quoteId);
      if (!order) {
        throw new ApiError('CONFLICT', 'Cannot mark deal as won: no order found for accepted quote');
      }
    }

    const updated = await dealRepo.updateStatus(id, targetStatus);
    if (!updated) throw new ApiError('NOT_FOUND', 'Deal not found');
    return updated;
  },

  async delete(id: string) {
    const existing = await dealRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Deal not found');

    // BRD-03: terminal statuses cannot be deleted
    if (TERMINAL_STATUSES.includes(existing.status)) {
      throw new ApiError('CONFLICT', `Cannot delete deal in '${existing.status}' status`);
    }
    // BRD-04: only open status allows deletion
    if (existing.status !== 'open') {
      throw new ApiError('CONFLICT', 'Only open deals can be deleted');
    }

    const deleted = await dealRepo.softDelete(id);
    if (!deleted) throw new ApiError('NOT_FOUND', 'Deal not found');
    return deleted;
  },
};

function actionToStatus(action: string): string {
  const map: Record<string, string> = {
    qualify: 'qualified',
    propose: 'proposed',
    win: 'won',
    lose: 'lost',
    cancel: 'cancelled',
  };
  const status = map[action];
  if (!status) throw new ApiError('VALIDATION_ERROR', `Unknown action: ${action}`);
  return status;
}
