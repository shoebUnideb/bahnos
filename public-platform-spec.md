# GILE Public Platform — Full Replication Spec

This document contains everything needed to replicate the public platform from scratch: architecture, data models, API, frontend, and configuration.

---

## 1. What This Platform Is

A **SaaS mentoring and learning management system** with role-based access (student, mentor, admin). The core concept is **Workspaces** — mentor-created groups where students collaborate, complete tasks, and track projects.

**User roles:**
- `student` — completes tasks, books sessions, joins workspaces
- `mentor` — creates workspaces, assigns tasks, reviews submissions, books sessions
- `superadmin` — manages users, approvals, assignments

---

## 2. Technology Stack

| Layer | Technology |
|-------|-----------|
| Backend framework | Django 4.x + Django REST Framework |
| Real-time | Django Channels + Daphne (ASGI) |
| Database | PostgreSQL (two separate DBs) |
| Cache / Channels | Redis |
| Auth | JWT RS256 (issued by separate auth-service) |
| Frontend framework | React 18.3.1 + TypeScript 5.7.2 |
| Build tool | Vite 6.0.7 |
| Styling | Tailwind CSS 3.4.17 |
| Routing | React Router 6.28.0 |
| Rich text | Tiptap 3.26.1 |
| Drag & drop | dnd-kit 6.3.1 |
| Charts | Recharts 3.8.1 |
| Icons | Lucide React 0.469.0 |

---

## 3. Repository Layout

```
public/
├── backend/
│   ├── core/
│   │   ├── models.py              # 56 models, 1605 lines
│   │   ├── api_views.py           # All endpoint handlers
│   │   ├── api_urls.py            # 220 routes
│   │   ├── serializers.py         # DRF serializers
│   │   ├── consumers.py           # WebSocket consumers
│   │   ├── routing.py             # WebSocket URL routing
│   │   ├── signals.py             # Django signals
│   │   └── migrations/            # 84 migration files
│   └── public_platform/
│       ├── settings.py
│       ├── urls.py
│       ├── asgi.py
│       ├── authentication.py      # JWT revocation middleware
│       ├── jwt_middleware.py
│       └── routers.py             # Multi-DB router
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   ├── router/
│   │   │   ├── AppRouter.tsx
│   │   │   └── ProtectedRoute.tsx
│   │   ├── context/
│   │   │   ├── AuthContext.tsx
│   │   │   ├── WorkspaceContext.tsx
│   │   │   ├── ThemeContext.tsx
│   │   │   ├── ToastContext.tsx
│   │   │   └── NavHistoryContext.tsx
│   │   ├── api/
│   │   │   ├── apiClient.ts       # Core HTTP client
│   │   │   ├── auth.ts
│   │   │   ├── profiles.ts
│   │   │   ├── workspaces.ts
│   │   │   ├── canvas.ts
│   │   │   ├── nodes.ts
│   │   │   ├── messages.ts
│   │   │   ├── feed.ts
│   │   │   ├── sessions.ts
│   │   │   ├── statuses.ts
│   │   │   ├── marketplace.ts
│   │   │   ├── personalTasks.ts
│   │   │   ├── ratings.ts
│   │   │   ├── search.ts
│   │   │   ├── admin.ts
│   │   │   └── onboarding.ts
│   │   ├── hooks/
│   │   │   ├── useApi.ts
│   │   │   ├── useCanvasSocket.ts
│   │   │   ├── useCanvasShortcuts.ts
│   │   │   ├── useOnline.ts
│   │   │   └── useLongPress.ts
│   │   ├── pages/
│   │   │   ├── auth/              # Login, Signup, AuthCallback
│   │   │   ├── student/           # Dashboard, Profile
│   │   │   ├── mentor/            # Dashboard, Students, Profile
│   │   │   ├── admin/             # Dashboard, UserMgmt, AuditLog
│   │   │   ├── shared/            # Feed, Messages, Marketplace, Notifications, Workspaces
│   │   │   └── workspace/         # Full workspace mini-app
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   ├── layout/
│   │   │   ├── workspace/
│   │   │   └── sessions/
│   │   ├── types/
│   │   │   ├── index.ts
│   │   │   └── canvas.ts
│   │   └── utils/
│   │       ├── appUtils.ts
│   │       ├── workspaceColors.ts
│   │       ├── time.ts
│   │       └── sanitize.ts
│   ├── package.json
│   ├── vite.config.ts
│   └── tsconfig.json
└── media/
    ├── profile_pics/
    ├── workspace_logos/
    ├── workspace_covers/
    ├── task_documents/
    ├── messages_attachments/
    ├── node_attachments/
    └── feed/
```

---

## 4. Database Schema (56 Models)

Two PostgreSQL databases:
- `gile_auth` — user accounts + JWT token blacklist (shared with auth-service)
- `gile_public` — all platform data below

A Django `AuthRouter` in `routers.py` routes `accounts.*` models to `gile_auth` and everything else to `gile_public`.

### Users & Profiles

**`StudentProfile`** — 1:1 with auth user
- `user` (FK User), `bio`, `headline`, `contact_email`, `phone`, `linkedin_url`, `github_url`, `website_url`
- `academic_background`, `current_institution`, `field_of_study`, `graduation_year`
- `mentorship_goals`, `interests` (text), `skills` (text)
- `availability` (choice: full_time, part_time, weekends, evenings)
- `profile_picture` (ImageField)
- `is_profile_complete` (bool), `profile_completion_percentage` (int)
- `timezone`, `languages`
- `created_at`, `updated_at`

