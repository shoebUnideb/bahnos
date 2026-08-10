import apiClient from './apiClient';
import type { FeedPost, FeedComment, ReactionEmoji, OppApplication, OppAppStatus } from '../types';

export const feedApi = {
  list:          (tag?: string) =>
    apiClient.get<FeedPost[]>(`/api/feed/${tag ? `?tag=${encodeURIComponent(tag)}` : ''}`),
  listByOrg:     (slug: string) =>
    apiClient.get<FeedPost[]>(`/api/feed/?org=${encodeURIComponent(slug)}`),
  listFollowing: () =>
    apiClient.get<FeedPost[]>(`/api/feed/?followed=true`),
  detail:      (id: number) => apiClient.get<FeedPost>(`/api/feed/${id}/`),
  create:        (fd: FormData) => apiClient.post<FeedPost>('/api/feed/', fd),
  update:        (id: number, fd: FormData) => apiClient.patch<FeedPost>(`/api/feed/${id}/`, fd),
  delete:        (id: number) => apiClient.delete(`/api/feed/${id}/`),
  react:         (id: number, emoji: ReactionEmoji) =>
    apiClient.post(`/api/feed/${id}/react/`, { emoji }),
  unreact:       (id: number) => apiClient.delete(`/api/feed/${id}/react/`),
  getComments:   (id: number) => apiClient.get<FeedComment[]>(`/api/feed/${id}/comments/`),
  addComment:    (id: number, body: string) =>
    apiClient.post<FeedComment>(`/api/feed/${id}/comments/`, { body }),
  deleteComment: (id: number, cid: number) =>
    apiClient.delete(`/api/feed/${id}/comments/${cid}/`),
  pin:           (id: number) => apiClient.post<FeedPost>(`/api/feed/${id}/pin/`, {}),
  hide:          (id: number) => apiClient.post<FeedPost>(`/api/feed/${id}/hide/`, {}),
  bookmark:      (id: number) => apiClient.post(`/api/feed/${id}/bookmark/`, {}),
  unbookmark:    (id: number) => apiClient.delete(`/api/feed/${id}/bookmark/`),
  bookmarked:    () => apiClient.get<FeedPost[]>('/api/bookmarks/'),
  flag:          (id: number, reason: string) => apiClient.post(`/api/feed/${id}/flag/`, { reason }),
  unflag:        (id: number) => apiClient.delete(`/api/feed/${id}/flag/`),

  // Opportunity actions
  apply:            (id: number, answers: { field_id: number; value: string }[]) =>
    apiClient.post<OppApplication>(`/api/feed/${id}/apply/`, { answers }),
  getApplications:  (id: number) =>
    apiClient.get<OppApplication[]>(`/api/feed/${id}/applications/`),
  updateAppStatus:  (id: number, appId: number, appStatus: OppAppStatus) =>
    apiClient.patch<OppApplication>(`/api/feed/${id}/applications/${appId}/`, { status: appStatus }),
  getMyApplication: (id: number) =>
    apiClient.get<OppApplication | null>(`/api/feed/${id}/my-application/`),
};
