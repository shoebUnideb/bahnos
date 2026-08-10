# GILE Workspace Canvas — End-to-End Implementation Plan

## Overview

This document describes the complete, phased implementation of the **Workspace Canvas**: a visual mind map and project management system built natively into GILE. Each node on the canvas is a rich project item — similar to a Jira ticket — with full metadata, real-time multi-user collaboration, and multiple view modes (mind map, Kanban, table, Gantt).

The canvas lives as a new page at `/w/:slug/canvas` inside every workspace, alongside existing pages (Home, Resources, Members, Tasks, Chat). It is a **separate concept from the existing task system** — nodes are richer, more visual, and structured hierarchically — but nodes can optionally be linked to existing workspace tasks.

---

## Product Vision

### What it is

- A **hierarchical mind map** where each node is a structured project item
- Multiple **views of the same data**: tree canvas → Kanban → table → Gantt, no re-entry
- **Real-time collaboration**: all workspace members see live changes and cursor positions
- **Linked to tasks**: a node can optionally reference an existing `WorkspaceTask`
- **Role-aware**: owners and mentors create and manage; students participate and update

### What it is NOT

- Not a replacement for the existing task list (they coexist, complementary)
- Not a freeform whiteboard (no drawing, shapes, sticky notes)
- Not a document editor

### Who uses it

| Role | Primary use |
|------|------------|
| Owner (PI) | Maps full research structure — milestones, experiments, deliverables |
| Mentor | Manages sub-trees, assigns nodes to students, tracks progress |
| Student | Views assigned nodes, updates status, adds descriptions and comments |

---

## Data Model

### `WorkspaceNode` (new Django model in `core/models.py`)

| Field | Type | Notes |
|-------|------|-------|
| `id` | `AutoField` (int) | Primary key |
| `workspace` | `FK(Workspace, on_delete=CASCADE)` | Parent workspace |
| `title` | `CharField(max_length=255)` | Node label, required |
| `description` | `TextField(blank=True, default='')` | Markdown body |
| `status` | `CharField(max_length=20, choices=STATUS_CHOICES, default='todo')` | See below |
| `priority` | `CharField(max_length=20, choices=PRIORITY_CHOICES, default='medium')` | See below |
| `node_type` | `CharField(max_length=30, choices=NODE_TYPE_CHOICES, default='task')` | See below |
| `assignee` | `FK(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=SET_NULL)` | Workspace member |
| `due_date` | `DateField(null=True, blank=True)` | Target completion |
| `effort_points` | `IntegerField(null=True, blank=True)` | 1, 2, 3, 5, 8, 13, 21 |
| `parent` | `FK('self', null=True, blank=True, on_delete=CASCADE, related_name='children')` | Tree structure |
| `position_x` | `FloatField(default=0)` | Canvas X coordinate |
| `position_y` | `FloatField(default=0)` | Canvas Y coordinate |
| `order` | `IntegerField(default=0)` | Sibling sort order |
| `linked_task` | `FK(WorkspaceTask, null=True, blank=True, on_delete=SET_NULL)` | Optional task link |
| `created_by` | `FK(settings.AUTH_USER_MODEL, on_delete=SET_NULL, null=True, related_name='created_nodes')` | Creator |
| `created_at` | `DateTimeField(auto_now_add=True)` | |
| `updated_at` | `DateTimeField(auto_now=True)` | |

**STATUS_CHOICES**

| Value | Label |
|-------|-------|
| `todo` | To Do |
| `in_progress` | In Progress |
| `blocked` | Blocked |
| `done` | Done |

**PRIORITY_CHOICES**

| Value | Label | Color hint |
|-------|-------|-----------|
| `low` | Low | gray |
| `medium` | Medium | blue |
| `high` | High | amber |
| `critical` | Critical | red |

**NODE_TYPE_CHOICES**

| Value | Label | Icon hint |
|-------|-------|----------|
| `experiment` | Experiment | flask |
| `milestone` | Milestone | flag |
| `deliverable` | Deliverable | package |
| `meeting` | Meeting | users |
| `note` | Note | file-text |
| `task` | Task | check-square |

### Migration

- Migration file: `core/migrations/0050_workspacenode.py`
- Adds table `core_workspacenode`
- No changes to existing tables

---

## Permissions Matrix