**`MentorProfile`** — 1:1 with auth user
- `user` (FK), `bio`, `headline`, `profile_picture`
- `expertise_areas` (text), `professional_background`, `mentoring_style`
- `years_of_experience` (int), `industries` (text)
- `timezone`, `languages`, `max_students` (int)
- `is_accepting_students` (bool)
- `contact_email`, `linkedin_url`, `github_url`, `website_url`
- `created_at`, `updated_at`

**`Assignment`** — Links student ↔ mentor (created by superadmin)
- `student` (FK User), `mentor` (FK User)
- `assigned_by` (FK User), `created_at`
- Unique together: (student, mentor)

### Messaging & Connections

**`Message`** — 1:1 DMs
- `sender` (FK User), `recipient` (FK User)
- `content` (text), `is_read` (bool)
- `attachment` (FileField, optional)
- `created_at`

**`ContactRequest`**
- `sender` (FK User), `recipient` (FK User)
- `status` (choice: pending / accepted / declined)
- `created_at`, `updated_at`

**`Block`**
- `blocker` (FK User), `blocked` (FK User), `created_at`

### Sessions & Availability

**`MentorAvailabilitySlot`** — Weekly recurring availability
- `mentor` (FK User)
- `day_of_week` (0–6, Monday=0)
- `start_time`, `end_time` (TimeField)
- `is_active` (bool)

**`Session`** — Booked mentor-student meetings
- `mentor` (FK User), `student` (FK User)
- `scheduled_date` (DateField), `start_time`, `end_time`
- `status` (choice: pending / confirmed / cancelled / completed)
- `meeting_link` (URL), `notes` (text)
- `created_at`, `updated_at`

**`MentorRating`**
- `mentor` (FK User), `student` (FK User)
- `rating` (int 1–5), `review` (text)
- `created_at`
- Unique together: (mentor, student)

### Workspaces

**`Workspace`**
- `name` (str 100), `slug` (unique, auto-generated)
- `description` (text), `short_description` (str 200)
- `category` (choice: education / technology / business / health / arts / science / social / sports / other)
- `privacy` (choice: public / private / secret)
- `owner` (FK User)
- `logo` (ImageField), `cover_image` (ImageField), `color` (str 7 hex)
- `event_name` (str), `event_start_date`, `event_end_date` (DateField)
- `event_location` (str), `event_link` (URL)
- `max_members` (int, nullable)
- Feature toggles: `enable_chat`, `enable_resources`, `enable_tasks`, `enable_progress` (all bool, default True)
- `welcome_message` (text)
- `tags` (text comma-separated)
- `created_at`, `updated_at`

**`WorkspaceMembership`** — Student ↔ workspace
- `workspace` (FK), `user` (FK User)
- `status` (choice: pending / invited / approved / rejected / left)
- `role` (choice: member / moderator)
- `joined_at` (nullable), `created_at`
- Unique together: (workspace, user)

**`WorkspaceMentor`** — Additional mentor in workspace
- `workspace` (FK), `mentor` (FK User)
- `invited_by` (FK User), `status` (choice: invited / active / removed)
- `created_at`

**`WorkspaceOnboardingQuestion`**
- `workspace` (FK), `question` (str 500), `order` (int)
- `is_required` (bool), `created_at`

**`WorkspaceOnboardingAnswer`**
- `question` (FK), `user` (FK User), `answer` (text)
- `created_at`
- Unique together: (question, user)

**`WorkspaceResource`**
- `workspace` (FK), `uploaded_by` (FK User)
- `title` (str 200), `description` (text)
- `resource_type` (choice: file / link / note)
- `file` (FileField, nullable), `link` (URL, nullable), `note_content` (text, nullable)
- `created_at`

**`WorkspaceEvent`**
- `workspace` (FK), `created_by` (FK User)
- `title` (str 200), `description` (text)
- `event_date` (DateTimeField), `location` (str), `link` (URL)
- `created_at`

**`WorkspaceChatChannel`**
- `workspace` (FK), `name` (str 100)
- `channel_type` (choice: general / announcements / random / custom)
- `description` (str 300)
- `created_by` (FK User), `created_at`

**`WorkspaceChatMessage`**
- `channel` (FK), `sender` (FK User)
- `content` (text), `message_type` (choice: text / file / poll / system)
- `attachment` (FileField, nullable)
- `reply_to` (FK self, nullable)
- `is_pinned` (bool), `is_edited` (bool)
- `created_at`, `updated_at`
- Reactions via `WorkspaceChatReaction` (message FK, user FK, emoji str)

**`WorkspaceDMMessage`**
- `workspace` (FK), `sender` (FK User), `recipient` (FK User)
- `content` (text), `attachment` (FileField, nullable)
- `is_read` (bool), `created_at`

**`WorkspacePoll`** / **`WorkspacePollOption`**
- Poll: `message` (FK), `question` (str), `closes_at` (nullable DateTimeField)
- Option: `poll` (FK), `text` (str), `votes` M2M through `WorkspacePollVote`

### Tasks (LMS)

**`WorkspaceTaskSection`**
- `workspace` (FK), `title` (str), `order` (int), `created_by` (FK User)

