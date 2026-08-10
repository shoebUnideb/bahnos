import apiClient from './apiClient';
import type { NodeStatusDef } from '../types/canvas';

export const statusesApi = {
  list: (workspaceId: number, canvasId?: number): Promise<NodeStatusDef[]> => {
    const params = canvasId ? `?canvas_id=${canvasId}` : '';
    return apiClient.get(`/api/workspaces/${workspaceId}/statuses/${params}`);
  },
  create: (workspaceId: number, data: { name: string; color: string; category: string; canvas?: number }): Promise<NodeStatusDef> =>
    apiClient.post(`/api/workspaces/${workspaceId}/statuses/`, data),
  update: (workspaceId: number, statusId: number, data: Partial<Pick<NodeStatusDef, 'name' | 'color' | 'category' | 'order'>>): Promise<NodeStatusDef> =>
    apiClient.patch(`/api/workspaces/${workspaceId}/statuses/${statusId}/`, data),
  delete: (workspaceId: number, statusId: number): Promise<void> =>
    apiClient.delete(`/api/workspaces/${workspaceId}/statuses/${statusId}/`),
};