| Action | Owner | Mentor | Student |
|--------|:-----:|:------:|:-------:|
| View canvas | ✓ | ✓ | ✓ |
| Create root node | ✓ | ✓ | ✗ |
| Create child node (any parent) | ✓ | ✓ | ✗ |
| Create child node (own/assigned) | ✓ | ✓ | ✓ |
| Edit any node | ✓ | ✓ | ✗ |
| Edit own node | ✓ | ✓ | ✓ |
| Update status on assigned node | ✓ | ✓ | ✓ |
| Move node on canvas | ✓ | ✓ | ✓ (own) |
| Delete any node | ✓ | ✗ | ✗ |
| Delete own node | ✓ | ✓ | ✓ |
| Link node to task | ✓ | ✓ | ✗ |

Backend enforcement: every API view and WebSocket consumer checks workspace membership and role before mutating.

---

## REST API Design

Base prefix: `/api/workspaces/{workspace_id}/nodes/`

All endpoints require authentication and workspace membership.

### Endpoints

| Method | URL | Description | Body |
|--------|-----|-------------|------|
| `GET` | `/api/workspaces/{id}/nodes/` | List all nodes for workspace | — |
| `POST` | `/api/workspaces/{id}/nodes/` | Create a new node | See below |
| `PATCH` | `/api/workspaces/{id}/nodes/{node_id}/` | Update node fields or position | Partial |
| `DELETE` | `/api/workspaces/{id}/nodes/{node_id}/` | Delete node and all descendants | — |
| `POST` | `/api/workspaces/{id}/nodes/{node_id}/link_task/` | Link node to a task | `{"task_id": N}` |
| `DELETE` | `/api/workspaces/{id}/nodes/{node_id}/link_task/` | Remove task link | — |

### Create node body
```json
{
  "title": "string (required)",
  "description": "string (optional)",
  "status": "todo|in_progress|blocked|done",
  "priority": "low|medium|high|critical",
  "node_type": "experiment|milestone|deliverable|meeting|note|task",
  "assignee": "user_id (optional)",
  "due_date": "YYYY-MM-DD (optional)",
  "effort_points": "int (optional)",
  "parent": "node_id (optional, null = root)",
  "position_x": "float",
  "position_y": "float"
}
```

### Node response object
```json
{
  "id": 1,
  "title": "Define hypothesis",
  "description": "## Background\n...",
  "status": "in_progress",
  "priority": "high",
  "node_type": "experiment",
  "assignee": { "id": 5, "full_name": "Jane Doe", "avatar": "..." },
  "due_date": "2025-09-01",
  "effort_points": 5,
  "parent": 3,
  "position_x": 120.0,
  "position_y": 80.0,
  "order": 0,
  "linked_task": { "id": 12, "title": "Run experiment" },
  "children_count": 2,
  "created_by": { "id": 2, "full_name": "Prof. Smith" },
  "created_at": "2025-07-18T10:00:00Z",
  "updated_at": "2025-07-18T12:00:00Z"
}
```

---

## WebSocket Protocol

### Connection URL
`ws://host/ws/canvas/{workspace_id}/`

Added to `core/routing.py`:
```python
re_path(r'ws/canvas/(?P<workspace_id>\d+)/$', consumers.CanvasConsumer.as_asgi()),
```

### Consumer: `CanvasConsumer` (in `core/consumers.py`)

Channel group: `canvas_{workspace_id}`

On connect: authenticate user, verify workspace membership, join group, broadcast presence.
On disconnect: leave group, broadcast updated presence list.

### Message types

**Client → Server**

```json
{ "type": "node_create", "data": { ...node_fields } }
{ "type": "node_update", "data": { "id": 1, "title": "new title", "status": "done" } }
{ "type": "node_move",   "data": { "id": 1, "position_x": 200, "position_y": 150 } }
{ "type": "node_delete", "data": { "id": 1 } }
{ "type": "cursor_move", "data": { "x": 300, "y": 200 } }
```

**Server → All clients in group**

```json
{ "type": "node_created", "node": { ...full_node_object } }
{ "type": "node_updated", "node_id": 1, "changes": { ...changed_fields } }
{ "type": "node_moved",   "node_id": 1, "position_x": 200, "position_y": 150 }
{ "type": "node_deleted", "node_id": 1 }
{ "type": "presence",     "users": [ { "id": 5, "name": "Jane", "avatar": "...", "cursor_x": 300, "cursor_y": 200 } ] }
```

### Conflict resolution (Phase 1)
Last-write-wins per node. No operational transform. Sufficient for small lab teams (5–15 people).

---

## Frontend Architecture

### Technology choices