**`WorkspaceTask`**
- `workspace` (FK), `section` (FK nullable), `created_by` (FK User)
- `title` (str 300), `description` (rich text)
- `task_type` (choice: assignment / project / resource / quiz)
- `status` (choice: draft / published / archived)
- `due_date` (DateTimeField, nullable)
- `peer_visible` (bool) — students can see each other's submissions
- `late_policy` (choice: accept / reject / penalty)
- `grace_period_hours` (int, default 0)
- `assigned_to_all` (bool, default True)
- Specific students: M2M `assigned_students` through `WorkspaceTaskAssignment`
- `created_at`, `updated_at`

**`WorkspaceTaskDeliverable`** — Checklist items in task definition
- `task` (FK), `title` (str), `description` (text), `order` (int)
- `is_required` (bool)

**`WorkspaceTaskPrerequisite`** — Task unlock dependencies
- `task` (FK), `prerequisite` (FK WorkspaceTask)

**`WorkspaceTaskSubmission`** — Student submission
- `task` (FK), `student` (FK User)
- `status` (choice: not_started / in_progress / submitted / needs_revision / resubmitted / completed)
- `content` (rich text), `submitted_at` (nullable DateTimeField)
- `mentor_feedback` (text), `grade` (DecimalField 5,2 nullable)
- `is_late` (bool)
- `created_at`, `updated_at`
- Unique together: (task, student)

**`WorkspaceTaskDocument`**
- `submission` (FK), `uploaded_by` (FK User)
- `file` (FileField), `name` (str), `created_at`

**`WorkspaceTaskComment`**
- `submission` (FK), `author` (FK User)
- `content` (text), `is_mentor_only` (bool)
- `created_at`, `updated_at`

**`WorkspaceTaskMentorNote`** — Private mentor notes
- `submission` (FK), `mentor` (FK User), `note` (text), `created_at`

**`WorkspaceTaskStatusEvent`** — Audit trail
- `submission` (FK), `changed_by` (FK User)
- `old_status`, `new_status` (str), `note` (text), `created_at`

**`WorkspaceTaskDeliverableCheck`** — Student checks off deliverables
- `submission` (FK), `deliverable` (FK), `is_checked` (bool)
- Unique together: (submission, deliverable)

**`WorkspaceTaskRubricCriteria`**
- `task` (FK), `title` (str), `description` (text)
- `max_points` (int), `order` (int)

**`WorkspaceTaskRubricScore`**
- `submission` (FK), `criteria` (FK), `scored_by` (FK User)
- `points` (int), `feedback` (text), `created_at`
- Unique together: (submission, criteria, scored_by)

**`WorkspaceTaskPeerReview`** — Peer review assignment
- `task` (FK), `reviewer` (FK User), `reviewee` (FK User)
- `is_completed` (bool), `assigned_at`, `completed_at`

**`WorkspaceTaskPeerReviewScore`**
- `peer_review` (FK), `criteria` (FK WorkspaceTaskRubricCriteria)
- `points` (int), `feedback` (text)

**`WorkspaceTaskSelfAssessQuestion`**
- `task` (FK), `question` (str), `order` (int)

**`WorkspaceTaskSelfAssessResponse`**
- `question` (FK), `submission` (FK), `response` (str), `created_at`

**`DocumentInlineComment`** — Comments pinned to document coordinates
- `document` (FK WorkspaceTaskDocument), `author` (FK User)
- `content` (text)
- `page` (int), `x_percent` (float), `y_percent` (float)
- `created_at`

### Canvas (Project Planning)

**`Project`**
- `workspace` (FK), `name` (str), `description` (text)
- `created_by` (FK User), `created_at`, `updated_at`

**`CanvasFolder`**
- `project` (FK), `parent` (FK self nullable) — supports nesting
- `name` (str), `created_by` (FK User), `created_at`

**`Canvas`**
- `folder` (FK), `name` (str), `description` (text)
- `permission_mode` (choice: open / restricted)
- `created_by` (FK User), `created_at`, `updated_at`

**`WorkspaceNode`** — Canvas items
- `canvas` (FK), `created_by` (FK User), `assigned_to` (FK User, nullable)
- `title` (str 300), `description` (rich text)
- `node_type` (choice: experiment / milestone / deliverable / meeting / note / task)
- `status` (FK NodeStatus, nullable)
- `priority` (choice: low / medium / high / critical)
- `due_date` (DateField, nullable), `effort_points` (int nullable)
- `position_x`, `position_y` (float) — canvas coordinates
- `linked_task` (FK WorkspaceTask, nullable)
- `labels` M2M `CanvasLabel`
- `watchers` M2M through `NodeWatcher`
- `created_at`, `updated_at`

**`WorkspaceNodeActivity`**
- `node` (FK), `actor` (FK User)
- `activity_type` (choice: created / status_changed / assignee_changed / title_changed / task_linked / comment_added / checklist_added / attachment_added / time_logged / label_changed / priority_changed / due_date_changed)
- `old_value`, `new_value` (str nullable), `created_at`

**`WorkspaceNodeComment`**
- `node` (FK), `author` (FK User)
- `content` (text), `parent` (FK self nullable)
- `created_at`, `updated_at`
- Reactions via `WorkspaceNodeCommentReaction` (comment FK, user FK, emoji str)

**`NodeChecklistItem`**
- `node` (FK), `title` (str), `is_checked` (bool), `order` (int)
- `checked_by` (FK User nullable), `checked_at` (nullable)

**`CanvasLabel`**
- `workspace` (FK), `name` (str), `color` (str hex)

**`NodeWatcher`**
- `node` (FK), `user` (FK), `created_at`

