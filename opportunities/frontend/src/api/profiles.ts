import apiClient from './apiClient';
import type { UserProfile, OrganisationProfile } from '../types';

export const profilesApi = {
  getUserProfile: () =>
    apiClient.get<UserProfile>('/api/user/profile/'),

  updateUserProfile: (data: FormData) =>
    apiClient.patch<UserProfile>('/api/user/profile/', data),

  getOrgProfile: () =>
    apiClient.get<OrganisationProfile>('/api/organisation/profile/'),

  updateOrgProfile: (data: FormData) =>
    apiClient.patch<OrganisationProfile>('/api/organisation/profile/', data),

  getPublicProfile: (userId: number) =>
    apiClient.get<UserProfile | OrganisationProfile>(`/api/profiles/${userId}/`),
};