| Concern | Choice | Why |
|---------|--------|-----|
| Canvas renderer | `@xyflow/react` (React Flow v12) | Handles nodes, edges, drag, zoom, pan, minimap out of the box. bahnOS built custom SVG (~800-line files); React Flow gives 80% for free |
| Auto-layout | `dagre` via `@dagrejs/dagre` | Industry-standard hierarchical graph layout; integrates directly with React Flow |
| Rich text (description) | Plain `<textarea>` for Phase 1, upgrade to TipTap in Phase 5 | Keep Phase 1 lean |
| WebSocket | Native browser `WebSocket` wrapped in a custom hook | No extra library needed; same pattern as existing chat |
| State | React `useState` + `useReducer` for node list | Consistent with existing codebase patterns |

### New dependencies (to install)
```bash
npm install @xyflow/react @dagrejs/dagre
```

---

## Complete File Inventory

### Backend — New / Modified files

| File | Change |
|------|--------|
| `public/backend/core/models.py` | Add `WorkspaceNode` model |
| `public/backend/core/migrations/0050_workspacenode.py` | Auto-generated migration |
| `public/backend/core/serializers.py` | Add `WorkspaceNodeSerializer` |
| `public/backend/core/api_views.py` | Add `workspace_nodes_list`, `workspace_node_detail`, `workspace_node_link_task` views |
| `public/backend/core/api_urls.py` | Add node URL patterns |
| `public/backend/core/consumers.py` | Add `CanvasConsumer` class |
| `public/backend/core/routing.py` | Add canvas WebSocket URL pattern |
| `public/backend/core/admin.py` | Register `WorkspaceNode` in admin |

### Frontend — New files

| File | Purpose |
|------|---------|
| `public/frontend/src/api/nodes.ts` | REST API functions: `getNodes`, `createNode`, `updateNode`, `deleteNode`, `linkTask`, `unlinkTask` |
| `public/frontend/src/types/canvas.ts` | TypeScript types: `WorkspaceNode`, `NodeStatus`, `NodePriority`, `NodeType`, `CanvasPresenceUser` |
| `public/frontend/src/hooks/useCanvasSocket.ts` | WebSocket hook: connect, send, receive, presence tracking |
| `public/frontend/src/pages/workspace/WorkspaceCanvasPage.tsx` | Main page component (view switcher, data fetching) |
| `public/frontend/src/pages/workspace/canvas/CanvasView.tsx` | React Flow mind map canvas |
| `public/frontend/src/pages/workspace/canvas/CanvasNode.tsx` | Custom React Flow node card component |
| `public/frontend/src/pages/workspace/canvas/NodeDetailPanel.tsx` | Right-side panel for viewing/editing node properties |
| `public/frontend/src/pages/workspace/canvas/CreateNodeModal.tsx` | Modal for creating a new node |
| `public/frontend/src/pages/workspace/canvas/PresenceAvatars.tsx` | Online users shown on canvas toolbar |
| `public/frontend/src/pages/workspace/canvas/kanban/KanbanView.tsx` | Phase 2: Kanban board |
| `public/frontend/src/pages/workspace/canvas/kanban/KanbanColumn.tsx` | Phase 2: Single status column |
| `public/frontend/src/pages/workspace/canvas/kanban/KanbanCard.tsx` | Phase 2: Card in column |
| `public/frontend/src/pages/workspace/canvas/table/TableView.tsx` | Phase 3: Table/list view |
| `public/frontend/src/pages/workspace/canvas/table/TableRow.tsx` | Phase 3: Single node row |
| `public/frontend/src/pages/workspace/canvas/gantt/GanttView.tsx` | Phase 4: Gantt timeline |
| `public/frontend/src/pages/workspace/canvas/gantt/GanttRow.tsx` | Phase 4: Single node bar |

### Frontend — Modified files

| File | Change |
|------|--------|
| `public/frontend/src/router/AppRouter.tsx` | Add `WorkspaceCanvasPage` import and route `path="canvas"` |
| `public/frontend/src/components/workspace/WorkspaceSidebar.tsx` | Add Canvas nav item with `GitBranch` icon |
| `public/frontend/src/api/workspaces.ts` | Add node API calls (or use `nodes.ts` directly) |
| `public/frontend/src/types/index.ts` | Re-export canvas types |

---

## Phase 1 — Core Canvas (Mind Map + Real-Time)

**Goal:** Users can open `/w/:slug/canvas`, see a mind map of nodes, create/edit/delete nodes via drag-and-drop and a detail panel, and see other users' changes in real time.

**Estimated time:** 6–8 days

### Backend work

#### Step 1.1 — Model + Migration