**`NodeTimeLog`**
- `node` (FK), `logged_by` (FK User)
- `minutes` (int), `description` (text), `logged_at` (DateField)

**`NodeAttachment`**
- `node` (FK), `uploaded_by` (FK User)
- `file` (FileField), `name` (str), `created_at`

**`NodeLink`** — Node relationships
- `source_node` (FK), `target_node` (FK)
- `link_type` (choice: blocks / blocked_by / relates_to / duplicates)
- `created_by` (FK User), `created_at`

**`WorkspaceNodeResource`**
- `node` (FK), `resource` (FK WorkspaceResource), `added_by` (FK User)

**`NodeStatus`** — Custom status definitions
- `workspace` (FK), `canvas` (FK Canvas nullable) — workspace-wide or canvas-scoped
- `name` (str), `color` (str hex)
- `category` (choice: todo / in_progress / done)
- `order` (int)

### Social & Engagement

**`Post`** — Feed posts
- `author` (FK User)
- `post_type` (choice: general / event)
- `title` (str, nullable), `body` (text)
- `image` (ImageField, nullable), `link` (URL, nullable)
- `workspace` (FK nullable) — optional workspace attribution
- `created_at`, `updated_at`

**`PostReaction`**
- `post` (FK), `user` (FK), `emoji` (str), `created_at`
- Unique together: (post, user, emoji)

**`PostComment`**
- `post` (FK), `author` (FK User), `content` (text), `created_at`

**`PostBookmark`**
- `post` (FK), `user` (FK), `created_at`
- Unique together: (post, user)

**`ProfileView`**
- `viewer` (FK User), `viewed_user` (FK User), `viewed_at` (DateTimeField)

### Notifications

**`Notification`**
- `recipient` (FK User), `sender` (FK User nullable)
- `notification_type` (choice: step_submitted / step_reviewed / app_status / ws_request / ws_approved / ws_rejected / ws_invite / mentor_invite / new_message / feed_post / session / deadline / task_reminder / mention / peer_review_assigned + 2 more)
- `title` (str), `message` (text)
- `related_object_type` (str nullable), `related_object_id` (int nullable)
- `is_read` (bool), `created_at`

### Personal Tasks

**`PersonalTask`**
- `user` (FK User)
- `title` (str 300), `description` (text)
- `status` (choice: todo / in_progress / done)
- `due_date` (DateTimeField, nullable)
- `reminder_offset` (choice: 0 / 15 / 30 / 60 / 120 / 1440 minutes before)
- `created_at`, `updated_at`

---

## 5. API Endpoints (220 Total)

All endpoints are under `/api/` prefix. JWT Bearer token required for all except auth endpoints.

### Authentication (auth-service on port 8001)
```
POST   /api/auth/register/           Create account (email, password, role)
POST   /api/auth/login/              Login → {access, refresh, user}
POST   /api/auth/logout/             Blacklist token
POST   /api/auth/token/refresh/      Refresh access token
GET    /api/auth/me/                 Current user info
PATCH  /api/auth/settings/           Update user settings
POST   /api/auth/change-password/    Change password
```

### Profiles
```
GET/PATCH  /api/student/profile/           Student profile
GET        /api/student/mentor/            Assigned mentor
GET/PATCH  /api/mentor/profile/            Mentor profile
GET        /api/mentor/pending/            Pending workspace join requests
GET        /api/mentor/students/           Assigned students list
GET        /api/mentor/students/<id>/      Specific student detail
GET        /api/mentor/analytics/          Mentor analytics data
GET        /api/mentor/review-queue/       Submissions pending review
GET        /api/mentor/upcoming-deadlines/ Deadline reminders
GET        /api/profiles/<user_id>/        Public profile view
```

### Marketplace & Social
```
GET        /api/marketplace/               Approved users for discovery
GET/POST   /api/contact-requests/          Contact request CRUD
GET/POST   /api/blocks/                    Block/unblock users
GET        /api/profile-views/me/          Profile views received
GET        /api/ratings/<mentor_id>/       Mentor ratings list
POST       /api/ratings/<mentor_id>/rate/  Submit rating
GET        /api/search/                    Global search (users, workspaces, posts)
```

### Assignments (superadmin only)
```
GET/POST       /api/assignments/      List/create student-mentor assignments
PATCH/DELETE   /api/assignments/<id>/ Edit/delete assignment
```

### Workspaces
```
GET/POST       /api/workspaces/                              List / create workspace
GET/PATCH/DEL  /api/workspaces/<id>/                         Get / update / delete workspace
GET            /api/workspaces/by-slug/<slug>/               Get by slug
GET            /api/workspaces/<id>/members/                 List members
POST           /api/workspaces/<id>/members/                 Bulk invite members
PATCH/DEL      /api/workspaces/<id>/members/<mid>/           Update / remove member
POST           /api/workspaces/<id>/join/                    Send join request
POST           /api/workspaces/<id>/leave/                   Leave workspace
POST           /api/workspaces/<id>/accept-invite/           Accept invitation
GET            /api/workspaces/<id>/search-users/            Search users to invite
GET            /api/workspaces/<id>/search-mentors/          Search mentors to invite
GET/POST       /api/workspaces/<id>/mentors/                 List / invite co-mentors
GET/POST       /api/workspaces/<id>/resources/               List / upload resources
GET/POST       /api/workspaces/<id>/events/                  List / create events
GET/POST       /api/workspaces/<id>/onboarding-questions/    Onboarding survey config
POST           /api/workspaces/<id>/onboarding-answer/       Submit onboarding answers
```

