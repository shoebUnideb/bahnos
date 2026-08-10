/* ──────────────────────────────────────────────
   TypeScript Domain Interfaces
   ────────────────────────────────────────────── */

export type Role = 'admin' | 'organisation' | 'user';
export type MessagePermission = 'open' | 'request_required';
export type MessagingStatus = 'open' | 'can_message' | 'request_pending' | 'request_received' | 'request_required' | 'blocked';

export interface User {
  id: number;
  username: string;
  email: string;
  role: Role;
  is_approved: boolean;
  is_active?: boolean;
  date_joined?: string;
  first_name?: string;
  last_name?: string;
  message_permission: MessagePermission;
  theme_color?: string;
  font_style?: string;
  profile_picture?: string | null;
  has_internal_access?: boolean;
  org?: { id: number; name: string; slug: string; logo: string | null; is_following: boolean } | null;
}

// ── Profiles ──────────────────────────────────

export interface UserProfile {
  id: number;
  user: User;
  // Personal
  bio: string;
  headline?: string;
  pronouns?: string;
  profile_picture?: string;
  // Contact & links
  phone: string;
  linkedin_url: string;
  github_url?: string;
  portfolio_url?: string;
  // Personal / location
  city?: string;
  date_of_birth?: string;
  // Academic / professional
  university?: string;
  field_of_study?: string;
  graduation_year?: string;
  career_stage?: string;
  skills?: string;
  // Interests & hobbies
  interests?: string;
  hobbies?: string;
  created_at: string;
  updated_at: string;
}

export interface OrganisationProfile {
  id: number;
  user: User;
  // Organisation identity
  org_name?: string;
  org_type?: string;
  founded_year?: string;
  mission?: string;
  team_size?: string;
  // Personal
  bio: string;
  headline?: string;
  city?: string;
  profile_picture?: string;
  // Contact & links
  phone: string;
  linkedin_url: string;
  github_url?: string;
  website_url?: string;
  // Professional
  current_role?: string;
  current_company?: string;
  years_experience?: string;
  education?: string;
  languages?: string;
  // Expertise
  expertise: string;
  countries_expertise?: string;
  timezone?: string;
  created_at: string;
  updated_at: string;
}

// ── Message ───────────────────────────────────

export interface MessageReaction {
  emoji: string;
  count: number;
  reacted: boolean;
}

export interface MessageReplyContext {
  id: number;
  sender_name: string;
  body: string;
}

export interface Message {
  id: number;
  sender: User;
  receiver: User;
  body: string;
  attachment?: string;
  timestamp: string;
  is_read: boolean;
  reply_to: MessageReplyContext | null;
  is_edited: boolean;
  edited_at: string | null;
  reactions: MessageReaction[];
  is_starred: boolean;
  is_deleted: boolean;
}

// ── Marketplace ───────────────────────────────

export interface MarketplaceUser {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  role: 'organisation' | 'user';
  date_joined: string;
  bio: string;
  headline: string;
  expertise: string;
  phone: string;
  linkedin_url: string;
  university: string;
  field_of_study: string;
  career_stage?: string;
  profile_picture?: string;
  tags: string[];
  skills: string[];
  profile_completeness: number;
  messaging_status: MessagingStatus;
  timezone?: string;
}

export interface Conversation {
  user: User;
  last_message: Message | null;
  unread: number;
}

// ── Contact Request ───────────────────────────

export type ContactRequestStatus = 'pending' | 'accepted' | 'declined';

export interface ContactRequestItem {
  id: number;
  user: User;
  status: ContactRequestStatus;
  created_at: string;
}

export interface ContactRequestList {
  incoming: ContactRequestItem[];
  outgoing: ContactRequestItem[];
}

// ── Block ─────────────────────────────────────

export interface BlockStatus {
  blocked_ids: number[];
  blocked_me_ids: number[];
}

// ── Feed ──────────────────────────────────────

export type PostType = 'general' | 'event' | 'opportunity';
export type ReactionEmoji = 'like' | 'love' | 'clap' | 'fire' | 'celebrate';

export interface OppField {
  id: number;
  label: string;
  field_type: 'text' | 'textarea' | 'url' | 'select';
  options: string[];
  required: boolean;
  order: number;
}

export type OppAppStatus = 'pending' | 'shortlisted' | 'accepted' | 'rejected';

export interface OppAnswer {
  field_id: number;
  value: string;
}

export interface OppApplication {
  id: number;
  applicant: User;
  status: OppAppStatus;
  created_at: string;
  answers: OppAnswer[];
}

export interface FeedPost {
  id: number;
  author: User;
  post_type: PostType;
  title: string;
  body: string;
  image?: string;
  link_url?: string;
  link_title?: string;
  event_date?: string;
  event_location?: string;
  opp_deadline?: string | null;
  opp_fields?: OppField[];
  opp_application_count?: number;
  my_opp_status?: OppAppStatus | null;
  tags: string;
  tags_list: string[];
  allow_comments: boolean;
  allow_reactions: boolean;
  is_pinned: boolean;
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
  my_reaction: ReactionEmoji | null;
  reaction_counts: Record<ReactionEmoji, number>;
  comment_count: number;
  is_bookmarked: boolean;
  is_flagged: boolean;
  flag_count: number;
  comments?: FeedComment[];
}

export interface FeedComment {
  id: number;
  author: User;
  body: string;
  created_at: string;
}

// ── Auth ──────────────────────────────────────

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}