Add to `core/models.py`:
```python
class WorkspaceNode(models.Model):
    STATUS_CHOICES = [
        ('todo', 'To Do'), ('in_progress', 'In Progress'),
        ('blocked', 'Blocked'), ('done', 'Done'),
    ]
    PRIORITY_CHOICES = [
        ('low', 'Low'), ('medium', 'Medium'),
        ('high', 'High'), ('critical', 'Critical'),
    ]
    NODE_TYPE_CHOICES = [
        ('experiment', 'Experiment'), ('milestone', 'Milestone'),
        ('deliverable', 'Deliverable'), ('meeting', 'Meeting'),
        ('note', 'Note'), ('task', 'Task'),
    ]
    workspace     = models.ForeignKey('Workspace', on_delete=models.CASCADE, related_name='nodes')
    title         = models.CharField(max_length=255)
    description   = models.TextField(blank=True, default='')
    status        = models.CharField(max_length=20, choices=STATUS_CHOICES, default='todo')
    priority      = models.CharField(max_length=20, choices=PRIORITY_CHOICES, default='medium')
    node_type     = models.CharField(max_length=30, choices=NODE_TYPE_CHOICES, default='task')
    assignee      = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True,
                                      on_delete=models.SET_NULL, related_name='assigned_nodes')
    due_date      = models.DateField(null=True, blank=True)
    effort_points = models.IntegerField(null=True, blank=True)
    parent        = models.ForeignKey('self', null=True, blank=True,
                                      on_delete=models.CASCADE, related_name='children')
    position_x    = models.FloatField(default=0)
    position_y    = models.FloatField(default=0)
    order         = models.IntegerField(default=0)
    linked_task   = models.ForeignKey('WorkspaceTask', null=True, blank=True,
                                       on_delete=models.SET_NULL, related_name='linked_nodes')
    created_by    = models.ForeignKey(settings.AUTH_USER_MODEL, null=True,
                                       on_delete=models.SET_NULL, related_name='created_nodes')
    created_at    = models.DateTimeField(auto_now_add=True)
    updated_at    = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['order', 'created_at']
```

Run: `python manage.py makemigrations core && python manage.py migrate`

#### Step 1.2 — Serializer

Add `WorkspaceNodeSerializer` to `core/serializers.py`:
- Nested `assignee`: return `{id, full_name, avatar}`
- Nested `created_by`: return `{id, full_name}`
- Nested `linked_task`: return `{id, title}` (read-only)
- `children_count`: `SerializerMethodField` — `node.children.count()`

#### Step 1.3 — API views

`workspace_nodes_list` (GET, POST):
- `GET`: return all nodes for workspace, ordered by `order, created_at`
- `POST`: create node, set `created_by=request.user`, `workspace=workspace`
- Permissions: GET = any member; POST = owner or mentor (or student if parent is assigned to them)

`workspace_node_detail` (PATCH, DELETE):
- `PATCH`: partial update. Position-only updates (`position_x`, `position_y`) skip full validation.
- `DELETE`: delete node + all descendants (CASCADE handles this via FK)
- Permissions: any field edit = owner, mentor, or created_by; delete = owner or created_by

`workspace_node_link_task` (POST, DELETE):
- `POST`: set `linked_task_id` on node; return updated node
- `DELETE`: set `linked_task=None`
- Permissions: owner or mentor only

#### Step 1.4 — URL patterns

Add to `core/api_urls.py`:
```python
path('workspaces/<int:workspace_id>/nodes/',              workspace_nodes_list),
path('workspaces/<int:workspace_id>/nodes/<int:node_id>/', workspace_node_detail),
path('workspaces/<int:workspace_id>/nodes/<int:node_id>/link_task/', workspace_node_link_task),
```

#### Step 1.5 — WebSocket consumer

Add `CanvasConsumer` to `core/consumers.py`:

```
connect():
  - Authenticate user (AnonymousUser → close)
  - Verify workspace membership (_can_access_workspace)
  - Add to group canvas_{workspace_id}
  - Send initial state: all nodes from DB
  - Broadcast updated presence list to group

disconnect():
  - Remove from group
  - Broadcast updated presence list

receive(text_data):
  - Parse JSON, dispatch on "type"
  - node_create  → validate, save to DB, broadcast node_created
  - node_update  → validate permissions, save to DB, broadcast node_updated
  - node_move    → update position_x/position_y, broadcast node_moved
  - node_delete  → validate permissions, delete from DB, broadcast node_deleted
  - cursor_move  → update in-memory presence dict, broadcast presence
```

In-memory presence: `_canvas_cursors: dict[str, dict]` — `{channel_name: {user_id, name, avatar, cursor_x, cursor_y}}`

Add to `core/routing.py`:
```python
re_path(r'ws/canvas/(?P<workspace_id>\d+)/$', consumers.CanvasConsumer.as_asgi()),
```

---

### Frontend work

#### Step 1.6 — Types (`src/types/canvas.ts`)