### Tasks
```
GET/POST       /api/workspaces/<id>/tasks/                          Task list / create
GET/PATCH/DEL  /api/workspaces/<id>/tasks/<tid>/                    Task detail
POST           /api/workspaces/<id>/tasks/<tid>/publish/            Publish task
POST           /api/workspaces/<id>/tasks/<tid>/assign/             Assign to students
GET            /api/workspaces/<id>/tasks/<tid>/submissions/        All submissions (mentor)
GET/POST       /api/workspaces/<id>/tasks/<tid>/my-submission/      Student's own submission
GET/PATCH/DEL  /api/workspaces/<id>/tasks/<tid>/submissions/<sid>/  Submission detail
GET/POST       /api/workspaces/<id>/tasks/<tid>/submissions/<sid>/comments/   Comments
GET/POST       /api/workspaces/<id>/tasks/<tid>/submissions/<sid>/documents/  Documents
GET/POST       /api/workspaces/<id>/tasks/<tid>/submissions/<sid>/notes/      Mentor notes
GET/PATCH      /api/workspaces/<id>/tasks/<tid>/submissions/<sid>/rubric/     Rubric scores
POST           /api/workspaces/<id>/tasks/<tid>/peer-review/trigger/          Trigger peer review
GET            /api/workspaces/<id>/tasks/<tid>/my-peer-reviews/              Student's peer review assignments
GET            /api/workspaces/<id>/gradebook/                                Gradebook
GET/POST       /api/workspaces/<id>/sections/                                 Task sections
```

### Canvas & Nodes
```
GET/POST       /api/workspaces/<id>/projects/                                  Projects
GET/PATCH/DEL  /api/workspaces/<id>/projects/<pid>/                            Project detail
GET/POST       /api/workspaces/<id>/projects/<pid>/folders/                    Folders
GET/POST       /api/workspaces/<id>/projects/<pid>/folders/<fid>/canvases/     Canvases
GET/POST       /api/canvas/<cid>/nodes/                                        Nodes
GET/PATCH/DEL  /api/canvas/<cid>/nodes/<nid>/                                  Node detail
GET            /api/canvas/<cid>/nodes/<nid>/activity/                         Activity log
GET/POST       /api/canvas/<cid>/nodes/<nid>/comments/                         Node comments
GET/POST       /api/canvas/<cid>/nodes/<nid>/checklist/                        Checklist items
GET/POST       /api/canvas/<cid>/nodes/<nid>/attachments/                      File attachments
GET/POST       /api/canvas/<cid>/nodes/<nid>/time-logs/                        Time tracking
GET/POST       /api/canvas/<cid>/nodes/<nid>/links/                            Node relationships
POST           /api/canvas/<cid>/nodes/<nid>/watch/                            Watch/unwatch node
GET/POST       /api/workspaces/<id>/labels/                                    Canvas labels
GET/POST/PATCH /api/workspaces/<id>/statuses/                                  Custom node statuses
GET            /api/workspaces/<id>/nodes/                                     Cross-canvas node search
```

### Chat & Messaging
```
GET    /api/messages/inbox/                                 Message inbox
GET    /api/messages/conversations/                         All DM conversations
GET    /api/messages/?user=<id>                             Thread with user
POST   /api/messages/send/                                  Send DM
GET/POST /api/workspaces/<id>/channels/                     Workspace channels
GET/POST /api/workspaces/<id>/channels/<cid>/messages/      Channel messages
GET/POST /api/workspaces/<id>/dms/                          Workspace DMs
```

### Sessions
```
GET/POST/DEL  /api/sessions/slots/        Mentor availability slots
GET/POST      /api/sessions/              Booked sessions list / book session
PATCH         /api/sessions/<id>/         Update session (confirm/cancel/complete)
```

### Feed
```
GET/POST       /api/feed/                  Post list / create
GET/PATCH/DEL  /api/feed/<id>/             Post detail
POST           /api/feed/<id>/react/       Add/remove reaction
GET/POST       /api/feed/<id>/comments/    Comments
POST           /api/feed/<id>/bookmark/    Bookmark toggle
```

### Notifications
```
GET    /api/notifications/          Notification list
PATCH  /api/notifications/read/     Mark notifications read
```

### Personal Tasks
```
GET/POST       /api/personal-tasks/       List / create personal tasks
GET/PATCH/DEL  /api/personal-tasks/<id>/  Task detail
```

### Admin
```
GET/POST       /api/admin/users/           User list / create
PATCH/DEL      /api/admin/users/<id>/      Update / delete user
POST           /api/admin/users/<id>/approve/  Approve account
GET            /api/admin/stats/           Platform statistics
GET            /api/admin/audit-log/       Audit trail
```

---

## 6. Authentication Flow

The platform uses a **separate auth-service** (port 8001) that issues JWT tokens using RS256 (asymmetric signing). The public platform validates tokens using the public key.

### Token Strategy
- **Access token:** 5-minute expiry, RS256 signed
- **Refresh token:** 30-day expiry, rotation enabled
- **Storage:** Frontend stores both in cookies (`gile_public_access`, `gile_public_refresh`)
- **Revocation:** Redis key `revoked:{jti}` checked on every request
- **Middleware:** `RevokedTokenAuthentication` extends DRF's `JWTAuthentication`

