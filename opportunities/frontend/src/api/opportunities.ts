import apiClient from './apiClient';

// ── Types ─────────────────────────────────────

export interface OppCategory {
  id: number;
  name: string;
}

export interface OrgStats {
  total_orgs: number;
  new_this_month: number;
  pct_change: number;
  total_members: number;
  open_postings: number;
  countries: number;
  categories: { id: number; name: string; org_count: number }[];
}

export interface OppOrg {
  id: number;
  name: string;
  slug: string;
  description: string;
  website: string;
  country: string;
  city: string;
  lat: number | null;
  lng: number | null;
  logo: string | null;
  logo_url: string | null;
  cover_image: string | null;
  cover_image_url: string | null;
  is_featured: boolean;
  category: number | null;
  category_name: string | null;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  follower_count: number;
  is_following: boolean;
  posting_count: number;
}

export interface OppFieldConfig {
  id: number;
  label: string;
  field_type: 'text' | 'textarea' | 'number' | 'url' | 'boolean' | 'select' | 'multiselect';
  options: string[];
  placeholder: string;
  required: boolean;
  order: number;
}

export interface OppPosting {
  id: number;
  organization: OppOrg;
  category: OppCategory | null;
  title: string;
  summary: string;
  description: string;
  country: string;
  city: string;
  deadline: string | null;
  cover_image: string | null;
  cover_image_url: string | null;
  status: 'draft' | 'published' | 'closed';
  created_at: string;
  updated_at?: string;
  is_saved: boolean;
  application_count: number;
  fields_config?: OppFieldConfig[];
  has_applied?: boolean;
}

export interface OppFieldValue {
  field: number;
  value: unknown;
}

export interface OppApplication {
  id: number;
  posting: OppPosting;
  applicant: {
    id: number;
    username: string;
    email: string;
    first_name: string;
    last_name: string;
    profile_picture: string | null;
  };
  cover_letter: string;
  status: 'submitted' | 'reviewing' | 'accepted' | 'rejected' | 'withdrawn';
  created_at: string;
  updated_at: string;
  field_values: OppFieldValue[];
}

export interface OrgApplyField {
  id: number;
  label: string;
  field_type: 'text' | 'textarea' | 'url' | 'select';
  options: string[];
  placeholder: string;
  help_text: string;
  required: boolean;
  order: number;
}

export interface OrgApplyAnswer {
  field: number | null;
  field_label: string;
  value: unknown;
}

export interface OrgApplySubmission {
  id: number;
  applicant_name: string;
  applicant_email: string;
  status: 'pending' | 'reviewing' | 'approved' | 'rejected';
  submitted_at: string;
  reviewed_at: string | null;
  reviewed_by: { id: number; username: string; first_name: string; last_name: string } | null;
  review_note: string;
  answers: OrgApplyAnswer[];
  invite_token: string | null;
  invite_used: boolean;
}

// ── Public discovery ──────────────────────────