```typescript
export type NodeStatus   = 'todo' | 'in_progress' | 'blocked' | 'done';
export type NodePriority = 'low' | 'medium' | 'high' | 'critical';
export type NodeType     = 'experiment' | 'milestone' | 'deliverable' | 'meeting' | 'note' | 'task';

export interface WorkspaceNode {
  id: number;
  workspace: number;
  title: string;
  description: string;
  status: NodeStatus;
  priority: NodePriority;
  node_type: NodeType;
  assignee: { id: number; full_name: string; avatar: string | null } | null;
  due_date: string | null;
  effort_points: number | null;
  parent: number | null;
  position_x: number;
  position_y: number;
  order: number;
  linked_task: { id: number; title: string } | null;
  children_count: number;
  created_by: { id: number; full_name: string };
  created_at: string;
  updated_at: string;
}

export interface CanvasPresenceUser {
  id: number;
  name: string;
  avatar: string | null;
  cursor_x: number;
  cursor_y: number;
}
```

#### Step 1.7 — API module (`src/api/nodes.ts`)

Functions:
- `getNodes(workspaceId)` → `WorkspaceNode[]`
- `createNode(workspaceId, data)` → `WorkspaceNode`
- `updateNode(workspaceId, nodeId, data)` → `WorkspaceNode`
- `deleteNode(workspaceId, nodeId)` → `void`
- `linkTask(workspaceId, nodeId, taskId)` → `WorkspaceNode`
- `unlinkTask(workspaceId, nodeId)` → `WorkspaceNode`

Uses same `apiCall` wrapper as the rest of the codebase.

#### Step 1.8 — WebSocket hook (`src/hooks/useCanvasSocket.ts`)

```typescript
useCanvasSocket({
  workspaceId: number,
  onNodeCreated: (node: WorkspaceNode) => void,
  onNodeUpdated: (nodeId: number, changes: Partial<WorkspaceNode>) => void,
  onNodeMoved:   (nodeId: number, x: number, y: number) => void,
  onNodeDeleted: (nodeId: number) => void,
  onPresence:    (users: CanvasPresenceUser[]) => void,
})
```

Returns: `{ sendCreate, sendUpdate, sendMove, sendDelete, sendCursor, connected }`

Reconnects automatically on close (same pattern as chat consumer in existing code).

#### Step 1.9 — Custom node component (`canvas/CanvasNode.tsx`)

Visual design of each node card:
- **Top bar**: colored by `priority` (gray/blue/amber/red left border)
- **Title**: bold, 13px
- **Type badge**: small pill — e.g. "Experiment", "Milestone"
- **Status badge**: colored dot + label
- **Bottom row**: assignee avatar (if set) + due date (if set) + effort badge (if set)
- **Size**: ~200px wide × 80–100px tall
- Hover: slight shadow lift
- Selected: ring-2 ring-primary-500
- React Flow `Handle` components (top, bottom, left, right) for edge connections

#### Step 1.10 — Canvas view (`canvas/CanvasView.tsx`)

Uses `<ReactFlow>`:
- `nodes`: mapped from `WorkspaceNode[]` to React Flow node objects (type `'workspaceNode'`)
- `edges`: derived from parent-child relationships
- `nodeTypes`: `{ workspaceNode: CanvasNode }`
- `onNodeDragStop`: call `sendMove` via WebSocket
- `onNodeClick`: open `NodeDetailPanel`
- `onPaneClick`: close `NodeDetailPanel`
- Background: `<Background variant="dots" gap={20} />` (React Flow built-in)
- Minimap: `<MiniMap />` (React Flow built-in)
- Controls: `<Controls />` (React Flow built-in)
- Toolbar (top): View toggle buttons, "New Node" button, `PresenceAvatars`
- Auto-layout button: runs dagre layout, updates all node positions

Auto-layout with dagre:
- Direction: top-to-bottom (`TB`)
- Node dimensions: 200×100
- `rankSep: 80, nodeSep: 40`
- After layout calculation, call PATCH for each node's new position (batch via Promise.all)

#### Step 1.11 — Node detail panel (`canvas/NodeDetailPanel.tsx`)

Slides in from the right (not a modal — stays on canvas).
Width: 320px, `fixed right-0 top-[header height]`.

Sections:
1. **Header**: title (inline editable), close button, delete button (if permitted)
2. **Status**: button group (To Do / In Progress / Blocked / Done) — click to change
3. **Properties grid**: Type, Priority, Assignee (user picker), Due Date, Effort Points
4. **Description**: `<textarea>` with markdown preview toggle (Phase 1: plain textarea)
5. **Linked Task**: shows linked task name + unlink button; "Link to task" button opens task picker
6. **Metadata footer**: Created by, created date, last updated

