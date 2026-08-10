import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MessageSquare, FileText, Lightbulb,
  Users, Activity, Bell, X,
  BookOpen, CheckCircle, UserCircle, Globe, Target, Layers, Star,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import apiClient from '../../api/apiClient';
import { relativeTime } from '../../utils/time';
import Card from '../../components/ui/Card';
import ProfileCompletionBanner from '../../components/ui/ProfileCompletionBanner';
import CalendarCard from '../../components/ui/CalendarCard';
import type { UserProfile } from '../../types';

interface NotifItem {
  id: number; type: string; title: string; body: string;
  link: string; is_read: boolean; created_at: string;
}

type ResourceKey = 'guide' | 'profile' | 'community';

const RESOURCES: { key: ResourceKey; icon: React.ReactNode; label: string; desc: string }[] = [
  { key: 'guide',     icon: <FileText size={14} className="text-primary-500" />,  label: 'Guide',        desc: 'Step-by-step guide for your journey' },
  { key: 'profile',   icon: <Lightbulb size={14} className="text-violet-500" />,  label: 'Profile tips', desc: 'Improve your profile for better opportunities' },
  { key: 'community', icon: <Users size={14} className="text-emerald-500" />,      label: 'Community',    desc: 'Connect with other users and organisations' },
];

const RESOURCE_CONTENT: Record<ResourceKey, { title: string; color: string; sections: { icon: React.ReactNode; heading: string; body: string }[] }> = {
  guide: {
    title: 'Platform Guide',
    color: 'text-primary-600',
    sections: [
      {
        icon: <BookOpen size={16} className="text-primary-500 shrink-0 mt-0.5" />,
        heading: 'Getting started',
        body: 'Once your account is approved, you\'ll have access to opportunities posted by organisations. Head to your Dashboard to see your applications, latest opportunities, and recent activity at a glance.',
      },
      {
        icon: <Layers size={16} className="text-primary-500 shrink-0 mt-0.5" />,
        heading: 'Opportunities',
        body: 'Browse the Opportunities section to discover programmes, internships, and initiatives posted by organisations. Apply directly through the platform and track your application status.',
      },
      {
        icon: <MessageSquare size={16} className="text-primary-500 shrink-0 mt-0.5" />,
        heading: 'Messaging',
        body: 'Use the Messages section for direct, private conversations with organisations and other users. Keep important questions in messages so the other party can respond at their own pace.',
      },
      {
        icon: <CheckCircle size={16} className="text-primary-500 shrink-0 mt-0.5" />,
        heading: 'Tips for success',
        body: 'Complete your profile fully — organisations can see it. Apply to opportunities early, respond to messages promptly, and keep your skills and interests up to date. The more active you are, the more visibility you get.',
      },
    ],
  },
  profile: {
    title: 'Profile Tips',
    color: 'text-violet-600',
    sections: [
      {
        icon: <UserCircle size={16} className="text-violet-500 shrink-0 mt-0.5" />,
        heading: 'Profile picture & headline',
        body: 'Upload a clear photo and write a short headline that captures who you are and what you\'re working towards (e.g. "Computer Science student | Passionate about product design"). Profiles with photos get far more engagement.',
      },
      {
        icon: <Target size={16} className="text-violet-500 shrink-0 mt-0.5" />,
        heading: 'Interests',
        body: 'Be specific about what you want to achieve — whether that\'s building a skill, landing an internship, launching a project, or changing careers. Clear interests help organisations understand your fit.',
      },
      {
        icon: <Layers size={16} className="text-violet-500 shrink-0 mt-0.5" />,
        heading: 'Skills & experience',
        body: 'List your current skills and any relevant experience — academic, professional, or personal projects. This gives organisations a baseline and helps identify the most relevant opportunities for you.',
      },
      {
        icon: <FileText size={16} className="text-violet-500 shrink-0 mt-0.5" />,
        heading: 'Bio',
        body: 'Write a genuine bio: who you are, what drives you, and why you joined the platform. An honest, specific bio helps organisations connect with you as an individual.',
      },
      {
        icon: <Star size={16} className="text-violet-500 shrink-0 mt-0.5" />,
        heading: 'Links & portfolio',
        body: 'Add links to any work you\'d like to share — a portfolio site, GitHub, LinkedIn, or personal project. Sharing evidence of your work builds credibility.',
      },
      {
        icon: <CheckCircle size={16} className="text-violet-500 shrink-0 mt-0.5" />,
        heading: 'Keep it current',
        body: 'Update your profile as you grow — new skills learned, projects completed, milestones hit. An up-to-date profile reflects your progress and keeps your applications competitive.',
      },
    ],
  },
  community: {
    title: 'Community',
    color: 'text-emerald-600',
    sections: [
      {
        icon: <Users size={16} className="text-emerald-500 shrink-0 mt-0.5" />,
        heading: 'The Feed',
        body: 'The Feed is a shared space for everyone on the platform — organisations and users. Posts, announcements, tips, and updates appear here. Engage by reacting, commenting, and sharing your own reflections or wins.',
      },
      {
        icon: <Globe size={16} className="text-emerald-500 shrink-0 mt-0.5" />,
        heading: 'Opportunities',
        body: 'Organisations post opportunities directly on the platform. Browse the opportunities section to find programmes and initiatives that match your interests and apply with a single click.',
      },
      {
        icon: <MessageSquare size={16} className="text-emerald-500 shrink-0 mt-0.5" />,
        heading: 'Direct messages',
        body: 'Use direct messages for private, focused conversations with organisations or fellow users. DMs are ideal for follow-up questions, sharing a draft, or anything you\'d rather discuss one-on-one.',
      },
      {
        icon: <Target size={16} className="text-emerald-500 shrink-0 mt-0.5" />,
        heading: 'Directory',
        body: 'Browse the Directory to find other users and organisations on the platform. You can view public profiles and send contact requests — a great way to connect with people who share your interests.',
      },
      {
        icon: <Bell size={16} className="text-emerald-500 shrink-0 mt-0.5" />,
        heading: 'Notifications',
        body: 'Notifications keep you in the loop — application updates, new messages, and feed posts all appear in the bell menu. Stay on top of them to keep your momentum going.',
      },
      {
        icon: <CheckCircle size={16} className="text-emerald-500 shrink-0 mt-0.5" />,
        heading: 'Being a good community member',
        body: 'The more you put in, the more you get back. Share what you\'re learning, celebrate others\' progress, and ask questions openly. A supportive community makes the platform richer for everyone.',
      },
    ],
  },
};