export const opportunitiesApi = {
  // Categories
  categories: () =>
    apiClient.get<OppCategory[]>('/api/opportunities/categories/'),

  // Postings
  postings: (params?: { q?: string; category?: number; country?: string; org?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q)        qs.set('q', params.q);
    if (params?.category) qs.set('category', String(params.category));
    if (params?.country)  qs.set('country', params.country);
    if (params?.org)      qs.set('org', params.org);
    const query = qs.toString();
    return apiClient.get<OppPosting[]>(`/api/opportunities/postings/${query ? `?${query}` : ''}`);
  },

  postingDetail: (id: number) =>
    apiClient.get<OppPosting>(`/api/opportunities/postings/${id}/`),

  applyToPosting: (id: number, data: { cover_letter?: string; field_values?: OppFieldValue[] }) =>
    apiClient.post<OppApplication>(`/api/opportunities/postings/${id}/apply/`, data),

  savePosting: (id: number) =>
    apiClient.post<{ saved: boolean }>(`/api/opportunities/postings/${id}/save/`),

  unsavePosting: (id: number) =>
    apiClient.delete(`/api/opportunities/postings/${id}/unsave/`),

  savedPostings: () =>
    apiClient.get<OppPosting[]>('/api/opportunities/saved/'),

  // Organisations
  orgStats: () =>
    apiClient.get<OrgStats>('/api/opportunities/org-stats/'),

  orgs: (params?: { q?: string; country?: string; category?: number; featured?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.q)        qs.set('q', params.q);
    if (params?.country)  qs.set('country', params.country);
    if (params?.category) qs.set('category', String(params.category));
    if (params?.featured) qs.set('featured', 'true');
    const query = qs.toString();
    return apiClient.get<OppOrg[]>(`/api/opportunities/orgs/${query ? `?${query}` : ''}`);
  },

  orgDetail: (slug: string) =>
    apiClient.get<OppOrg>(`/api/opportunities/orgs/${slug}/`),

  orgPostings: (slug: string) =>
    apiClient.get<OppPosting[]>(`/api/opportunities/orgs/${slug}/postings/`),

  followOrg: (slug: string) =>
    apiClient.post<{ following: boolean }>(`/api/opportunities/orgs/${slug}/follow/`),

  unfollowOrg: (slug: string) =>
    apiClient.delete(`/api/opportunities/orgs/${slug}/unfollow/`),

  // My activity
  myApplications: () =>
    apiClient.get<OppApplication[]>('/api/opportunities/my-applications/'),

  withdrawApplication: (id: number) =>
    apiClient.delete(`/api/opportunities/my-applications/${id}/withdraw/`),

  // NGO management
  myOrg: () =>
    apiClient.get<OppOrg | null>('/api/opportunities/ngo/org/'),

  createOrg: (fd: FormData) =>
    apiClient.postForm<OppOrg>('/api/opportunities/ngo/org/create/', fd),

  updateOrg: (fd: FormData) =>
    apiClient.patchForm<OppOrg>('/api/opportunities/ngo/org/update/', fd),

  ngoPostings: () =>
    apiClient.get<OppPosting[]>('/api/opportunities/ngo/postings/'),

  ngoCreatePosting: (fd: FormData) =>
    apiClient.postForm<OppPosting>('/api/opportunities/ngo/postings/create/', fd),

  ngoUpdatePosting: (id: number, fd: FormData) =>
    apiClient.patchForm<OppPosting>(`/api/opportunities/ngo/postings/${id}/`, fd),

  ngoDeletePosting: (id: number) =>
    apiClient.delete(`/api/opportunities/ngo/postings/${id}/`),

  ngoPostingFields: (id: number) =>
    apiClient.get<OppFieldConfig[]>(`/api/opportunities/ngo/postings/${id}/fields/`),

  ngoCreateField: (id: number, data: Omit<OppFieldConfig, 'id'>) =>
    apiClient.post<OppFieldConfig>(`/api/opportunities/ngo/postings/${id}/fields/`, data),

  ngoUpdateField: (postingId: number, fieldId: number, data: Partial<OppFieldConfig>) =>
    apiClient.patch<OppFieldConfig>(`/api/opportunities/ngo/postings/${postingId}/fields/${fieldId}/`, data),

  ngoDeleteField: (postingId: number, fieldId: number) =>
    apiClient.delete(`/api/opportunities/ngo/postings/${postingId}/fields/${fieldId}/`),

  ngoPostingApplications: (postingId: number) =>
    apiClient.get<OppApplication[]>(`/api/opportunities/ngo/postings/${postingId}/applications/`),

  ngoUpdateApplicationStatus: (appId: number, status: OppApplication['status']) =>
    apiClient.patch<OppApplication>(`/api/opportunities/ngo/applications/${appId}/status/`, { status }),

  // Org application — logged-in user
  orgApplyFields: () =>
    apiClient.get<OrgApplyField[]>('/api/opportunities/org-apply/fields/'),

  orgApplySubmit: (data: { answers: { field: number; value: unknown }[] }) =>
    apiClient.post<OrgApplySubmission>('/api/opportunities/org-apply/submit/', data),

  myOrgApplication: () =>
    apiClient.get<OrgApplySubmission | null>('/api/opportunities/org-apply/my/'),

  // Admin: org application form fields
  adminOrgApplyFields: () =>
    apiClient.get<OrgApplyField[]>('/api/opportunities/admin/org-apply/fields/'),

  adminCreateOrgApplyField: (data: Omit<OrgApplyField, 'id'>) =>
    apiClient.post<OrgApplyField>('/api/opportunities/admin/org-apply/fields/', data),

  adminUpdateOrgApplyField: (id: number, data: Partial<OrgApplyField>) =>
    apiClient.patch<OrgApplyField>(`/api/opportunities/admin/org-apply/fields/${id}/`, data),

  adminDeleteOrgApplyField: (id: number) =>
    apiClient.delete(`/api/opportunities/admin/org-apply/fields/${id}/`),

  // Admin: org applications
  adminOrgApplications: (status?: string) => {
    const qs = status ? `?status=${status}` : '';
    return apiClient.get<OrgApplySubmission[]>(`/api/opportunities/admin/org-apply/applications/${qs}`);
  },

  adminReviewOrgApplication: (id: number, data: { status: string; review_note?: string }) =>
    apiClient.patch<OrgApplySubmission>(`/api/opportunities/admin/org-apply/applications/${id}/`, data),

  // Org invite (account setup)
  getOrgInvite: (token: string) =>
    apiClient.get<{ applicant_name: string; applicant_email: string }>(`/api/opportunities/org-invite/${token}/`),

  completeOrgInvite: (token: string, userId: number) =>
    apiClient.post<{ ok: boolean }>(`/api/opportunities/org-invite/${token}/complete/`, { user_id: userId }),
};
