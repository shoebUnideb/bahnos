import apiClient from './apiClient';

export interface AuditLogEntry {
  id: number;
  actor: number | null;
  actor_name: string;
  action: string;
  target_type: string;
  target_id: number | null;
  detail: Record<string, unknown>;
  created_at: string;
}

export interface PlatformSettings {
  require_mentor_approval: boolean;
  allow_student_registration: boolean;
  maintenance_mode: boolean;
  maintenance_message: string;
  updated_at: string;
}

export interface AdminConversation {
  user: {
    id: number;
    username: string;
    first_name: string;
    last_name: string;
    profile_picture: string | null;
    role: string;
  };
  last_message: { body: string; timestamp: string } | null;
  unread: number;
}

export const adminApi = {
  suspendUser:   (id: number) =>
    apiClient.post(`/api/auth/users/${id}/suspend/`, { action: 'suspend' }),
  unsuspendUser: (id: number) =>
    apiClient.post(`/api/auth/users/${id}/suspend/`, { action: 'unsuspend' }),
  deleteUser:    (id: number) =>
    apiClient.delete(`/api/auth/users/${id}/delete/`),
  resetPassword: (id: number, newPassword: string) =>
    apiClient.post(`/api/auth/users/${id}/reset-password/`, { new_password: newPassword }),
  auditLog:      () =>
    apiClient.get<AuditLogEntry[]>('/api/admin/audit-log/'),
  getProfile:    (id: number) =>
    apiClient.get(`/api/admin/profiles/${id}/`),
  editProfile:   (id: number, data: FormData | Record<string, unknown>) =>
    apiClient.patch(`/api/admin/profiles/${id}/`, data),
  getConversations: (id: number) =>
    apiClient.get<AdminConversation[]>(`/api/admin/conversations/${id}/`),
  getThread:     (user1Id: number, user2Id: number) =>
    apiClient.get(`/api/admin/messages/${user1Id}/${user2Id}/`),
  getPlatformSettings: () =>
    apiClient.get<PlatformSettings>('/api/admin/platform-settings/'),
  updatePlatformSettings: (data: Partial<PlatformSettings>) =>
    apiClient.patch<PlatformSettings>('/api/admin/platform-settings/', data),
};