All field changes debounce 500ms then call `PATCH /nodes/{id}/` and `sendUpdate` via WebSocket.

#### Step 1.12 — Create node modal (`canvas/CreateNodeModal.tsx`)

Fields: Title (required), Type, Status, Priority, Assignee (dropdown of workspace members), Due Date, Effort Points, Parent (dropdown of existing nodes, optional).

On submit: POST to API, receive created node, dispatch to React Flow nodes state, broadcast via WebSocket.

Also: double-clicking blank canvas space opens this modal with position pre-filled.

#### Step 1.13 — Presence avatars (`canvas/PresenceAvatars.tsx`)

Shows up to 5 avatar circles in the canvas toolbar. Each avatar has a colored ring (unique color per user) and tooltip with name. Shows "X more" if > 5 users online.

#### Step 1.14 — Main page (`WorkspaceCanvasPage.tsx`)

```
- Loads all nodes via GET /nodes/
- Connects WebSocket via useCanvasSocket
- Manages nodes state: [nodes, setNodes]
- Handles all WebSocket events: update local state
- Renders: toolbar (view toggle + presence) + CanvasView
- Phase 2: renders KanbanView when view === 'kanban'
- Phase 3: renders TableView when view === 'table'
- Phase 4: renders GanttView when view === 'gantt'
```

#### Step 1.15 — Router + navigation

`AppRouter.tsx` — add inside workspace routes:
```tsx
import WorkspaceCanvasPage from '../pages/workspace/WorkspaceCanvasPage';
// ...
<Route path="canvas" element={<WorkspaceCanvasPage />} />
```

`WorkspaceSidebar.tsx` — add nav item:
```tsx
{ label: 'Canvas', path: '/canvas', icon: <GitBranch size={15} /> }
```
Position: between Tasks and Chat.

---

### Phase 1 deliverable checklist

- [ ] `WorkspaceNode` model created and migrated
- [ ] REST API: list, create, update, delete, link-task endpoints working
- [ ] WebSocket consumer: connect, node CRUD, cursor, presence
- [ ] React Flow canvas renders nodes and edges from DB
- [ ] Custom node card shows title, type, status, priority, assignee, due date
- [ ] Click node → detail panel opens
- [ ] Detail panel: all fields editable, auto-save on change
- [ ] Create node modal: double-click canvas or "New Node" button
- [ ] Drag node → position persists to DB and broadcasts to other users
- [ ] Delete node → removes from DB, broadcasts, closes panel
- [ ] Real-time: two browser tabs in same workspace see live changes
- [ ] Presence: avatars shown in toolbar, update on join/leave
- [ ] Auto-layout button: re-arranges nodes using dagre hierarchical layout
- [ ] Minimap, zoom controls, pan working
- [ ] Canvas nav item appears in workspace sidebar
- [ ] Route `/w/:slug/canvas` accessible to all workspace members

---

## Phase 2 — Kanban View

**Goal:** A view toggle on the canvas page switches to a Kanban board where nodes are grouped into columns by status. Drag cards between columns to change status.

**Estimated time:** 2–3 days

### What changes

- **No new backend needed.** Same nodes API.
- `WorkspaceCanvasPage.tsx`: add view state `'canvas' | 'kanban' | 'table' | 'gantt'`, render `<KanbanView>` when selected
- View toggle bar at top: Canvas | Kanban | Table | Gantt

### Kanban implementation

`KanbanView.tsx`:
- Four columns: To Do | In Progress | Blocked | Done
- Each column header shows status name + count badge
- Drag-and-drop: use `@dnd-kit/core` (or simple mouse events to start)
- Dropping a card in a different column calls `PATCH /nodes/{id}/` `{status: 'done'}` + WebSocket `sendUpdate`
- Card shows: title, type badge, priority dot, assignee avatar, due date, effort points

`KanbanColumn.tsx`:
- Column header: colored status indicator + count
- "Add card" button at bottom (opens CreateNodeModal with status pre-filled)
- Scrollable if overflow

`KanbanCard.tsx`:
- Compact card: ~180px wide
- Title (up to 2 lines, truncate)
- Bottom row: assignee avatar + due date
- Priority left border color
- Click → opens NodeDetailPanel (same panel as canvas view)

### Phase 2 deliverable checklist

- [ ] View toggle shows Canvas / Kanban / Table / Gantt buttons
- [ ] Kanban renders 4 columns with correct nodes in each
- [ ] Drag card to new column → status updates, persists, broadcasts
- [ ] Add card from column footer → creates node with pre-filled status
- [ ] Click card → detail panel opens (same panel, works in all views)
- [ ] Real-time: column move by one user visible to others immediately