function ResourceModal({ resourceKey, onClose }: { resourceKey: ResourceKey; onClose: () => void }) {
  const content = RESOURCE_CONTENT[resourceKey];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
          <h2 className={`text-[16px] font-bold ${content.color}`}>{content.title}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
            <X size={16} className="text-gray-500" />
          </button>
        </div>
        {/* Body */}
        <div className="overflow-y-auto px-6 py-5 space-y-5">
          {content.sections.map((s, i) => (
            <div key={i} className="flex gap-3">
              {s.icon}
              <div>
                <p className="text-[13px] font-semibold text-gray-900 mb-0.5">{s.heading}</p>
                <p className="text-[12.5px] text-gray-600 leading-relaxed">{s.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function stripHtml(html: string) {
  return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

function userCompleteness(p: UserProfile): number {
  const fields = [
    p.bio, p.headline, p.profile_picture, p.phone,
    p.university, p.field_of_study, p.career_stage,
    p.interests,
  ];
  const filled = fields.filter(Boolean).length;
  return Math.round((filled / fields.length) * 100);
}

export default function UserDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: myProfile, loading: loadingProfile } = useApi<UserProfile>(
    () => apiClient.get<UserProfile>('/api/user/profile/')
  );
  const { data: notifsData } = useApi<{ results: NotifItem[]; unread: number }>(
    () => apiClient.get('/api/notifications/')
  );

  const [resourceModal, setResourceModal] = useState<ResourceKey | null>(null);

  const completeness   = myProfile ? userCompleteness(myProfile) : 0;
  const recentActivity = notifsData?.results?.slice(0, 5) ?? [];
  const firstName      = user?.first_name ?? user?.username ?? 'there';

  if (loadingProfile) return (
    <div className="space-y-5 animate-pulse">
      <div className="h-28 bg-gray-200 rounded-xl" />
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => <div key={i} className="h-20 bg-gray-200 rounded-xl" />)}
      </div>
      <div className="h-48 bg-gray-200 rounded-xl" />
    </div>
  );

  return (
    <>
      {/* ── Header ──────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-[20px] sm:text-[22px] font-bold text-gray-900 tracking-tight">
            {getGreeting()}, {firstName}!
          </h1>
        </div>
        <Link
          to="/opportunities"
          className="shrink-0 flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-[13px] font-semibold rounded-lg transition-colors"
        >
          <Target size={14} />
          <span className="hidden sm:inline">Browse Opportunities</span>
          <span className="sm:hidden">Opportunities</span>
        </Link>
      </div>

      {/* ── Profile completion banner ────────────────────────────── */}
      {myProfile && <ProfileCompletionBanner completeness={completeness} profilePath="/user/profile" />}

      {/* ── Stats + Resources + Recent activity | Calendar ────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 mb-6">

        {/* Left: resources + recent activity */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          {/* Resources */}
          <Card padding="md">
            <p className="text-[12.5px] font-bold text-gray-900 mb-3">Resources</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {RESOURCES.map(r => (
                <button key={r.key} onClick={() => setResourceModal(r.key)} className="flex items-start gap-2.5 group text-left">
                  <span className="shrink-0 mt-0.5">{r.icon}</span>
                  <div>
                    <p className="text-[12px] font-semibold text-primary-600 group-hover:underline leading-snug">{r.label}</p>
                    <p className="text-[11px] text-gray-400 leading-snug">{r.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </Card>

          {/* Recent activity — vertical list */}
          <Card padding="none" className="overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity size={14} className="text-gray-500" />
                <p className="text-[13px] font-bold text-gray-900">Recent activity</p>
              </div>
            </div>
            {recentActivity.length === 0 ? (
              <div className="px-4 py-6 text-center">
                <Bell size={18} className="text-gray-200 mx-auto mb-2" />
                <p className="text-[12px] text-gray-400">No recent activity</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {recentActivity.map(item => {
                  const cleanBody = item.body ? stripHtml(item.body) : '';
                  return (
                    <button
                      key={item.id}
                      onClick={() => item.link && navigate(item.link)}
                      className="w-full text-left px-4 py-2.5 hover:bg-gray-50 transition-colors flex items-start gap-3"
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-primary-400 mt-1.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-[12.5px] font-semibold text-gray-800 leading-snug line-clamp-1">{item.title}</p>
                        {cleanBody && (
                          <p className="text-[11.5px] text-gray-500 line-clamp-1 mt-0.5">{cleanBody}</p>
                        )}
                        <p className="text-[11px] text-gray-400 mt-0.5">{relativeTime(item.created_at)}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Right: calendar */}
        <div className="lg:col-span-2">
          <CalendarCard />
        </div>
      </div>

      {/* ── Modals ───────────────────────────────────────────────── */}
      {resourceModal && (
        <ResourceModal resourceKey={resourceModal} onClose={() => setResourceModal(null)} />
      )}
    </>
  );
}
