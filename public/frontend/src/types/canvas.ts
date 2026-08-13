export type NodeStatus     = string;
export type NodePriority   = 'low' | 'medium' | 'high' | 'critical';
export type NodeType       = 'experiment' | 'milestone' | 'deliverable' | 'meeting' | 'note' | 'task';
export type PermissionMode = 'open' | 'restricted';
export type CanvasVisibility = 'everyone' | 'owner_only' | 'specific';

export interface NodeStatusDef {
  id: number;
  slug: string;
  name: string;
  color: string;
  category: 'todo' | 'in_progress' | 'done';
  order: number;
  is_default: boolean;
  canvas: number | null;
}

export interface WorkspaceNode {
  id: number;
  canvas: number;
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
  checklist_count: number;
  permission_override: PermissionMode | null;
  labels: CanvasLabel[];
  time_estimate: number | null;
  time_logged: number;
  created_by: { id: number; full_name: string; avatar: string | null } | null;
  created_at: string;
  updated_at: string;
}

export interface CanvasPresenceUser {
  user_id: number;
  name: string;
  avatar: string | null;
  cursor_x: number;
  cursor_y: number;
}

export interface NodeActivity {
  id: number;
  action: string;
  field_name: string;
  old_value: string;
  new_value: string;
  user_name: string;
  created_at: string;
}

export interface CommentReaction {
  emoji: string;
  count: number;
  reacted: boolean;
}

export interface NodeComment {
  id: number;
  body: string;
  author_name: string;
  author_avatar: string | null;
  author_id: number | null;
  is_edited: boolean;
  created_at: string;
  updated_at: string;
  parent_id: number | null;
  replies: NodeComment[];
  reactions: CommentReaction[];
}

export interface NodeChecklistItem {
  id: number;
  text: string;
  is_done: boolean;
  order: number;
  created_at: string;
}

export type LabelColor = 'gray' | 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink';

export interface CanvasLabel {
  id: number;
  name: string;
  color: LabelColor;
  created_at: string;
}

export interface NodeWatcher {
  id: number;
  user_id: number;
  full_name: string;
  avatar: string | null;
  created_at: string;
}

export interface NodeTimeLog {
  id: number;
  user_name: string;
  hours: number;
  note: string;
  logged_at: string;
}

export interface NodeAttachment {
  id: number;
  name: string;
  size: number;
  file_url: string;
  uploaded_by_name: string | null;
  uploaded_at: string;
}

export type NodeLinkRelation = 'blocks' | 'blocked_by' | 'relates_to' | 'duplicates';

export interface NodeLink {
  id: number;
  relation: NodeLinkRelation;
  source_id: number;
  source_title: string;
  source_status: string;
  target_id: number;
  target_title: string;
  target_status: string;
  created_at: string;
}

export interface NodeLinks {
  outgoing: NodeLink[];
  incoming: NodeLink[];
}

export interface NodeLinkedResource {
  id: number;
  title: string;
  resource_type: 'file' | 'link' | 'note';
  category: string;
  file_url: string | null;
  url: string | null;
  body: string | null;
}

export interface Canvas {
  id: number;
  name: string;
  description: string;
  permission_mode: PermissionMode;
  order: number;
  created_at: string;
  updated_at: string;
  visibility: CanvasVisibility;
  write_access: CanvasVisibility;
  visibility_member_ids: number[];
  write_member_ids: number[];
}

export interface CanvasFolder {
  id: number;
  name: string;
  parent: number | null;
  order: number;
  created_at: string;
  canvases: Canvas[];
  children: CanvasFolder[];
  visibility: CanvasVisibility;
  write_access: CanvasVisibility;
  visibility_member_ids: number[];
  write_member_ids: number[];
}

export interface Project {
  id: number;
  name: string;
  description: string;
  color: string;
  order: number;
  created_at: string;
  updated_at: string;
  folders: CanvasFolder[];
  visibility: CanvasVisibility;
  write_access: CanvasVisibility;
  visibility_member_ids: number[];
  write_member_ids: number[];
}