### Login Flow
1. POST `/api/auth/login/` with `{username, password}`
2. Returns `{access, refresh, user: {id, username, email, role, is_approved}}`
3. Frontend decodes JWT locally (no network) to restore session on page load
4. On 401: attempt silent refresh, on failure redirect to `/login`
5. Proactive refresh when access token ≤30s from expiry

### Registration Flow
1. POST `/api/auth/register/` with `{email, username, password, role}`
2. Account created with `is_approved=False`
3. Admin must approve via admin panel before student/mentor can access platform
4. On approval, `Notification` with type `app_status` is sent

### Multi-DB Routing
```python
# routers.py
class AuthRouter:
    def db_for_read(self, model, **hints):
        if model._meta.app_label == 'accounts':
            return 'auth_db'
        return 'default'
    # same for write and allow_relation/allow_migrate
```

---

## 7. Frontend Architecture

### Entry Point & Routing

`main.tsx` renders `<App>` wrapped in all context providers. `AppRouter.tsx` uses React Router 6 with role-gated routes.

```tsx
// Route structure
/login                 → LoginPage (public)
/signup                → SignupPage (public)
/student/dashboard     → StudentDashboard (role: student)
/student/profile       → StudentProfilePage (role: student)
/mentor/dashboard      → MentorDashboard (role: mentor)
/mentor/students       → MentorStudentsPage (role: mentor)
/mentor/profile        → MentorProfilePage (role: mentor)
/admin/*               → Admin pages (role: superadmin)
/workspaces            → WorkspacesPage (all authenticated)
/feed                  → FeedPage (all authenticated)
/messages              → MessagesPage (all authenticated)
/marketplace           → MarketplacePage (all authenticated)
/notifications         → NotificationsPage (all authenticated)
/u/:userId             → PublicProfilePage (all authenticated)
/w/:slug/*             → Workspace mini-app (all authenticated, member)
```

`ProtectedRoute.tsx` checks AuthContext for user and role, redirects to `/login` if unauthenticated.

### React Contexts

**`AuthContext`**
```tsx
interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login(username, password): Promise<void>;
  logout(): Promise<void>;
  updateUser(partial: Partial<User>): void;
}
// On mount: reads gile_public_access cookie, decodes JWT, sets user
// On 401 anywhere: triggers refresh, retries request once
```

**`WorkspaceContext`**
```tsx
interface WorkspaceState {
  workspace: Workspace | null;
  role: 'owner' | 'mentor' | 'member' | null;
  membership: WorkspaceMembership | null;
  isLoading: boolean;
  refresh(): void;
}
// Fetches /api/workspaces/by-slug/<slug>/ on mount inside /w/:slug routes
```

**`ThemeContext`** — stores `theme: 'light' | 'dark'` in localStorage, applies class to `<html>`

**`ToastContext`** — queue of `{id, message, type: 'success'|'error'|'info', duration}`, auto-dismiss

### API Client (`apiClient.ts`)

```typescript
async function request<T>(method, path, body?, options?): Promise<T> {
  // 1. Proactively refresh if token expires in <30s
  // 2. Inject Authorization: Bearer <access_token>
  // 3. If body is FormData, skip Content-Type (let browser set multipart boundary)
  // 4. On 401: call refreshToken(), retry request once
  // 5. On second 401: redirect to /login
  // 6. Returns parsed JSON or throws ApiError({status, message})
}
```

Cookie names: `gile_public_access`, `gile_public_refresh`

### Key Pages

**`StudentDashboard`**
- Assigned mentor card with avatar, bio, contact options
- Task list with status badges and due dates (calls `/api/workspaces/<id>/tasks/my-submission/`)
- Workspace cards with progress bars
- Session booking widget (`BookSessionModal`)
- Getting started guide (shows until profile complete)

**`MentorDashboard`**
- Stats cards: total students, active workspaces, pending reviews, completion rate
- Recharts area chart: submission trend over last 30 days
- Recharts pie chart: submission status breakdown
- Review queue list with student names and task titles
- Upcoming deadlines card

**Workspace Mini-App** (`/w/:slug/*`)

All workspace pages share `WorkspaceShell` which renders:
- Top navbar with workspace name and user avatar
- Left sidebar: Home, Tasks, Canvas, Chat, Gradebook, Members, Resources, Settings
- Main content area

Sub-routes:
```
/w/:slug/              → WorkspaceHome
/w/:slug/tasks         → WorkspaceTasksList
/w/:slug/tasks/:tid    → WorkspaceTaskDetail
/w/:slug/canvas        → Canvas project browser
/w/:slug/canvas/:cid   → WorkspaceCanvas (actual canvas)
/w/:slug/chat          → WorkspaceChat
/w/:slug/gradebook     → WorkspaceGradebook
/w/:slug/members       → WorkspaceMembers
/w/:slug/resources     → WorkspaceResources
/w/:slug/onboarding    → WorkspaceOnboarding
```

**`WorkspaceCanvas`** — The most complex page:
- Four view modes: Canvas / Kanban / Table / Gantt (toggle buttons)
- Canvas view: SVG/div infinite canvas, nodes positioned by `position_x/y`, pan with drag, zoom with scroll
- Kanban view: `NodeStatus` grouped columns, drag-to-reorder via dnd-kit
- Table view: spreadsheet grid with inline editing
- Gantt view: timeline rows per node with date bars
- Right-click context menu on canvas
- Node detail side panel slides in on click
- `CanvasFilterBar`: filter by assignee, node_type, priority, labels
- `StatusManagerModal`: create/edit/reorder statuses with color picker
- Real-time collaboration via `useCanvasSocket` WebSocket hook
- Presence avatars showing who's viewing

