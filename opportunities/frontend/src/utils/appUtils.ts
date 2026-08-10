import type { UserProfile, OrganisationProfile } from '../types';

/** Calculate profile completeness for a user (0-100) */
export function userCompleteness(p: UserProfile): number {
  const fields = [
    p.bio, p.headline, p.profile_picture, p.phone,
    p.university, p.field_of_study, p.career_stage, p.interests,
  ];
  const filled = fields.filter(Boolean).length;
  return Math.round((filled / fields.length) * 100);
}

/** Calculate profile completeness for an organisation (0-100) */
export function orgCompleteness(p: OrganisationProfile): number {
  const fields = [p.bio, p.expertise, p.phone, p.linkedin_url, p.profile_picture];
  const filled = fields.filter(Boolean).length;
  return Math.round((filled / fields.length) * 100);
}
