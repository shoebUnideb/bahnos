import apiClient from './apiClient';
import type { Project, CanvasFolder, Canvas, CanvasLabel, WorkspaceNode, CanvasVisibility } from '../types/canvas';

const ws = (workspaceId: number) => `/api/workspaces/${workspaceId}`;

export interface CanvasPermissionsPayload {
  visibility?: CanvasVisibility;
  write_access?: CanvasVisibility;
  visibility_members?: number[];
  write_members?: number[];
}

export const canvasApi = {
  listProjects: (workspaceId: number) =>
    apiClient.get<Project[]>(`${ws(workspaceId)}/projects/`),

  createProject: (workspaceId: number, data: { name: string; description?: string; color?: string }) =>
    apiClient.post<Project>(`${ws(workspaceId)}/projects/`, data),

  updateProject: (workspaceId: number, projectId: number, data: Partial<Project>) =>
    apiClient.patch<Project>(`${ws(workspaceId)}/projects/${projectId}/`, data),

  deleteProject: (workspaceId: number, projectId: number) =>
    apiClient.delete(`${ws(workspaceId)}/projects/${projectId}/`),

  setProjectPermissions: (workspaceId: number, projectId: number, data: CanvasPermissionsPayload) =>
    apiClient.patch<Project>(`${ws(workspaceId)}/projects/${projectId}/permissions/`, data),

  createFolder: (workspaceId: number, projectId: number, data: { name: string; parent?: number | null }) =>
    apiClient.post<CanvasFolder>(`${ws(workspaceId)}/projects/${projectId}/folders/`, data),

  updateFolder: (workspaceId: number, projectId: number, folderId: number, data: Partial<CanvasFolder>) =>
    apiClient.patch<CanvasFolder>(`${ws(workspaceId)}/projects/${projectId}/folders/${folderId}/`, data),

  deleteFolder: (workspaceId: number, projectId: number, folderId: number) =>
    apiClient.delete(`${ws(workspaceId)}/projects/${projectId}/folders/${folderId}/`),

  setFolderPermissions: (workspaceId: number, projectId: number, folderId: number, data: CanvasPermissionsPayload) =>
    apiClient.patch<CanvasFolder>(`${ws(workspaceId)}/projects/${projectId}/folders/${folderId}/permissions/`, data),

  createCanvas: (workspaceId: number, projectId: number, folderId: number, data: { name: string; description?: string }) =>
    apiClient.post<Canvas>(`${ws(workspaceId)}/projects/${projectId}/folders/${folderId}/canvases/`, data),

  getCanvas: (canvasId: number) =>
    apiClient.get<Canvas>(`/api/canvas/${canvasId}/`),

  updateCanvas: (canvasId: number, data: Partial<Canvas>) =>
    apiClient.patch<Canvas>(`/api/canvas/${canvasId}/`, data),

  deleteCanvas: (canvasId: number) =>
    apiClient.delete(`/api/canvas/${canvasId}/`),

  setCanvasPermissions: (canvasId: number, data: CanvasPermissionsPayload) =>
    apiClient.patch<Canvas>(`/api/canvas/${canvasId}/permissions/`, data),

  // Labels
  listLabels: (workspaceId: number) =>
    apiClient.get<CanvasLabel[]>(`${ws(workspaceId)}/labels/`),

  createLabel: (workspaceId: number, data: { name: string; color?: string }) =>
    apiClient.post<CanvasLabel>(`${ws(workspaceId)}/labels/`, data),

  updateLabel: (workspaceId: number, labelId: number, data: Partial<CanvasLabel>) =>
    apiClient.patch<CanvasLabel>(`${ws(workspaceId)}/labels/${labelId}/`, data),

  deleteLabel: (workspaceId: number, labelId: number) =>
    apiClient.delete(`${ws(workspaceId)}/labels/${labelId}/`),

  addNodeLabel: (canvasId: number, nodeId: number, labelId: number) =>
    apiClient.post<WorkspaceNode>(`/api/canvas/${canvasId}/nodes/${nodeId}/labels/${labelId}/`, {}),

  removeNodeLabel: (canvasId: number, nodeId: number, labelId: number) =>
    apiClient.delete<WorkspaceNode>(`/api/canvas/${canvasId}/nodes/${nodeId}/labels/${labelId}/`),
};