### `useCanvasSocket` Hook
```typescript
// Connects to ws://host/ws/canvas/<canvas_id>/
// Sends: {type: 'node_update', node_id, changes}
// Receives: {type: 'node_updated', data} | {type: 'presence', users}
// Updates local state without re-fetching
```

### `useApi` Hook
```typescript
function useApi<T>(fetchFn: () => Promise<T>, deps: any[]) {
  // Returns: { data: T | null, loading: boolean, error: string | null, refetch() }
  // Runs fetchFn on mount and whenever deps change
}
```

---

## 8. WebSockets

**Stack:** Django Channels 4.x + Daphne + Redis channel layer

**Channel layer config:**
```python
CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels_redis.core.RedisChannelLayer",
        "CONFIG": {
            "hosts": [REDIS_URL],
            "capacity": 1500,
            "expiry": 60,
        },
    },
}
```

**Consumers (`core/consumers.py`):**
- `CanvasConsumer` — room name `canvas_{canvas_id}`, handles node updates + presence
- `ChatConsumer` — room name `ws_chat_{channel_id}`, handles new messages + reactions
- `NotificationConsumer` — room name `notifications_{user_id}`, pushes new notifications

**Routing (`core/routing.py`):**
```python
websocket_urlpatterns = [
    path("ws/canvas/<int:canvas_id>/", CanvasConsumer.as_asgi()),
    path("ws/chat/<int:channel_id>/", ChatConsumer.as_asgi()),
    path("ws/notifications/", NotificationConsumer.as_asgi()),
]
```

---

## 9. Configuration

### Django Settings (`public_platform/settings.py`)

```python
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': os.environ['PUBLIC_DB_NAME'],
        'USER': os.environ['PUBLIC_DB_USER'],
        'PASSWORD': os.environ['PUBLIC_DB_PASSWORD'],
        'HOST': os.environ['PUBLIC_DB_HOST'],
        'PORT': os.environ['PUBLIC_DB_PORT'],
        'CONN_MAX_AGE': 60,
        'CONN_HEALTH_CHECKS': True,
    },
    'auth_db': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': os.environ['AUTH_DB_NAME'],
        # same pattern...
    }
}

CACHES = {
    'default': {
        'BACKEND': 'django.core.cache.backends.redis.RedisCache',
        'LOCATION': os.environ['CACHE_REDIS_URL'],
    }
}

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'public_platform.authentication.RevokedTokenAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=5),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=30),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'ALGORITHM': 'RS256',
    'VERIFYING_KEY': open(os.environ['JWT_PUBLIC_KEY_PATH']).read(),
}

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'corsheaders',
    'channels',
    'core',
]

CORS_ALLOWED_ORIGINS = ['http://localhost:5173']
MEDIA_ROOT = '/path/to/media'
MEDIA_URL = '/media/'
```

### Required Environment Variables
```bash
SECRET_KEY
DEBUG                        # True/False
ALLOWED_HOSTS                # comma-separated or JSON array
PUBLIC_DB_NAME
PUBLIC_DB_USER
PUBLIC_DB_PASSWORD
PUBLIC_DB_HOST
PUBLIC_DB_PORT
AUTH_DB_NAME
AUTH_DB_USER
AUTH_DB_PASSWORD
AUTH_DB_HOST
AUTH_DB_PORT
REDIS_URL                    # for channel layer
CACHE_REDIS_URL              # for token revocation cache
JWT_PUBLIC_KEY_PATH          # path to RS256 public key PEM file
CORS_ALLOWED_ORIGINS         # e.g. http://localhost:5173
MEDIA_ROOT
```

### Vite Config (`frontend/vite.config.ts`)
```typescript
export default defineConfig({
  server: {
    port: 5173,
    proxy: {
      '/api/auth': { target: 'http://127.0.0.1:8001', changeOrigin: true },
      '/api': { target: 'http://127.0.0.1:8002', changeOrigin: true },
      '/media': { target: 'http://127.0.0.1:8002', changeOrigin: true },
      '/ws': {
        target: 'ws://127.0.0.1:8002',
        ws: true,
        changeOrigin: true,
      },
    },
  },
})
```

### Frontend Dependencies (`package.json`)
```json
{
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.28.0",
    "@tiptap/react": "^3.26.1",
    "@tiptap/starter-kit": "^3.26.1",
    "@dnd-kit/core": "^6.3.1",
    "@dnd-kit/sortable": "^6.3.1",
    "recharts": "^3.8.1",
    "lucide-react": "^0.469.0"
  },
  "devDependencies": {
    "vite": "^6.0.7",
    "typescript": "^5.7.2",
    "tailwindcss": "^3.4.17",
    "postcss": "^8.x",
    "autoprefixer": "^10.x",
    "@vitejs/plugin-react": "^4.x"
  }
}
```

---

## 10. Service Ports

| Service | Port |
|---------|------|
| auth-service (JWT issuer) | 8001 |
| public platform (this) | 8002 |
| internal platform | 8003 |
| opportunities platform | 8004 |
| frontend dev server | 5173 |
| PostgreSQL | 5432 |
| Redis | 6379 |

---

## 11. Key Business Logic

