import apiClient from './apiClient';
import type { WorkspaceNode, NodeActivity, NodeComment, NodeChecklistItem, NodeWatcher, NodeTimeLog, NodeAttachment, NodeLink, NodeLinks, NodeLinkRelation, NodeLinkedResource } from '../types/canvas';

const base = (canvasId: number) => `/api/canvas/${canvasId}/nodes/`;

export const nodesApi = {
  list: (canvasId: number) =>
    apiClient.get<WorkspaceNode[]>(base(canvasId)),

  create: (canvasId: number, data: Partial<WorkspaceNode>) =>
    apiClient.post<WorkspaceNode>(base(canvasId), data),

  update: (canvasId: number, nodeId: number, data: Partial<WorkspaceNode>) =>
    apiClient.patch<WorkspaceNode>(`${base(canvasId)}${nodeId}/`, data),

  delete: (canvasId: number, nodeId: number) =>
    apiClient.delete(`${base(canvasId)}${nodeId}/`),

  linkTask: (canvasId: number, nodeId: number, taskId: number) =>
    apiClient.post<WorkspaceNode>(`${base(canvasId)}${nodeId}/link-task/`, { task_id: taskId }),

  unlinkTask: (canvasId: number, nodeId: number) =>
    apiClient.delete<WorkspaceNode>(`${base(canvasId)}${nodeId}/link-task/`),

  getActivity: (canvasId: number, nodeId: number) =>
    apiClient.get<NodeActivity[]>(`${base(canvasId)}${nodeId}/activity/`),

  getComments: (canvasId: number, nodeId: number) =>
    apiClient.get<NodeComment[]>(`${base(canvasId)}${nodeId}/comments/`),

  createComment: (canvasId: number, nodeId: number, body: string, parentId?: number) =>
    apiClient.post<NodeComment>(`${base(canvasId)}${nodeId}/comments/`, { body, ...(parentId !== undefined ? { parent_id: parentId } : {}) }),

  updateComment: (canvasId: number, nodeId: number, commentId: number, body: string) =>
    apiClient.patch<NodeComment>(`${base(canvasId)}${nodeId}/comments/${commentId}/`, { body }),

  deleteComment: (canvasId: number, nodeId: number, commentId: number) =>
    apiClient.delete(`${base(canvasId)}${nodeId}/comments/${commentId}/`),

  toggleReaction: (canvasId: number, nodeId: number, commentId: number, emoji: string) =>
    apiClient.post<NodeComment>(`${base(canvasId)}${nodeId}/comments/${commentId}/reactions/`, { emoji }),

  getChecklist: (canvasId: number, nodeId: number) =>
    apiClient.get<NodeChecklistItem[]>(`${base(canvasId)}${nodeId}/checklist/`),

  createChecklistItem: (canvasId: number, nodeId: number, text: string) =>
    apiClient.post<NodeChecklistItem>(`${base(canvasId)}${nodeId}/checklist/`, { text }),

  updateChecklistItem: (canvasId: number, nodeId: number, itemId: number, data: Partial<NodeChecklistItem>) =>
    apiClient.patch<NodeChecklistItem>(`${base(canvasId)}${nodeId}/checklist/${itemId}/`, data),

  deleteChecklistItem: (canvasId: number, nodeId: number, itemId: number) =>
    apiClient.delete(`${base(canvasId)}${nodeId}/checklist/${itemId}/`),

  getWatchers: (canvasId: number, nodeId: number) =>
    apiClient.get<NodeWatcher[]>(`${base(canvasId)}${nodeId}/watchers/`),

  watchNode: (canvasId: number, nodeId: number) =>
    apiClient.post<NodeWatcher>(`${base(canvasId)}${nodeId}/watchers/`, {}),

  unwatchNode: (canvasId: number, nodeId: number) =>
    apiClient.delete(`${base(canvasId)}${nodeId}/watchers/`),

  getTimeLogs: (canvasId: number, nodeId: number) =>
    apiClient.get<NodeTimeLog[]>(`${base(canvasId)}${nodeId}/time-logs/`),

  logTime: (canvasId: number, nodeId: number, hours: number, note?: string) =>
    apiClient.post<NodeTimeLog>(`${base(canvasId)}${nodeId}/time-logs/`, { hours, note }),

  deleteTimeLog: (canvasId: number, nodeId: number, logId: number) =>
    apiClient.delete(`${base(canvasId)}${nodeId}/time-logs/${logId}/`),

  getAttachments: (canvasId: number, nodeId: number) =>
    apiClient.get<NodeAttachment[]>(`${base(canvasId)}${nodeId}/attachments/`),

  uploadAttachment: (canvasId: number, nodeId: number, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiClient.postForm<NodeAttachment>(`${base(canvasId)}${nodeId}/attachments/`, form);
  },

  deleteAttachment: (canvasId: number, nodeId: number, attachmentId: number) =>
    apiClient.delete(`${base(canvasId)}${nodeId}/attachments/${attachmentId}/`),

  getLinks: (canvasId: number, nodeId: number) =>
    apiClient.get<NodeLinks>(`${base(canvasId)}${nodeId}/links/`),

  createLink: (canvasId: number, nodeId: number, targetId: number, relation: NodeLinkRelation) =>
    apiClient.post<NodeLink>(`${base(canvasId)}${nodeId}/links/`, { target_id: targetId, relation }),

  deleteLink: (canvasId: number, nodeId: number, linkId: number) =>
    apiClient.delete(`${base(canvasId)}${nodeId}/links/${linkId}/`),

  listByTask: (workspaceId: number, taskId: number) =>
    apiClient.get<WorkspaceNode[]>(`/api/workspaces/${workspaceId}/nodes/?linked_task=${taskId}`),

  getLinkedResources: (canvasId: number, nodeId: number) =>
    apiClient.get<NodeLinkedResource[]>(`/api/canvas/${canvasId}/nodes/${nodeId}/resources/`),

  linkResource: (canvasId: number, nodeId: number, resourceId: number) =>
    apiClient.post<NodeLinkedResource>(`/api/canvas/${canvasId}/nodes/${nodeId}/resources/`, { resource_id: resourceId }),

  unlinkResource: (canvasId: number, nodeId: number, resourceId: number) =>
    apiClient.delete(`/api/canvas/${canvasId}/nodes/${nodeId}/resources/${resourceId}/`),
};