---

## Phase 3 — Table View

**Goal:** Same nodes shown as a flat, sortable, filterable spreadsheet. Best for owners/mentors scanning across all nodes.

**Estimated time:** 2 days

### Implementation

`TableView.tsx`:
- Columns: # | Title | Type | Status | Priority | Assignee | Due Date | Effort | Parent | Linked Task | Created
- Sortable by clicking column header
- Filterable: search box + status/type/priority dropdowns (same filter bar pattern as existing WorkspaceTasksPage)
- Click row → opens NodeDetailPanel (same panel)
- "New Node" button above table

`TableRow.tsx`:
- Each cell shows appropriate UI: status badge, priority badge, avatar, date
- Inline editable status (click → dropdown)
- All other edits go through NodeDetailPanel

### Phase 3 deliverable checklist

- [ ] Table renders all nodes with all columns
- [ ] Sort by any column (asc/desc toggle)
- [ ] Filter by status, type, priority, search by title
- [ ] Click row → opens NodeDetailPanel
- [ ] New node from table view
- [ ] Real-time: new/updated nodes from WebSocket reflected in table immediately

---

## Phase 4 — Gantt / Timeline View

**Goal:** Nodes with due dates shown on a horizontal time axis. Parent-child relationships shown as indentation. Bars sized by effort.

**Estimated time:** 4–5 days (most complex view)

### Implementation

`GanttView.tsx`:
- Left panel: node tree list (title + indent by depth)
- Right panel: horizontal timeline grid (weeks or months)
- Each node with a `due_date` renders a bar on the timeline
- Nodes without `due_date` show in a "No date" section at bottom
- Zoom: day / week / month toggle
- Today line: vertical indicator
- Click bar → opens NodeDetailPanel
- Drag bar right/left → updates `due_date`, persists and broadcasts

`GanttRow.tsx`:
- Left: indented title, type icon, assignee avatar
- Right: colored bar positioned by due_date, width by effort_points (min width = 1 day visually)
- Bar color: by status (gray=todo, blue=in_progress, amber=blocked, green=done)
- Dependency arrows: if node A is parent of node B, draw a connecting arrow

### Phase 4 deliverable checklist

- [ ] Timeline renders with correct date axis
- [ ] Nodes with due dates show bars at correct position
- [ ] Zoom levels: week / month / quarter
- [ ] Today indicator line
- [ ] Drag bar → updates due_date, persists, broadcasts
- [ ] Nodes without due_date shown separately
- [ ] Parent-child arrows on timeline
- [ ] Click bar → detail panel opens

---

## Phase 5 — Advanced Features

**Goal:** Polish, power-user features, and deeper integration.

**Estimated time:** 3–4 days

### Features

#### 5.1 Rich text description
- Replace plain `<textarea>` with **TipTap** editor in NodeDetailPanel
- Supports: bold, italic, headings, bullet lists, code blocks, links
- Install: `npm install @tiptap/react @tiptap/starter-kit`

#### 5.2 Canvas keyboard shortcuts
| Shortcut | Action |
|----------|--------|
| `N` | Open create node modal |
| `Delete` / `Backspace` | Delete selected node (with confirm) |
| `Enter` | Open detail panel for selected node |
| `Escape` | Close detail panel / deselect |
| `Cmd+Z` | Undo last node move |
| `Cmd+A` | Select all nodes |
| `F` | Fit canvas to screen |

#### 5.3 Node search
- `Cmd+K` or search icon in toolbar
- Fuzzy search across node titles and descriptions
- Results show with breadcrumb path (parent hierarchy)
- Click result: pan canvas to node + select it

#### 5.4 Export
- **PNG**: React Flow `toBlob()` built-in
- **CSV**: export flat list with all fields (title, status, priority, assignee, due_date, effort)
- **JSON**: full tree structure (for reimport or backup)

#### 5.5 Node templates
Pre-built node trees for common research structures:
- "Experiment Protocol" — Hypothesis → Methods → Data Collection → Analysis → Report
- "Publication Pipeline" — Draft → Review → Revision → Submission → Published
- "Onboarding Plan" — Week 1 → Week 2 → Month 1 → Month 3
- Owner/mentor can apply a template to create a starter tree

#### 5.6 Bulk operations (table view)
- Checkbox column in table view
- Select multiple nodes → bulk status change, bulk assignee change, bulk delete

#### 5.7 Task linking UI
- "Link to Task" button in NodeDetailPanel opens a searchable picker
- Shows existing workspace tasks filtered by title
- After linking: node card shows a small chain icon; task detail page shows linked nodes