### Workspace Membership Flow
1. Mentor creates workspace (becomes `owner`)
2. Privacy options:
   - **public** — anyone can discover and request to join
   - **private** — discoverable, join requires approval
   - **secret** — only accessible via direct invite link
3. Student sends join request → `WorkspaceMembership(status='pending')`
4. Owner/mentor approves → status becomes `approved`
5. Or mentor bulk-invites → status starts as `invited`
6. Student accepts invite → status becomes `approved`

### Task Submission Lifecycle
```
not_started → in_progress → submitted → needs_revision → resubmitted → completed
                                      ↑_______________________________|
```
- Only mentor can move to `needs_revision` or `completed`
- Student moves from `not_started` → `in_progress` → `submitted`
- On `needs_revision`, student can resubmit → `resubmitted`
- Status events logged to `WorkspaceTaskStatusEvent`

### Canvas Node Status
- Default statuses per workspace: "To Do" (todo), "In Progress" (in_progress), "Done" (done)
- Mentors can create custom statuses per workspace or per canvas
- Statuses have color (hex) and category mapping
- Kanban columns are grouped by `NodeStatus`

### Peer Review Trigger
- Mentor POSTs to `/peer-review/trigger/`
- System randomly assigns each submitted student to review another student's work
- Assignment stored in `WorkspaceTaskPeerReview`
- Reviewer grades via same rubric criteria as mentor
- Scores stored in `WorkspaceTaskPeerReviewScore`

### Notification Creation
Notifications are created via Django signals or explicit `Notification.objects.create()` calls within view handlers. 17+ notification types covering all major platform events. Frontend polls `/api/notifications/` or receives via WebSocket push.

### Analytics (Mentor Dashboard)
All data served by `/api/mentor/analytics/`:
- Total assigned students count
- Workspace count
- Task completion rate (% submissions with status `completed`)
- Submission status breakdown (counts per status)
- 30-day submission trend (daily counts)
- Per-student progress summary
- Review queue count

---

## 12. TypeScript Types (Core)

```typescript
interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: 'student' | 'mentor' | 'superadmin';
  is_approved: boolean;
  profile_picture?: string;
}

interface Workspace {
  id: number;
  name: string;
  slug: string;
  description: string;
  category: string;
  privacy: 'public' | 'private' | 'secret';
  owner: User;
  logo?: string;
  cover_image?: string;
  color: string;
  enable_chat: boolean;
  enable_resources: boolean;
  enable_tasks: boolean;
  enable_progress: boolean;
  member_count: number;
  created_at: string;
}

interface WorkspaceTask {
  id: number;
  workspace: number;
  title: string;
  description: string;
  task_type: 'assignment' | 'project' | 'resource' | 'quiz';
  status: 'draft' | 'published' | 'archived';
  due_date?: string;
  peer_visible: boolean;
  late_policy: 'accept' | 'reject' | 'penalty';
  grace_period_hours: number;
  deliverables: TaskDeliverable[];
  rubric_criteria: RubricCriteria[];
  created_at: string;
}

interface WorkspaceNode {
  id: number;
  canvas: number;
  title: string;
  description: string;
  node_type: 'experiment' | 'milestone' | 'deliverable' | 'meeting' | 'note' | 'task';
  status?: NodeStatus;
  priority: 'low' | 'medium' | 'high' | 'critical';
  assigned_to?: User;
  due_date?: string;
  effort_points?: number;
  position_x: number;
  position_y: number;
  labels: CanvasLabel[];
  linked_task?: number;
  created_at: string;
}

interface NodeStatus {
  id: number;
  workspace: number;
  canvas?: number;
  name: string;
  color: string;
  category: 'todo' | 'in_progress' | 'done';
  order: number;
}
```

---

## 13. Media Files

Uploaded files stored on disk under `MEDIA_ROOT`:
- `profile_pics/` — user avatars (image)
- `workspace_logos/` — workspace logos (image)
- `workspace_covers/` — workspace cover images (image)
- `task_documents/` — student submission documents
- `messages_attachments/` — DM file attachments
- `node_attachments/` — canvas node file attachments
- `feed/` — post images

Served at `/media/<path>` by Django in development. In production, serve via nginx.

---

## 14. Replication Checklist

To build this platform from scratch:

- [ ] Set up two PostgreSQL databases: `gile_public` and `gile_auth`
- [ ] Set up Redis instance
- [ ] Create auth-service (separate Django project) issuing RS256 JWT tokens
- [ ] Scaffold Django project with Channels + Daphne
- [ ] Implement all 56 models in `core/models.py`
- [ ] Write `AuthRouter` for dual-DB routing
- [ ] Implement `RevokedTokenAuthentication` middleware
- [ ] Build all 220 API endpoints in `core/api_views.py` + `api_urls.py`
- [ ] Write DRF serializers for all models
- [ ] Implement WebSocket consumers for canvas, chat, notifications
- [ ] Configure CORS, media serving, JWT settings
- [ ] Run migrations
- [ ] Scaffold Vite + React + TypeScript + Tailwind frontend
- [ ] Build `apiClient.ts` with JWT injection and refresh logic
- [ ] Implement all 5 React Contexts
- [ ] Build `AppRouter.tsx` with role-based route protection
- [ ] Build all 30+ pages
- [ ] Build all 57 components (especially canvas views)
- [ ] Implement `useCanvasSocket` WebSocket hook
- [ ] Connect all pages to API client modules
- [ ] Configure Vite proxy to backend services
