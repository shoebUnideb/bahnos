import apiClient from './apiClient';
import type { Message, Conversation, ContactRequestList, BlockStatus } from '../types';

export interface InboxItem {
  mentor: import('../types').User;
  unread: number;
}

export const messagesApi = {
  getThread: (userId?: number, mentorId?: number) => {
    if (userId) return apiClient.get<Message[]>(`/api/messages/?user_id=${userId}`);
    if (mentorId) return apiClient.get<Message[]>(`/api/messages/?mentor_id=${mentorId}`);
    return apiClient.get<Message[]>('/api/messages/');
  },
  getConversations: () => apiClient.get<Conversation[]>('/api/messages/conversations/'),
  getInbox: () => apiClient.get<InboxItem[]>('/api/messages/inbox/'),
  clearThread: (userId: number) => apiClient.delete(`/api/messages/thread/${userId}/`),
  edit:            (msgId: number, body: string) => apiClient.patch<Message>(`/api/messages/${msgId}/`, { body }),
  unsend:          (msgId: number) => apiClient.delete(`/api/messages/${msgId}/`),
  react:           (msgId: number, emoji: string) => apiClient.post<{ reactions: Message['reactions'] }>(`/api/messages/${msgId}/react/`, { emoji }),
  updateTyping:    (receiverId: number) => apiClient.post('/api/messages/typing/', { receiver_id: receiverId }),
  getTypingStatus: (userId: number) => apiClient.get<{ is_typing: boolean }>(`/api/messages/typing/?with_user_id=${userId}`),
  send: (receiverId: number | null, body: string, attachment?: File, replyToId?: number, isForwarded?: boolean) => {
    if (attachment) {
      const fd = new FormData();
      if (receiverId) fd.append('receiver_id', String(receiverId));
      fd.append('body', body);
      fd.append('attachment', attachment);
      if (replyToId) fd.append('reply_to_id', String(replyToId));
      if (isForwarded) fd.append('is_forwarded', 'true');
      return apiClient.post<Message>('/api/messages/send/', fd);
    }
    return apiClient.post<Message>('/api/messages/send/', { receiver_id: receiverId, body, ...(replyToId ? { reply_to_id: replyToId } : {}), ...(isForwarded ? { is_forwarded: true } : {}) });
  },
};

export const contactRequestApi = {
  list: () => apiClient.get<ContactRequestList>('/api/contact-requests/'),
  send: (receiverId: number) =>
    apiClient.post<{ id: number; status: string }>('/api/contact-requests/', { receiver_id: receiverId }),
  respond: (id: number, action: 'accept' | 'decline') =>
    apiClient.post<{ id: number; status: string }>(`/api/contact-requests/${id}/`, { action }),
  cancel: (id: number) =>
    apiClient.delete(`/api/contact-requests/${id}/`),
};

export const blocksApi = {
  list:    () => apiClient.get<BlockStatus>('/api/blocks/'),
  block:   (userId: number) => apiClient.post<{ id: number; blocked_id: number }>('/api/blocks/', { blocked_id: userId }),
  unblock: (userId: number) => apiClient.delete(`/api/blocks/${userId}/`),
};
