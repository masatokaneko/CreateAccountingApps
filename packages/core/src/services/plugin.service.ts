import { ApiError } from '../api/errors.js';
import { pluginRepo } from '../repositories/plugin.repo.js';

export const pluginService = {
  async register(data: Parameters<typeof pluginRepo.create>[0]) {
    return pluginRepo.create(data);
  },

  async activate(id: string) {
    const updated = await pluginRepo.activate(id);
    if (!updated) throw new ApiError('NOT_FOUND', 'Plugin not found');
    return updated;
  },

  async deactivate(id: string) {
    const updated = await pluginRepo.deactivate(id);
    if (!updated) throw new ApiError('NOT_FOUND', 'Plugin not found');
    return updated;
  },

  async uninstall(id: string) {
    const existing = await pluginRepo.findById(id);
    if (!existing) throw new ApiError('NOT_FOUND', 'Plugin not found');
    await pluginRepo.remove(id);
    return { removed: true };
  },

  async list(filters: Parameters<typeof pluginRepo.findAll>[0]) {
    return pluginRepo.findAll(filters);
  },

  async get(id: string) {
    const plugin = await pluginRepo.findById(id);
    if (!plugin) throw new ApiError('NOT_FOUND', 'Plugin not found');
    return plugin;
  },
};