#### 5.8 Activity log on node
- `WorkspaceNodeActivity` model: `node, user, action, field_name, old_value, new_value, created_at`
- Shown at bottom of NodeDetailPanel as a changelog
- Records: status changes, assignee changes, title edits, task link/unlink

#### 5.9 Comments on nodes
- `WorkspaceNodeComment` model: `node, author, body, created_at`
- Comment thread in NodeDetailPanel below description
- Supports @mentions (workspace members only)
- Real-time: new comments broadcast via canvas WebSocket

---

## Phase 6 — Task System Integration

**Goal:** Deep, bidirectional relationship between canvas nodes and the existing task system.

**Estimated time:** 2–3 days

### Features

#### 6.1 Node badge on task detail page
- WorkspaceTaskDetailPage shows "Linked canvas nodes" section
- Lists all nodes that reference this task
- Click node → navigate to `/w/:slug/canvas` with that node highlighted

#### 6.2 Sync status changes (optional, user-configurable)
- When a linked task's status changes to "completed" → optionally auto-set linked node status to "done"
- When a node status changes to "done" → optionally notify the linked task's assignee
- Controlled by a workspace setting: "Sync canvas ↔ task status"

#### 6.3 Create task from node
- Button in NodeDetailPanel: "Create Task from Node"
- Pre-fills task title, description, assignee, due_date from node data
- After creation: auto-links the new task to this node

#### 6.4 Import tasks as nodes
- On the canvas page: "Import from Tasks" button
- Lists all workspace tasks not yet linked to any node
- Select tasks to import as nodes (creates `WorkspaceNode` records, links them)
- User specifies parent node or creates as roots

---

## Development Sequence (Full Roadmap)

```
Week 1:   Phase 1, Steps 1.1–1.8  (backend + types + WebSocket)
Week 2:   Phase 1, Steps 1.9–1.15 (canvas UI + nav integration)
Week 3:   Phase 2 (Kanban view)
Week 4:   Phase 3 (Table view)
Week 5–6: Phase 4 (Gantt view)
Week 7:   Phase 5.1–5.4 (rich text, shortcuts, search, export)
Week 8:   Phase 5.5–5.9 (templates, bulk ops, activity, comments)
Week 9:   Phase 6 (task integration)
```

---

## Technical Decisions & Rationale

| Decision | Choice | Why |
|----------|--------|-----|
| Canvas library | `@xyflow/react` | Handles SVG, zoom, drag natively; avoids 1000+ lines of custom SVG (bahnOS approach) |
| Auto-layout | `dagre` | Industry standard for hierarchical graphs; direct React Flow integration |
| Storage | Django model fields (not JSONB) | Better queryability for Kanban/Table/Gantt views; Django ORM handles filtering/sorting cleanly |
| Real-time | Django Channels (existing infrastructure) | Already running via Daphne; adding a consumer is low overhead |
| Conflict resolution | Last-write-wins per node | Sufficient for small lab teams; operational transform is overkill for phase 1 |
| Rich text | TipTap (Phase 5) | Same library used in bahnOS; mature, extensible, markdown-friendly |
| State management | `useState` + `useReducer` in page component | Consistent with existing codebase; no Redux needed for this scope |
| DB relation for tree | Self-referential FK `parent` | Simpler than closure table; adequate for trees up to ~200 nodes per workspace |

---

## Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|-----------|
| Large trees slow canvas render | Medium | Virtualize with React Flow's built-in viewport culling; lazy-load descendants |
| Cascading delete removes too much | High | Confirm dialog before deleting any node that has children; show child count |
| WebSocket state divergence on reconnect | Medium | On reconnect, refetch all nodes via REST and reconcile |
| dagre layout causes jarring repositioning | Low | Animate layout transitions using React Flow `fitView` + transition |
| Cross-DB query (gile_auth + gile_public) for assignee | Medium | Same fix as invite search: materialize user IDs with `list()` before filtering |

---

## Summary Table

| Phase | Feature | Views Added | Est. Time |
|-------|---------|-------------|-----------|
| 1 | Core canvas, CRUD, real-time, detail panel | Mind map | 6–8 days |
| 2 | Kanban board, drag between columns | + Kanban | 2–3 days |
| 3 | Table/list, sort, filter | + Table | 2 days |
| 4 | Gantt/timeline, drag bars | + Gantt | 4–5 days |
| 5 | Rich text, shortcuts, search, export, templates, comments | All views | 3–4 days |
| 6 | Deep task integration, bidirectional sync | All views | 2–3 days |
| **Total** | | | **~20–25 days** |
