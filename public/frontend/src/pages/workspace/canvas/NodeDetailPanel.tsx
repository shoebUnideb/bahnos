import { useState, useEffect, useRef, useCallback, useLayoutEffect } from 'react';
import {
  X, Trash2, Link, Unlink, Bold, Italic, Heading2, List, Code,
  Clock, Plus, ChevronRight, ChevronDown, Lock, Unlock, PlusSquare, Check,
  Paperclip, Copy, CornerDownRight, AtSign, Pencil, MoreHorizontal, Smile,
  FileText, Link2, StickyNote, ExternalLink, Share2,
} from 'lucide-react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import type { WorkspaceNode, NodeStatus, NodePriority, NodeType, NodeActivity, NodeComment, NodeChecklistItem, CanvasLabel, NodeWatcher, NodeTimeLog, NodeAttachment, NodeLink, NodeLinkRelation, NodeLinkedResource, NodeStatusDef } from '../../../types/canvas';
import type { WorkspaceTask } from '../../../types';
import { nodesApi } from '../../../api/nodes';
import { workspacesApi } from '../../../api/workspaces';
import apiClient from '../../../api/apiClient';
import { useAuth } from '../../../context/AuthContext';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { ShareNodeModal } from './ShareNodeModal';

function statusFor(val: string, statuses: NodeStatusDef[]): NodeStatusDef {
  return statuses.find(s => s.slug === val) ?? { id: 0, slug: val, name: val, color: '#6B7280', category: 'todo', order: 0, is_default: false, canvas: null };
}

const PRIORITY_OPTS: { value: NodePriority; label: string }[] = [
  { value: 'low',      label: 'Low'      },
  { value: 'medium',   label: 'Medium'   },
  { value: 'high',     label: 'High'     },
  { value: 'critical', label: 'Critical' },
];

const TYPE_OPTS: { value: NodeType; label: string }[] = [
  { value: 'task',        label: 'Task'        },
  { value: 'experiment',  label: 'Experiment'  },
  { value: 'milestone',   label: 'Milestone'   },
  { value: 'deliverable', label: 'Deliverable' },
  { value: 'meeting',     label: 'Meeting'     },
  { value: 'note',        label: 'Note'        },
];

const ACTION_LABEL: Record<string, string> = {
  created:  'created this node',
  updated:  'updated',
  deleted:  'deleted this node',
  status:   'changed status',
  assignee: 'changed assignee',
  linked:   'linked a task',
  unlinked: 'unlinked task',
};

const LABEL_COLORS: { value: string; bg: string; text: string; ring: string }[] = [
  { value: 'gray',   bg: 'bg-gray-100',   text: 'text-gray-600',   ring: 'ring-gray-300'   },
  { value: 'red',    bg: 'bg-red-100',    text: 'text-red-600',    ring: 'ring-red-300'    },
  { value: 'orange', bg: 'bg-orange-100', text: 'text-orange-600', ring: 'ring-orange-300' },
  { value: 'yellow', bg: 'bg-yellow-100', text: 'text-yellow-700', ring: 'ring-yellow-300' },
  { value: 'green',  bg: 'bg-green-100',  text: 'text-green-600',  ring: 'ring-green-300'  },
  { value: 'blue',   bg: 'bg-blue-100',   text: 'text-blue-600',   ring: 'ring-blue-300'   },
  { value: 'purple', bg: 'bg-purple-100', text: 'text-purple-600', ring: 'ring-purple-300' },
  { value: 'pink',   bg: 'bg-pink-100',   text: 'text-pink-600',   ring: 'ring-pink-300'   },
];

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

interface Member { id: number; full_name: string; avatar?: string | null; }

interface Props {
  node: WorkspaceNode;
  nodes: WorkspaceNode[];
  workspaceId: number;
  members: Member[];
  tasks: WorkspaceTask[];
  workspaceLabels: CanvasLabel[];
  statuses: NodeStatusDef[];
  canEditFields: boolean;
  canChangeStatus: boolean;
  canDelete: boolean;
  canLinkTask: boolean;
  canAddChild: boolean;
  canSetNodePermission: boolean;
  canvasPermissionMode: 'open' | 'restricted';
  onClose: () => void;
  onUpdate: (changes: Partial<WorkspaceNode>) => void;
  onDelete: () => void;
  onLinkTask: (taskId: number) => void;
  onUnlinkTask: () => void;
  onAddLabel: (labelId: number) => void;
  onRemoveLabel: (labelId: number) => void;
  onCreateLabel: (name: string, color: string) => void;
  onSelectNode: (node: WorkspaceNode) => void;
  onCreateChild: (parentId: number) => void;
  originRect?: DOMRect | null;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 py-[7px]">
      <span className="text-[12px] text-gray-400 w-[88px] shrink-0">{label}</span>
      <div className="flex-1 min-w-0 text-[12.5px] text-gray-700">{children}</div>
    </div>
  );
}

type ActivityTab = 'comments' | 'activity';

// ── Module-level FmtBtn ──────────────────────────────────────────────────────

function FmtBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onMouseDown={e => { e.preventDefault(); onClick(); }}
      className={['p-1.5 rounded-lg transition-colors', active ? 'bg-gray-200 text-gray-900' : 'text-gray-400 hover:text-gray-700 hover:bg-gray-100'].join(' ')}>
      {children}
    </button>
  );
}

// ── CommentEditor ────────────────────────────────────────────────────────────

function CommentEditor({
  members,
  onSubmit,
  onCancel,
  placeholder = 'Add a comment…',
  compact = false,
  collapsible = false,
  autoFocus = false,
}: {
  members: Member[];
  onSubmit: (html: string) => void;
  onCancel?: () => void;
  placeholder?: string;
  compact?: boolean;
  collapsible?: boolean;
  autoFocus?: boolean;
}) {
  const [expanded, setExpanded] = useState(!collapsible);
  const [editorEmpty, setEditorEmpty] = useState(true);
  const submitRef = useRef<() => void>(() => {});

  const commentEditor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder }),
    ],
    editorProps: {
      attributes: {
        class: `tiptap outline-none text-[13px] text-gray-700 leading-relaxed px-3 ${compact ? 'py-2 min-h-[36px]' : 'py-3 min-h-[64px]'}`,
      },
      handleKeyDown: (_view, event) => {
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          submitRef.current();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      setEditorEmpty(editor.isEmpty);
    },
  });

  // Focus when expanded state turns true (collapsible flow)
  useEffect(() => {
    if (expanded) setTimeout(() => commentEditor?.commands.focus(), 30);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded]);

  // Auto-focus on mount when requested (reply editors)
  useEffect(() => {
    if (autoFocus) setTimeout(() => commentEditor?.commands.focus(), 30);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = () => {
    if (!commentEditor || commentEditor.isEmpty) return;
    const html = commentEditor.getHTML();
    onSubmit(html);
    commentEditor.commands.clearContent(true);
    setEditorEmpty(true);
    if (collapsible) setExpanded(false);
    else commentEditor.commands.focus();
  };

  submitRef.current = handleSubmit;

  const handleCancel = () => {
    commentEditor?.commands.clearContent(true);
    onCancel?.();
    if (collapsible) setExpanded(false);
  };

  const insertMentionFromChip = (member: Member) => {
    commentEditor?.commands.insertContent(`@${member.full_name} `);
    commentEditor?.commands.focus();
  };

  return (
    <div>
      {/* Collapsed placeholder — shown when collapsible and not yet expanded */}
      <div
        className={[
          'cursor-text border border-gray-200 rounded-xl px-3 py-2.5 text-[13px] text-gray-400 hover:border-gray-300 hover:bg-gray-50/30 transition-all select-none',
          !expanded ? '' : 'hidden',
        ].join(' ')}
        onClick={() => setExpanded(true)}
      >
        {placeholder}
      </div>

      {/* Full editor — always in DOM so TipTap state is preserved, hidden when collapsed */}
      <div className={[
        'border border-gray-200 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-primary-100 focus-within:border-primary-300 transition-all bg-white',
        expanded ? '' : 'hidden',
      ].join(' ')}>
        {/* Format toolbar */}
        <div className="flex items-center gap-0.5 px-2 py-1.5 border-b border-gray-100 bg-gray-50/60">
          <FmtBtn active={commentEditor?.isActive('bold') ?? false}
            onClick={() => commentEditor?.chain().focus().toggleBold().run()}>
            <Bold size={12} />
          </FmtBtn>
          <FmtBtn active={commentEditor?.isActive('italic') ?? false}
            onClick={() => commentEditor?.chain().focus().toggleItalic().run()}>
            <Italic size={12} />
          </FmtBtn>
          <FmtBtn active={commentEditor?.isActive('code') ?? false}
            onClick={() => commentEditor?.chain().focus().toggleCode().run()}>
            <Code size={12} />
          </FmtBtn>
          <FmtBtn active={commentEditor?.isActive('bulletList') ?? false}
            onClick={() => commentEditor?.chain().focus().toggleBulletList().run()}>
            <List size={12} />
          </FmtBtn>
        </div>
        {/* Editor */}
        <EditorContent editor={commentEditor} />
        {/* People chips for @mention — only in full (non-compact) mode */}
        {!compact && members.length > 0 && (
          <div className="flex items-center gap-1 px-2 pt-1 pb-1.5 border-t border-gray-100 flex-wrap min-h-[32px]">
            <AtSign size={10} className="text-gray-300 mr-0.5 shrink-0" />
            {members.slice(0, 6).map(m => (
              <button
                key={m.id}
                type="button"
                onMouseDown={e => { e.preventDefault(); insertMentionFromChip(m); }}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white hover:bg-primary-50 border border-gray-200 hover:border-primary-200 text-[10.5px] text-gray-600 hover:text-primary-700 transition-colors"
              >
                <span className="w-3.5 h-3.5 rounded-full bg-primary-100 flex items-center justify-center text-[8px] font-bold text-primary-700 shrink-0">
                  {m.full_name.charAt(0).toUpperCase()}
                </span>
                + {m.full_name.split(' ')[0]}
              </button>
            ))}
          </div>
        )}
        {/* Save / Cancel */}
        <div className="flex items-center gap-2 px-3 py-2 border-t border-gray-100 bg-gray-50/40">
          <button
            type="button"
            onMouseDown={e => { e.preventDefault(); handleSubmit(); }}
            disabled={editorEmpty}
            className="px-3 py-1.5 text-[12px] font-semibold bg-primary-600 hover:bg-primary-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
          >
            Save
          </button>
          <button
            type="button"
            onMouseDown={e => { e.preventDefault(); handleCancel(); }}
            className="px-3 py-1.5 text-[12px] text-gray-500 hover:text-gray-800 transition-colors"
          >
            Cancel
          </button>
          {!compact && (
            <span className="ml-auto text-[10.5px] text-gray-300">⌘↵ to submit</span>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Helper to render comment body (HTML or plain text) ────────────────────────

function CommentBody({ body, className = '' }: { body: string; className?: string }) {
  if (body.trim().startsWith('<')) {
    return (
      <div
        className={`${className} [&_strong]:font-bold [&_em]:italic [&_code]:bg-gray-100 [&_code]:px-1 [&_code]:rounded [&_code]:font-mono [&_code]:text-[12px] [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_p:not(:last-child)]:mb-1`}
        dangerouslySetInnerHTML={{ __html: body }}
      />
    );
  }
  return <p className={`${className} whitespace-pre-wrap break-words`}>{body}</p>;
}

// ── Emoji set for reactions ───────────────────────────────────────────────────

const EMOJI_SET = ['👍', '❤️', '😂', '😮', '😢', '🎉', '🙌', '🔥'];

// ── Inline editor for editing an existing comment ────────────────────────────

function CommentEditEditor({
  initialBody,
  onSave,
  onCancel,
}: {
  initialBody: string;
  onSave: (html: string) => void;
  onCancel: () => void;
}) {
  const [editorEmpty, setEditorEmpty] = useState(false);
  const submitRef = useRef<() => void>(() => {});

  const editEditor = useEditor({
    extensions: [StarterKit, Placeholder.configure({ placeholder: 'Edit comment…' })],
    content: initialBody,
    editorProps: {
      attributes: { class: 'tiptap outline-none text-[13px] text-gray-700 leading-relaxed px-3 py-2.5 min-h-[60px]' },
      handleKeyDown: (_view, event) => {
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { submitRef.current(); return true; }
        if (event.key === 'Escape') { onCancel(); return true; }
        return false;
      },
    },
    onUpdate: ({ editor }) => setEditorEmpty(editor.isEmpty),
  });

  useEffect(() => {
    setTimeout(() => editEditor?.commands.focus('end'), 30);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = () => {
    if (!editEditor || editEditor.isEmpty) return;
    onSave(editEditor.getHTML());
  };
  submitRef.current = handleSave;

  return (
    <div className="border border-primary-300 rounded-xl overflow-hidden ring-2 ring-primary-100 bg-white mt-1">
      <div className="flex items-center gap-0.5 px-2 py-1.5 border-b border-gray-100 bg-gray-50/60">
        <FmtBtn active={editEditor?.isActive('bold') ?? false} onClick={() => editEditor?.chain().focus().toggleBold().run()}><Bold size={12} /></FmtBtn>
        <FmtBtn active={editEditor?.isActive('italic') ?? false} onClick={() => editEditor?.chain().focus().toggleItalic().run()}><Italic size={12} /></FmtBtn>
        <FmtBtn active={editEditor?.isActive('code') ?? false} onClick={() => editEditor?.chain().focus().toggleCode().run()}><Code size={12} /></FmtBtn>
        <FmtBtn active={editEditor?.isActive('bulletList') ?? false} onClick={() => editEditor?.chain().focus().toggleBulletList().run()}><List size={12} /></FmtBtn>
      </div>
      <EditorContent editor={editEditor} />
      <div className="flex items-center gap-2 px-3 py-2 border-t border-gray-100 bg-gray-50/40">
        <button
          type="button"
          onMouseDown={e => { e.preventDefault(); handleSave(); }}
          disabled={editorEmpty}
          className="px-3 py-1.5 text-[12px] font-semibold bg-primary-600 hover:bg-primary-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
        >
          Save edit
        </button>
        <button
          type="button"
          onMouseDown={e => { e.preventDefault(); onCancel(); }}
          className="px-3 py-1.5 text-[12px] text-gray-500 hover:text-gray-800 transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

// ── NodeDetailPanel ───────────────────────────────────────────────────────────

export function NodeDetailPanel({
  node, nodes, workspaceId, members, tasks, workspaceLabels, statuses,
  canEditFields, canChangeStatus, canDelete, canLinkTask, canAddChild,
  canSetNodePermission, canvasPermissionMode,
  onClose, onUpdate, onDelete, onLinkTask, onUnlinkTask,
  onAddLabel, onRemoveLabel, onCreateLabel,
  onSelectNode, onCreateChild, originRect,
}: Props) {
  const { user } = useAuth();
  const { isOwner, isMentor, workspace } = useWorkspace();

  const children   = nodes.filter(n => n.parent === node.id);
  const parentNode = node.parent != null ? nodes.find(n => n.id === node.parent) ?? null : null;
  const isOverdue  = node.status !== 'done' && !!node.due_date && new Date(node.due_date) < new Date();
  const currentUserAvatar = members.find(m => m.id === user?.id)?.avatar ?? null;

  // Title explicit-save state
  const [titleDraft,       setTitleDraft]       = useState(node.title);
  const [titleEditing,     setTitleEditing]     = useState(false);

  // Description explicit-save state
  const [descDirty,        setDescDirty]        = useState(false);
  const [descDraftHtml,    setDescDraftHtml]    = useState(node.description || '');

  // Discard-changes confirmation dialog
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const [activityTab,     setActivityTab]     = useState<ActivityTab>('comments');
  const [statusMenuOpen,  setStatusMenuOpen]  = useState(false);
  const [showTaskPicker,  setShowTaskPicker]  = useState(false);
  const [taskSearch,      setTaskSearch]      = useState('');
  const [activity,        setActivity]        = useState<NodeActivity[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [comments,        setComments]        = useState<NodeComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [replyingTo,      setReplyingTo]      = useState<number | null>(null);
  const [editingCommentId,   setEditingCommentId]   = useState<number | null>(null);
  const [deletingCommentId,  setDeletingCommentId]  = useState<{ id: number; isReply: boolean; parentId?: number } | null>(null);
  const [pendingAssignee,    setPendingAssignee]    = useState<{ id: number | null; name: string } | null>(null);
  const [showDeleteNodeConfirm, setShowDeleteNodeConfirm] = useState(false);
  const [pendingDeleteAttachment, setPendingDeleteAttachment] = useState<{ id: number; name: string } | null>(null);
  const [pendingUnlinkResource,   setPendingUnlinkResource]   = useState<{ id: number; title: string } | null>(null);
  const [emojiPickerFor,     setEmojiPickerFor]     = useState<number | null>(null);
  const [moreMenuFor,        setMoreMenuFor]         = useState<number | null>(null);
  const emojiPickerRef  = useRef<HTMLDivElement>(null);
  const moreMenuRef     = useRef<HTMLDivElement>(null);
  const [creatingTask,    setCreatingTask]    = useState(false);

  // Checklist state
  const [checklist,        setChecklist]        = useState<NodeChecklistItem[]>([]);
  const [checklistLoading, setChecklistLoading] = useState(false);
  const [newCheckItem,     setNewCheckItem]     = useState('');
  const [addingCheckItem,  setAddingCheckItem]  = useState(false);

  // Label picker state
  const [labelPickerOpen,  setLabelPickerOpen]  = useState(false);
  const [newLabelName,     setNewLabelName]     = useState('');
  const [newLabelColor,    setNewLabelColor]    = useState('blue');
  const labelPickerRef     = useRef<HTMLDivElement>(null);

  // Watcher state
  const [watchers,        setWatchers]        = useState<NodeWatcher[]>([]);
  const [watchersLoading, setWatchersLoading] = useState(false);
  const isWatching = watchers.some(w => w.user_id === user?.id);

  // Time tracking state
  const [timeLogs,       setTimeLogs]       = useState<NodeTimeLog[]>([]);
  const [timeLogsLoading,setTimeLogsLoading]= useState(false);
  const [logHours,       setLogHours]       = useState('');
  const [logNote,        setLogNote]        = useState('');
  const [showLogForm,    setShowLogForm]    = useState(false);

  // Attachment state
  const [attachments,        setAttachments]        = useState<NodeAttachment[]>([]);
  const [attachmentsLoading, setAttachmentsLoading] = useState(false);
  const [uploading,          setUploading]          = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Linked nodes state
  const [nodeLinks,       setNodeLinks]       = useState<{ outgoing: NodeLink[]; incoming: NodeLink[] }>({ outgoing: [], incoming: [] });
  const [nodeLinksLoading,setNodeLinksLoading]= useState(false);

  const [linkedResources,        setLinkedResources]        = useState<NodeLinkedResource[]>([]);
  const [linkedResourcesLoading, setLinkedResourcesLoading] = useState(false);
  const [showResourcePicker,     setShowResourcePicker]     = useState(false);
  const [allResources,           setAllResources]           = useState<NodeLinkedResource[]>([]);
  const [resourcePickerSearch,   setResourcePickerSearch]   = useState('');
  const [noteModalResource,      setNoteModalResource]      = useState<NodeLinkedResource | null>(null);
  const [linkPickerOpen,  setLinkPickerOpen]  = useState(false);
  const [linkRelation,    setLinkRelation]    = useState<NodeLinkRelation>('relates_to');
  const [linkSearch,      setLinkSearch]      = useState('');
  const linkPickerRef = useRef<HTMLDivElement>(null);

  // Copy-link state
  const [copiedLink, setCopiedLink] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);

  const titleInputRef   = useRef<HTMLInputElement>(null);
  const statusMenuRef   = useRef<HTMLDivElement>(null);

  const hasUnsaved = titleEditing || descDirty;

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder: 'Add a description…' }),
    ],
    content: node.description || '',
    editable: canEditFields,
    editorProps: { attributes: { class: 'tiptap outline-none min-h-[80px] text-[13px] text-gray-700 leading-relaxed' } },
    onUpdate: ({ editor }) => {
      const html = editor.isEmpty ? '' : editor.getHTML();
      setDescDraftHtml(html);
      setDescDirty(html !== (node.description || ''));
    },
  });

  // Reset everything when switching nodes
  useEffect(() => {
    setTitleDraft(node.title);
    setTitleEditing(false);
    setDescDirty(false);
    setDescDraftHtml(node.description || '');
    setActivityTab('comments');
    setShowTaskPicker(false);
    setTaskSearch('');
    setActivity([]);
    setComments([]);
    setReplyingTo(null);
    setEditingCommentId(null);
    setDeletingCommentId(null);
    setEmojiPickerFor(null);
    setMoreMenuFor(null);
    setStatusMenuOpen(false);
    setShowDiscardConfirm(false);
    setChecklist([]);
    setNewCheckItem('');
    setAddingCheckItem(false);
    setLabelPickerOpen(false);
    setNewLabelName('');
    setWatchers([]);
    setTimeLogs([]);
    setLogHours('');
    setLogNote('');
    setShowLogForm(false);
    setAttachments([]);
    setNodeLinks({ outgoing: [], incoming: [] });
    setLinkPickerOpen(false);
    setLinkSearch('');
    setCopiedLink(false);
    setLinkedResources([]);
    setShowResourcePicker(false);
    setResourcePickerSearch('');
    setNoteModalResource(null);
    if (editor) {
      editor.commands.setContent(node.description || '', false);
      editor.setEditable(canEditFields);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node.id]);

  useEffect(() => { editor?.setEditable(canEditFields); }, [canEditFields, editor]);

  useEffect(() => {
    if (activityTab === 'activity' && activity.length === 0 && !activityLoading) {
      setActivityLoading(true);
      nodesApi.getActivity(node.canvas, node.id).then(setActivity).catch(() => {}).finally(() => setActivityLoading(false));
    }
    if (activityTab === 'comments' && comments.length === 0 && !commentsLoading) {
      setCommentsLoading(true);
      nodesApi.getComments(node.canvas, node.id).then(setComments).catch(() => {}).finally(() => setCommentsLoading(false));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityTab, node.id]);

  // Load checklist on node open
  useEffect(() => {
    setChecklistLoading(true);
    nodesApi.getChecklist(node.canvas, node.id).then(setChecklist).catch(() => {}).finally(() => setChecklistLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node.id]);

  // Load watchers on node open
  useEffect(() => {
    setWatchersLoading(true);
    nodesApi.getWatchers(node.canvas, node.id).then(setWatchers).catch(() => {}).finally(() => setWatchersLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node.id]);

  // Load time logs on node open
  useEffect(() => {
    setTimeLogsLoading(true);
    nodesApi.getTimeLogs(node.canvas, node.id).then(setTimeLogs).catch(() => {}).finally(() => setTimeLogsLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node.id]);

  // Load attachments on node open
  useEffect(() => {
    setAttachmentsLoading(true);
    nodesApi.getAttachments(node.canvas, node.id).then(setAttachments).catch(() => {}).finally(() => setAttachmentsLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node.id]);

  // Load linked nodes on node open
  useEffect(() => {
    setNodeLinksLoading(true);
    nodesApi.getLinks(node.canvas, node.id).then(setNodeLinks).catch(() => {}).finally(() => setNodeLinksLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node.id]);

  // Load linked resources on node open
  useEffect(() => {
    setLinkedResourcesLoading(true);
    nodesApi.getLinkedResources(node.canvas, node.id).then(setLinkedResources).catch(() => {}).finally(() => setLinkedResourcesLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node.id]);

  useEffect(() => {
    if (!statusMenuOpen) return;
    const handler = (e: MouseEvent) => {
      if (!statusMenuRef.current?.contains(e.target as Node)) setStatusMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [statusMenuOpen]);

  useEffect(() => {
    if (!labelPickerOpen) return;
    const handler = (e: MouseEvent) => {
      if (!labelPickerRef.current?.contains(e.target as Node)) setLabelPickerOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [labelPickerOpen]);

  useEffect(() => {
    if (!linkPickerOpen) return;
    const handler = (e: MouseEvent) => {
      if (!linkPickerRef.current?.contains(e.target as Node)) setLinkPickerOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [linkPickerOpen]);

  useEffect(() => {
    if (emojiPickerFor === null && moreMenuFor === null) return;
    const handler = (e: MouseEvent) => {
      if (!emojiPickerRef.current?.contains(e.target as Node)) setEmojiPickerFor(null);
      if (!moreMenuRef.current?.contains(e.target as Node)) setMoreMenuFor(null);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [emojiPickerFor, moreMenuFor]);

  // Escape: if unsaved, show confirm; otherwise close
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (hasUnsaved) setShowDiscardConfirm(true);
        else onClose();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [hasUnsaved, onClose]);

  // ── Title handlers ───────────────────────────────────────────────────────────

  const startTitleEdit = () => {
    if (!canEditFields) return;
    setTitleEditing(true);
    setTimeout(() => titleInputRef.current?.select(), 0);
  };

  const saveTitleEdit = () => {
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== node.title) onUpdate({ title: trimmed });
    else setTitleDraft(node.title);
    setTitleEditing(false);
  };

  const cancelTitleEdit = () => {
    setTitleDraft(node.title);
    setTitleEditing(false);
  };

  // ── Description handlers ─────────────────────────────────────────────────────

  const saveDesc = () => {
    onUpdate({ description: descDraftHtml });
    setDescDirty(false);
  };

  const cancelDesc = () => {
    editor?.commands.setContent(node.description || '', false);
    setDescDraftHtml(node.description || '');
    setDescDirty(false);
  };

  // ── Close with unsaved-changes check ────────────────────────────────────────

  const handleClose = useCallback(() => {
    if (hasUnsaved) setShowDiscardConfirm(true);
    else onClose();
  }, [hasUnsaved, onClose]);

  const confirmDiscard = () => {
    setShowDiscardConfirm(false);
    onClose();
  };

  // ── Card-expand animation ────────────────────────────────────────────────────

  const modalRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = modalRef.current;
    if (!el) return;
    if (originRect) {
      const mr = el.getBoundingClientRect();
      const cx = originRect.left + originRect.width / 2;
      const cy = originRect.top + originRect.height / 2;
      const mx = mr.left + mr.width / 2;
      const my = mr.top + mr.height / 2;
      const tx = cx - mx;
      const ty = cy - my;
      const sx = Math.max(0.04, originRect.width / mr.width);
      const sy = Math.max(0.04, originRect.height / mr.height);
      el.style.transition = 'none';
      el.style.transform = `translate(${tx}px,${ty}px) scale(${sx},${sy})`;
      el.style.opacity = '0';
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.transition = 'transform 380ms cubic-bezier(0.22,1,0.36,1), opacity 220ms ease';
        el.style.transform = 'translate(0,0) scale(1,1)';
        el.style.opacity = '1';
      }));
    } else {
      el.style.transition = 'none';
      el.style.transform = 'scale(0.96)';
      el.style.opacity = '0';
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.transition = 'transform 220ms cubic-bezier(0.22,1,0.36,1), opacity 180ms ease';
        el.style.transform = 'scale(1)';
        el.style.opacity = '1';
      }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Other handlers ───────────────────────────────────────────────────────────

  const handleCreateTask = async () => {
    if (creatingTask) return;
    setCreatingTask(true);
    try {
      await apiClient.initCsrf();
      const newTask = await workspacesApi.createTask(workspaceId, {
        title: node.title,
        description: node.description ? node.description.replace(/<[^>]+>/g, '') : '',
        due_date: node.due_date,
      });
      onLinkTask(newTask.id);
    } catch { /* ignore */ } finally { setCreatingTask(false); }
  };

  const handleSubmitComment = async (html: string, parentId?: number) => {
    try {
      const created = await nodesApi.createComment(node.canvas, node.id, html, parentId);
      if (parentId !== undefined) {
        setComments(prev => prev.map(c => c.id === parentId
          ? { ...c, replies: [...(c.replies ?? []), created] }
          : c
        ));
        setReplyingTo(null);
      } else {
        setComments(prev => [...prev, created]);
      }
    } catch { /* ignore */ }
  };

  const handleDeleteComment = async (commentId: number) => {
    await nodesApi.deleteComment(node.canvas, node.id, commentId).catch(() => {});
    setComments(prev => prev.filter(c => c.id !== commentId));
  };

  const handleDeleteReply = async (commentId: number, replyId: number) => {
    await nodesApi.deleteComment(node.canvas, node.id, replyId).catch(() => {});
    setComments(prev => prev.map(c => c.id === commentId
      ? { ...c, replies: (c.replies ?? []).filter(r => r.id !== replyId) }
      : c
    ));
  };

  const handleEditComment = async (commentId: number, html: string, isReply: boolean, parentId?: number) => {
    const updated = await nodesApi.updateComment(node.canvas, node.id, commentId, html).catch(() => null);
    if (!updated) return;
    setEditingCommentId(null);
    if (isReply && parentId !== undefined) {
      setComments(prev => prev.map(c => c.id === parentId
        ? { ...c, replies: (c.replies ?? []).map(r => r.id === commentId ? updated : r) }
        : c
      ));
    } else {
      setComments(prev => prev.map(c => c.id === commentId ? { ...updated, replies: c.replies } : c));
    }
  };

  const handleToggleReaction = async (commentId: number, emoji: string, isReply: boolean, parentId?: number) => {
    const updated = await nodesApi.toggleReaction(node.canvas, node.id, commentId, emoji).catch(() => null);
    if (!updated) return;
    setEmojiPickerFor(null);
    if (isReply && parentId !== undefined) {
      setComments(prev => prev.map(c => c.id === parentId
        ? { ...c, replies: (c.replies ?? []).map(r => r.id === commentId ? { ...r, reactions: updated.reactions } : r) }
        : c
      ));
    } else {
      setComments(prev => prev.map(c => c.id === commentId ? { ...c, reactions: updated.reactions } : c));
    }
  };

  const handleCopyComment = (body: string) => {
    const text = body.trim().startsWith('<')
      ? body.replace(/<[^>]+>/g, '').trim()
      : body;
    navigator.clipboard.writeText(text).catch(() => {});
    setMoreMenuFor(null);
  };

  const confirmDeleteComment = async () => {
    if (!deletingCommentId) return;
    const { id, isReply, parentId } = deletingCommentId;
    if (isReply && parentId !== undefined) {
      await handleDeleteReply(parentId, id);
    } else {
      await handleDeleteComment(id);
    }
    setDeletingCommentId(null);
  };

  // ── Checklist handlers ───────────────────────────────────────────────────────

  const handleAddChecklistItem = async () => {
    const text = newCheckItem.trim();
    if (!text || addingCheckItem) return;
    setAddingCheckItem(true);
    try {
      const item = await nodesApi.createChecklistItem(node.canvas, node.id, text);
      setChecklist(prev => [...prev, item]);
      setNewCheckItem('');
    } catch { /* ignore */ } finally { setAddingCheckItem(false); }
  };

  const handleToggleChecklistItem = async (item: NodeChecklistItem) => {
    const updated = await nodesApi.updateChecklistItem(node.canvas, node.id, item.id, { is_done: !item.is_done }).catch(() => null);
    if (updated) setChecklist(prev => prev.map(i => i.id === item.id ? updated : i));
  };

  const handleDeleteChecklistItem = async (itemId: number) => {
    await nodesApi.deleteChecklistItem(node.canvas, node.id, itemId).catch(() => {});
    setChecklist(prev => prev.filter(i => i.id !== itemId));
  };

  // ── Watcher handlers ─────────────────────────────────────────────────────────

  const handleToggleWatch = async () => {
    if (isWatching) {
      await nodesApi.unwatchNode(node.canvas, node.id).catch(() => {});
      setWatchers(prev => prev.filter(w => w.user_id !== user?.id));
    } else {
      const watcher = await nodesApi.watchNode(node.canvas, node.id).catch(() => null);
      if (watcher) setWatchers(prev => [...prev, watcher]);
    }
  };

  // ── Time log handlers ────────────────────────────────────────────────────────

  const handleLogTime = async () => {
    const h = parseFloat(logHours);
    if (!h || h <= 0) return;
    const log = await nodesApi.logTime(node.canvas, node.id, h, logNote).catch(() => null);
    if (log) {
      setTimeLogs(prev => [log, ...prev]);
      setLogHours('');
      setLogNote('');
      setShowLogForm(false);
    }
  };

  const handleDeleteTimeLog = async (logId: number) => {
    await nodesApi.deleteTimeLog(node.canvas, node.id, logId).catch(() => {});
    setTimeLogs(prev => prev.filter(l => l.id !== logId));
  };

  // ── Attachment handlers ──────────────────────────────────────────────────────

  const handleUploadAttachment = async (file: File) => {
    if (uploading) return;
    setUploading(true);
    try {
      const attachment = await nodesApi.uploadAttachment(node.canvas, node.id, file);
      setAttachments(prev => [attachment, ...prev]);
    } catch { /* ignore */ } finally { setUploading(false); }
  };

  const handleDeleteAttachment = async (attachmentId: number) => {
    await nodesApi.deleteAttachment(node.canvas, node.id, attachmentId).catch(() => {});
    setAttachments(prev => prev.filter(a => a.id !== attachmentId));
  };

  // ── Node link handlers ───────────────────────────────────────────────────────

  const handleCopyLink = () => {
    const url = `${window.location.origin}/workspaces/${workspaceId}/canvas?node=${node.id}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }).catch(() => {});
  };

  const handleCreateLink = async (targetNode: WorkspaceNode) => {
    const link = await nodesApi.createLink(node.canvas, node.id, targetNode.id, linkRelation).catch(() => null);
    if (link) {
      setNodeLinks(prev => ({ ...prev, outgoing: [...prev.outgoing, link] }));
      setLinkPickerOpen(false);
      setLinkSearch('');
    }
  };

  const handleDeleteLink = async (linkId: number, direction: 'outgoing' | 'incoming') => {
    await nodesApi.deleteLink(node.canvas, node.id, linkId).catch(() => {});
    setNodeLinks(prev => ({
      outgoing: direction === 'outgoing' ? prev.outgoing.filter(l => l.id !== linkId) : prev.outgoing,
      incoming: direction === 'incoming' ? prev.incoming.filter(l => l.id !== linkId) : prev.incoming,
    }));
  };

  const handleLinkResource = async (resource: NodeLinkedResource) => {
    const added = await nodesApi.linkResource(node.canvas, node.id, resource.id).catch(() => null);
    if (added) setLinkedResources(prev => [...prev, added]);
  };

  const handleUnlinkResource = async (resourceId: number) => {
    await nodesApi.unlinkResource(node.canvas, node.id, resourceId).catch(() => {});
    setLinkedResources(prev => prev.filter(r => r.id !== resourceId));
  };

  const openResourcePicker = async () => {
    if (allResources.length === 0) {
      const res = await workspacesApi.getResources(workspaceId).catch(() => [] as NodeLinkedResource[]);
      setAllResources(res as unknown as NodeLinkedResource[]);
    }
    setShowResourcePicker(true);
    setResourcePickerSearch('');
  };


  const handleDelete = useCallback(() => {
    onDelete();
    onClose();
  }, [onDelete, onClose]);

  const filteredTasks = tasks.filter(t => t.title.toLowerCase().includes(taskSearch.toLowerCase()));

  const currentStatus = statusFor(node.status, statuses);

  return (
    <>
    {/* Backdrop */}
    <div
      className="animate-fade-in fixed inset-0 z-50 bg-black/40 flex items-center justify-center py-[5vh]"
      style={{ paddingLeft: 'calc(var(--ws-sidebar-w, 204px) + 3vw)', paddingRight: '3vw' }}
      onClick={handleClose}
    >
      {/* Modal */}
      <div
        ref={modalRef}
        className="bg-white rounded-xl shadow-2xl w-full max-w-[1325px] flex flex-col"
        style={{ height: 'calc(100dvh - 10vh)', maxHeight: '920px', minHeight: '500px' }}
        onClick={e => e.stopPropagation()}
      >
        {/* ── Header ── */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-2.5 shrink-0">
          <div className="flex items-center gap-2 min-w-0 overflow-hidden text-[12.5px]">
            {parentNode ? (
              <>
                <button
                  onClick={() => onSelectNode(parentNode)}
                  className="text-primary-600 hover:text-primary-800 hover:underline truncate max-w-[200px]"
                  title={parentNode.title}
                >
                  {parentNode.title}
                </button>
                <ChevronRight size={11} className="text-gray-300 shrink-0" />
              </>
            ) : null}
            <span className="font-mono text-[12px] text-gray-400 shrink-0">
              #{String(node.id).padStart(3, '0')}
            </span>
            {isOverdue && (
              <span className="text-[10.5px] font-semibold bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full shrink-0">
                Overdue
              </span>
            )}
            {hasUnsaved && (
              <span className="text-[11px] text-amber-500 font-medium ml-1">• Unsaved changes</span>
            )}
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={() => setShowShareModal(true)}
              className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              title="Share ticket to chat"
            >
              <Share2 size={14} />
            </button>
            <button
              onClick={handleCopyLink}
              className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              title="Copy link to node"
            >
              {copiedLink ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
            </button>
            {canDelete && (
              <button onClick={() => setShowDeleteNodeConfirm(true)}
                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                title="Delete node">
                <Trash2 size={14} />
              </button>
            )}
            <button onClick={handleClose}
              className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
              <X size={15} />
            </button>
          </div>
        </div>

        {/* ── Body ── */}
        <div className="flex flex-col md:flex-row flex-1 min-h-0 overflow-hidden">

          {/* ── LEFT COLUMN ── */}
          <div className="flex-[4] overflow-y-auto scrollbar-none px-4 py-5 sm:px-8 sm:py-6 min-w-0">

            {/* Title — click to edit, explicit save/cancel */}
            <div className="mb-5">
              {titleEditing && canEditFields ? (
                <>
                  <input
                    ref={titleInputRef}
                    autoFocus
                    value={titleDraft}
                    onChange={e => setTitleDraft(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') { e.preventDefault(); saveTitleEdit(); }
                      if (e.key === 'Escape') cancelTitleEdit();
                    }}
                    className="w-full text-[20px] font-bold text-gray-900 outline-none border border-primary-300 bg-gray-50 rounded-lg px-2 py-1 -mx-2 leading-tight focus:ring-2 focus:ring-primary-200"
                  />
                  <div className="flex items-center gap-2 mt-2">
                    <button
                      onClick={saveTitleEdit}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-[12px] font-semibold rounded-lg transition-colors"
                    >
                      <Check size={12} /> Save
                    </button>
                    <button
                      onClick={cancelTitleEdit}
                      className="px-3 py-1.5 text-[12px] text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <div
                  onClick={startTitleEdit}
                  className={[
                    'text-[20px] font-bold text-gray-900 px-2 py-1 -mx-2 rounded-lg leading-tight',
                    canEditFields ? 'cursor-text hover:bg-gray-50 transition-colors' : '',
                  ].join(' ')}
                  title={canEditFields ? 'Click to edit title' : undefined}
                >
                  {node.title || <span className="text-gray-300">Untitled</span>}
                </div>
              )}
            </div>

            {/* Description — edit with explicit save/cancel */}
            <div className="mb-6">
              <p className="text-[13.5px] font-semibold text-gray-800 mb-2">Description</p>
              {canEditFields && editor && (
                <div className="flex items-center gap-0.5 mb-1.5">
                  <FmtBtn active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}><Bold size={12} /></FmtBtn>
                  <FmtBtn active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic size={12} /></FmtBtn>
                  <FmtBtn active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 size={12} /></FmtBtn>
                  <FmtBtn active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}><List size={12} /></FmtBtn>
                  <FmtBtn active={editor.isActive('code')} onClick={() => editor.chain().focus().toggleCode().run()}><Code size={12} /></FmtBtn>
                </div>
              )}
              <div className={['border rounded-xl px-4 py-3 transition-colors',
                canEditFields ? 'border-gray-200 focus-within:border-primary-300 focus-within:ring-2 focus-within:ring-primary-100' : 'border-gray-100 bg-gray-50',
              ].join(' ')}>
                <EditorContent editor={editor} />
              </div>
              {descDirty && (
                <div className="flex items-center gap-2 mt-2">
                  <button
                    onClick={saveDesc}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-[12px] font-semibold rounded-lg transition-colors"
                  >
                    <Check size={12} /> Save
                  </button>
                  <button
                    onClick={cancelDesc}
                    className="px-3 py-1.5 text-[12px] text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {/* Checklist */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-[13.5px] font-semibold text-gray-800">
                  Checklist
                  {checklist.length > 0 && (
                    <span className="ml-2 text-[11px] font-normal text-gray-400">
                      {checklist.filter(i => i.is_done).length} / {checklist.length}
                    </span>
                  )}
                </p>
              </div>
              {checklist.length > 0 && (
                <>
                  <div className="w-full h-1.5 bg-gray-100 rounded-full mb-3 overflow-hidden">
                    <div
                      className="h-full bg-green-400 rounded-full transition-all"
                      style={{ width: `${Math.round((checklist.filter(i => i.is_done).length / checklist.length) * 100)}%` }}
                    />
                  </div>
                  <div className="space-y-1 mb-2">
                    {checklistLoading ? (
                      <p className="text-[12px] text-gray-400 py-1">Loading…</p>
                    ) : checklist.map(item => (
                      <div key={item.id} className="flex items-center gap-2 group py-0.5">
                        <button
                          onClick={() => handleToggleChecklistItem(item)}
                          className={[
                            'w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors',
                            item.is_done
                              ? 'bg-green-500 border-green-500 text-white'
                              : 'border-gray-300 hover:border-green-400',
                          ].join(' ')}
                        >
                          {item.is_done && <Check size={10} />}
                        </button>
                        <span className={['flex-1 text-[13px]', item.is_done ? 'line-through text-gray-400' : 'text-gray-700'].join(' ')}>
                          {item.text}
                        </span>
                        <button
                          onClick={() => handleDeleteChecklistItem(item.id)}
                          className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-400 transition-opacity"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
              {canEditFields && (
                <div className="flex items-center gap-2 mt-1">
                  <input
                    value={newCheckItem}
                    onChange={e => setNewCheckItem(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddChecklistItem(); } }}
                    placeholder="Add checklist item…"
                    className="flex-1 text-[12.5px] px-2.5 py-1.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary-300 text-gray-700 placeholder:text-gray-300"
                  />
                  <button
                    onClick={handleAddChecklistItem}
                    disabled={!newCheckItem.trim() || addingCheckItem}
                    className="px-2.5 py-1.5 text-[11.5px] font-medium bg-gray-100 hover:bg-gray-200 disabled:opacity-40 text-gray-600 rounded-lg transition-colors"
                  >
                    Add
                  </button>
                </div>
              )}
            </div>

            {/* Attachments */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-[13.5px] font-semibold text-gray-800">
                  Attachments{attachments.length > 0 ? ` (${attachments.length})` : ''}
                </p>
                {canEditFields && (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="px-3 py-1 text-[11.5px] font-medium bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {uploading ? 'Uploading…' : 'Attach file'}
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) handleUploadAttachment(file);
                  e.target.value = '';
                }}
              />
              {attachmentsLoading ? (
                <p className="text-[12px] text-gray-400 py-1">Loading…</p>
              ) : attachments.length === 0 ? (
                <p className="text-[12px] text-gray-400">No attachments yet</p>
              ) : (
                <div className="space-y-1.5">
                  {attachments.map(att => (
                    <div key={att.id} className="flex items-center gap-2.5 group bg-gray-50 rounded-lg px-3 py-2">
                      <Paperclip size={13} className="text-gray-400 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <a
                          href={att.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[12.5px] text-primary-700 hover:underline truncate block"
                        >
                          {att.name}
                        </a>
                        <p className="text-[10.5px] text-gray-400">
                          {formatSize(att.size)}{att.uploaded_by_name ? ` · ${att.uploaded_by_name}` : ''} · {timeAgo(att.uploaded_at)}
                        </p>
                      </div>
                      {canEditFields && (
                        <button
                          onClick={() => setPendingDeleteAttachment({ id: att.id, name: att.name })}
                          className="opacity-0 group-hover:opacity-100 p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-all shrink-0"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Child nodes */}
            <div className="mb-6">
              {(() => {
                const doneCount = children.filter(c => c.status === 'done').length;
                const pct = children.length > 0 ? Math.round((doneCount / children.length) * 100) : 0;
                return (
                  <>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[13.5px] font-semibold text-gray-800">
                        Child Nodes{children.length > 0 ? ` (${children.length})` : ''}
                      </p>
                      {children.length > 0 && (
                        <span className={[
                          'text-[11px] font-semibold px-1.5 py-0.5 rounded-full',
                          pct === 100 ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500',
                        ].join(' ')}>
                          {pct}%
                        </span>
                      )}
                    </div>
                    {children.length > 0 && (
                      <>
                        <div className="w-full h-1.5 bg-gray-100 rounded-full mb-3 overflow-hidden">
                          <div
                            className={['h-full rounded-full transition-all', pct === 100 ? 'bg-green-400' : 'bg-primary-400'].join(' ')}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="border border-gray-100 rounded-xl overflow-hidden mb-2.5">
                          {children.map((child, idx) => {
                            const s = statusFor(child.status, statuses);
                            return (
                              <button
                                key={child.id}
                                onClick={() => onSelectNode(child)}
                                className={[
                                  'w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 text-left transition-colors group',
                                  idx < children.length - 1 ? 'border-b border-gray-100' : '',
                                ].join(' ')}
                              >
                                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                                <span className="text-[12px] font-medium text-gray-500 w-20 shrink-0">{s.name}</span>
                                <span className="flex-1 text-[13px] text-gray-700 truncate group-hover:text-gray-900">{child.title}</span>
                                <span className="text-[11px] font-mono text-gray-400 shrink-0">#{child.id}</span>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </>
                );
              })()}
              {canAddChild && (
                <button
                  onClick={() => onCreateChild(node.id)}
                  className="flex items-center gap-1 text-[12.5px] text-primary-600 hover:text-primary-800"
                >
                  <Plus size={12} /> Add child node
                </button>
              )}
            </div>

            {/* Linked Nodes */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-[13.5px] font-semibold text-gray-800">Linked Nodes</p>
                {canEditFields && (
                  <div className="relative" ref={linkPickerRef}>
                    <button
                      onClick={() => setLinkPickerOpen(v => !v)}
                      className="px-3 py-1 text-[11.5px] font-medium bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
                    >
                      Add link
                    </button>
                    {linkPickerOpen && (
                      <div className="absolute right-0 top-5 w-60 bg-white border border-gray-200 rounded-xl shadow-lg z-20 p-2">
                        <select
                          value={linkRelation}
                          onChange={e => setLinkRelation(e.target.value as NodeLinkRelation)}
                          className="w-full text-[11.5px] px-2 py-1 border border-gray-200 rounded-lg mb-2 focus:outline-none"
                        >
                          <option value="blocks">Blocks</option>
                          <option value="blocked_by">Is blocked by</option>
                          <option value="relates_to">Relates to</option>
                          <option value="duplicates">Duplicates</option>
                        </select>
                        <input
                          autoFocus
                          value={linkSearch}
                          onChange={e => setLinkSearch(e.target.value)}
                          placeholder="Search nodes…"
                          className="w-full text-[11.5px] px-2 py-1 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary-300 mb-1"
                        />
                        <div className="max-h-36 overflow-y-auto space-y-0.5">
                          {nodes
                            .filter(n => n.id !== node.id &&
                              n.title.toLowerCase().includes(linkSearch.toLowerCase()) &&
                              !nodeLinks.outgoing.some(l => l.target_id === n.id) &&
                              !nodeLinks.incoming.some(l => l.source_id === n.id))
                            .slice(0, 10)
                            .map(n => {
                              const s = statusFor(n.status, statuses);
                              return (
                                <button
                                  key={n.id}
                                  onClick={() => handleCreateLink(n)}
                                  className="w-full text-left px-2 py-1 rounded-lg hover:bg-gray-50 flex items-center gap-1.5 text-[11.5px] text-gray-700"
                                >
                                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                                  <span className="truncate">{n.title}</span>
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
              {nodeLinksLoading ? (
                <p className="text-[12px] text-gray-400">Loading…</p>
              ) : (nodeLinks.outgoing.length === 0 && nodeLinks.incoming.length === 0) ? (
                <p className="text-[12px] text-gray-400">No linked nodes</p>
              ) : (
                <div className="space-y-1">
                  {nodeLinks.outgoing.map(link => {
                    const s = statusFor(link.target_status, statuses);
                    return (
                      <div key={link.id} className="flex items-center gap-2 group">
                        <span className="text-[10px] text-gray-400 w-16 shrink-0 capitalize">{link.relation.replace(/_/g, ' ')}</span>
                        <button
                          onClick={() => { const t = nodes.find(n => n.id === link.target_id); if (t) onSelectNode(t); }}
                          className="flex-1 flex items-center gap-1.5 text-[12px] text-primary-700 hover:underline min-w-0"
                        >
                          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                          <span className="truncate">{link.target_title}</span>
                        </button>
                        {canEditFields && (
                          <button
                            onClick={() => handleDeleteLink(link.id, 'outgoing')}
                            className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-400 shrink-0"
                          >
                            <X size={10} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {nodeLinks.incoming.map(link => {
                    const s = statusFor(link.source_status, statuses);
                    return (
                      <div key={link.id} className="flex items-center gap-2 group">
                        <span className="text-[10px] text-gray-400 w-16 shrink-0 italic">← {link.relation.replace(/_/g, ' ')}</span>
                        <button
                          onClick={() => { const t = nodes.find(n => n.id === link.source_id); if (t) onSelectNode(t); }}
                          className="flex-1 flex items-center gap-1.5 text-[12px] text-primary-700 hover:underline min-w-0"
                        >
                          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                          <span className="truncate">{link.source_title}</span>
                        </button>
                        {canEditFields && (
                          <button
                            onClick={() => handleDeleteLink(link.id, 'incoming')}
                            className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-400 shrink-0"
                          >
                            <X size={10} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ── Linked Resources ── */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-[13.5px] font-semibold text-gray-800">Linked Resources</p>
                <button
                  onClick={openResourcePicker}
                  className="px-3 py-1 text-[11.5px] font-medium bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
                >
                  Add resource
                </button>
              </div>

              {linkedResourcesLoading ? (
                <p className="text-[12px] text-gray-400 py-1">Loading…</p>
              ) : linkedResources.length === 0 ? (
                <p className="text-[12px] text-gray-400 py-1">No linked resources</p>
              ) : (
                <div className="space-y-1">
                  {linkedResources.map(r => {
                    const Icon = r.resource_type === 'file' ? FileText : r.resource_type === 'link' ? Link2 : StickyNote;
                    const iconColor = r.resource_type === 'file' ? 'text-blue-500' : r.resource_type === 'link' ? 'text-green-500' : 'text-amber-500';
                    return (
                      <div key={r.id} className="flex items-center gap-2 group px-3 py-2 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors">
                        <Icon size={13} className={`${iconColor} shrink-0`} />
                        <button
                          className="flex-1 text-[12.5px] text-gray-700 text-left truncate hover:text-primary-700"
                          onClick={() => {
                            if (r.resource_type === 'note') { setNoteModalResource(r); }
                            else if (r.resource_type === 'link' && r.url) { window.open(r.url, '_blank'); }
                            else if (r.resource_type === 'file' && r.file_url) { window.open(r.file_url, '_blank'); }
                          }}
                        >
                          {r.title}
                        </button>
                        <button
                          onClick={() => setPendingUnlinkResource({ id: r.id, title: r.title })}
                          className="opacity-0 group-hover:opacity-100 p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-all shrink-0"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ── Activity ── */}
            <div>
              <p className="text-[13.5px] font-semibold text-gray-800 mb-3">Activity</p>
              <div className="flex gap-5 border-b border-gray-100 mb-4">
                {(['comments', 'activity'] as ActivityTab[]).map(t => (
                  <button
                    key={t}
                    onClick={() => setActivityTab(t)}
                    className={[
                      'pb-2.5 text-[12.5px] font-medium border-b-2 -mb-px transition-colors',
                      activityTab === t
                        ? 'border-primary-600 text-primary-700'
                        : 'border-transparent text-gray-400 hover:text-gray-600',
                    ].join(' ')}
                  >
                    {t === 'comments' ? 'Comments' : 'Activity'}
                    {t === 'comments' && comments.length > 0 && (
                      <span className="ml-1.5 text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-full">
                        {comments.length}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {activityTab === 'comments' && (
                <div>
                  {/* Comment list */}
                  <div className="space-y-3 mb-6">
                    {commentsLoading ? (
                      <p className="text-[12px] text-gray-400 py-2">Loading…</p>
                    ) : comments.map(c => (
                      <div key={c.id}>
                        {/* Top-level comment */}
                        <div className="flex gap-3 group/comment">
                          <div className="w-7 h-7 rounded-md bg-primary-100 flex items-center justify-center text-[11px] font-bold text-primary-700 shrink-0 mt-0.5 overflow-hidden">
                            {c.author_avatar
                              ? <img src={c.author_avatar} alt={c.author_name} className="w-7 h-7 object-cover" />
                              : c.author_name.charAt(0).toUpperCase()
                            }
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-baseline gap-2 mb-0.5">
                              <span className="text-[12.5px] font-semibold text-gray-800">{c.author_name}</span>
                              <span className="text-[11px] text-gray-400">{timeAgo(c.created_at)}</span>
                              {c.is_edited && <span className="text-[10px] text-gray-400 italic">(edited)</span>}
                            </div>

                            {editingCommentId === c.id ? (
                              <CommentEditEditor
                                initialBody={c.body}
                                onSave={html => handleEditComment(c.id, html, false)}
                                onCancel={() => setEditingCommentId(null)}
                              />
                            ) : (
                              <CommentBody body={c.body} className="text-[13px] text-gray-700 leading-normal" />
                            )}

                            {/* Reactions */}
                            {c.reactions && c.reactions.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1">
                                {c.reactions.map(r => (
                                  <button
                                    key={r.emoji}
                                    onClick={() => handleToggleReaction(c.id, r.emoji, false)}
                                    className={[
                                      'flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border text-[11px] transition-colors',
                                      r.reacted
                                        ? 'bg-primary-50 border-primary-200 text-primary-700'
                                        : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100',
                                    ].join(' ')}
                                  >
                                    <span>{r.emoji}</span>
                                    <span className="font-medium">{r.count}</span>
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* Action bar — appears on hover */}
                            {editingCommentId !== c.id && (
                              <div className="flex items-center gap-1 mt-1 opacity-0 group-hover/comment:opacity-100 transition-opacity">
                                {/* Reply */}
                                <button
                                  onClick={() => { setReplyingTo(replyingTo === c.id ? null : c.id); setEditingCommentId(null); }}
                                  title="Reply"
                                  className="p-1.5 rounded-lg text-gray-400 hover:text-primary-600 hover:bg-primary-50 transition-colors"
                                >
                                  <CornerDownRight size={15} />
                                </button>

                                {/* Quick 👍 */}
                                <button
                                  onClick={() => handleToggleReaction(c.id, '👍', false)}
                                  title="Like"
                                  className={[
                                    'p-1.5 rounded-lg text-[15px] transition-colors',
                                    c.reactions?.find(r => r.emoji === '👍')?.reacted
                                      ? 'text-primary-600 bg-primary-50'
                                      : 'text-gray-400 hover:bg-gray-100',
                                  ].join(' ')}
                                >
                                  👍
                                </button>

                                {/* Emoji picker */}
                                <div className="relative" ref={emojiPickerFor === c.id ? emojiPickerRef : undefined}>
                                  <button
                                    onClick={() => setEmojiPickerFor(emojiPickerFor === c.id ? null : c.id)}
                                    title="React with emoji"
                                    className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors flex items-center gap-0.5"
                                  >
                                    <Smile size={15} />
                                    <Plus size={10} />
                                  </button>
                                  {emojiPickerFor === c.id && (
                                    <div className="absolute left-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-[100] p-1.5 flex gap-1">
                                      {EMOJI_SET.map(emoji => (
                                        <button
                                          key={emoji}
                                          onClick={() => handleToggleReaction(c.id, emoji, false)}
                                          className="text-[17px] p-1 rounded-lg hover:bg-gray-100 transition-colors"
                                          title={emoji}
                                        >
                                          {emoji}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                {/* Edit (author, owner, or mentor) */}
                                {(c.author_id === user?.id || isOwner || isMentor) && (
                                  <button
                                    onClick={() => { setEditingCommentId(c.id); setReplyingTo(null); }}
                                    title="Edit"
                                    className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                                  >
                                    <Pencil size={15} />
                                  </button>
                                )}

                                {/* More (copy + delete) */}
                                <div className="relative" ref={moreMenuFor === c.id ? moreMenuRef : undefined}>
                                  <button
                                    onClick={() => setMoreMenuFor(moreMenuFor === c.id ? null : c.id)}
                                    title="More actions"
                                    className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                                  >
                                    <MoreHorizontal size={15} />
                                  </button>
                                  {moreMenuFor === c.id && (
                                    <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-[100] py-1 min-w-[130px]">
                                      <button
                                        onClick={() => handleCopyComment(c.body)}
                                        className="w-full flex items-center gap-2 px-3 py-1.5 text-[12px] text-gray-700 hover:bg-gray-50"
                                      >
                                        <Copy size={12} /> Copy text
                                      </button>
                                      {(c.author_id === user?.id || isOwner || isMentor) && (
                                        <button
                                          onClick={() => { setDeletingCommentId({ id: c.id, isReply: false }); setMoreMenuFor(null); }}
                                          className="w-full flex items-center gap-2 px-3 py-1.5 text-[12px] text-red-500 hover:bg-red-50"
                                        >
                                          <Trash2 size={12} /> Delete
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Replies */}
                            {c.replies && c.replies.length > 0 && (
                              <div className="mt-2 space-y-2 pl-3 border-l-2 border-gray-100">
                                {c.replies.map(r => (
                                  <div key={r.id} className="flex gap-2 group/reply">
                                    <div className="w-6 h-6 rounded-md bg-primary-100 flex items-center justify-center text-[10px] font-bold text-primary-700 shrink-0 mt-0.5 overflow-hidden">
                                      {r.author_avatar
                                        ? <img src={r.author_avatar} alt={r.author_name} className="w-6 h-6 object-cover" />
                                        : r.author_name.charAt(0).toUpperCase()
                                      }
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-baseline gap-1.5 mb-0.5">
                                        <span className="text-[11.5px] font-semibold text-gray-700">{r.author_name}</span>
                                        <span className="text-[10.5px] text-gray-400">{timeAgo(r.created_at)}</span>
                                        {r.is_edited && <span className="text-[10px] text-gray-400 italic">(edited)</span>}
                                      </div>

                                      {editingCommentId === r.id ? (
                                        <CommentEditEditor
                                          initialBody={r.body}
                                          onSave={html => handleEditComment(r.id, html, true, c.id)}
                                          onCancel={() => setEditingCommentId(null)}
                                        />
                                      ) : (
                                        <CommentBody body={r.body} className="text-[12.5px] text-gray-700 leading-normal" />
                                      )}

                                      {/* Reply reactions */}
                                      {r.reactions && r.reactions.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mt-1">
                                          {r.reactions.map(rx => (
                                            <button
                                              key={rx.emoji}
                                              onClick={() => handleToggleReaction(r.id, rx.emoji, true, c.id)}
                                              className={[
                                                'flex items-center gap-0.5 px-1 py-0.5 rounded-full border text-[10px] transition-colors',
                                                rx.reacted
                                                  ? 'bg-primary-50 border-primary-200 text-primary-700'
                                                  : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100',
                                              ].join(' ')}
                                            >
                                              <span>{rx.emoji}</span><span className="font-medium">{rx.count}</span>
                                            </button>
                                          ))}
                                        </div>
                                      )}

                                      {/* Reply action bar */}
                                      {editingCommentId !== r.id && (
                                        <div className="flex items-center gap-1 mt-1 opacity-0 group-hover/reply:opacity-100 transition-opacity">
                                          <button
                                            onClick={() => handleToggleReaction(r.id, '👍', true, c.id)}
                                            title="Like"
                                            className={[
                                              'p-1 rounded text-[14px] transition-colors',
                                              r.reactions?.find(rx => rx.emoji === '👍')?.reacted
                                                ? 'text-primary-600'
                                                : 'text-gray-400 hover:bg-gray-100',
                                            ].join(' ')}
                                          >
                                            👍
                                          </button>
                                          <div className="relative" ref={emojiPickerFor === r.id ? emojiPickerRef : undefined}>
                                            <button
                                              onClick={() => setEmojiPickerFor(emojiPickerFor === r.id ? null : r.id)}
                                              className="p-1 rounded text-gray-400 hover:bg-gray-100 flex items-center"
                                            >
                                              <Smile size={13} /><Plus size={9} />
                                            </button>
                                            {emojiPickerFor === r.id && (
                                              <div className="absolute left-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-[100] p-1 flex gap-1">
                                                {EMOJI_SET.map(emoji => (
                                                  <button key={emoji} onClick={() => handleToggleReaction(r.id, emoji, true, c.id)}
                                                    className="text-[15px] p-0.5 rounded hover:bg-gray-100">{emoji}</button>
                                                ))}
                                              </div>
                                            )}
                                          </div>
                                          {(r.author_id === user?.id || isOwner || isMentor) && (
                                            <button onClick={() => { setEditingCommentId(r.id); }}
                                              className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100">
                                              <Pencil size={13} />
                                            </button>
                                          )}
                                          <button onClick={() => handleCopyComment(r.body)}
                                            className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100">
                                            <Copy size={13} />
                                          </button>
                                          {(r.author_id === user?.id || isOwner || isMentor) && (
                                            <button
                                              onClick={() => setDeletingCommentId({ id: r.id, isReply: true, parentId: c.id })}
                                              className="p-0.5 rounded text-gray-300 hover:text-red-400 hover:bg-red-50"
                                            >
                                              <Trash2 size={11} />
                                            </button>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Inline reply editor */}
                            {replyingTo === c.id && (
                              <div className="mt-3 pl-3 border-l-2 border-primary-100">
                                <CommentEditor
                                  members={members}
                                  onSubmit={html => handleSubmitComment(html, c.id)}
                                  onCancel={() => setReplyingTo(null)}
                                  placeholder="Reply…"
                                  compact
                                  autoFocus
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* New comment composer */}
                  <div className="flex gap-3 items-start">
                    <div className="w-7 h-7 rounded-md bg-primary-100 flex items-center justify-center text-[11px] font-bold text-primary-700 shrink-0 mt-1 overflow-hidden">
                      {currentUserAvatar
                        ? <img src={currentUserAvatar} alt="" className="w-7 h-7 object-cover" />
                        : (user?.first_name?.charAt(0)?.toUpperCase() ?? '?')
                      }
                    </div>
                    <div className="flex-1">
                      <CommentEditor
                        members={members}
                        onSubmit={html => handleSubmitComment(html)}
                        placeholder="Add a comment…"
                        collapsible
                      />
                    </div>
                  </div>
                </div>
              )}

              {activityTab === 'activity' && (
                <div>
                  {activityLoading ? (
                    <p className="text-[12px] text-gray-400 py-2">Loading…</p>
                  ) : activity.length === 0 ? (
                    <div className="flex flex-col items-center py-6 text-center">
                      <Clock size={20} className="text-gray-300 mb-2" />
                      <p className="text-[12px] text-gray-400">No activity yet</p>
                    </div>
                  ) : (
                    <ol className="relative border-l border-gray-100 ml-2 space-y-3.5">
                      {activity.map(ev => (
                        <li key={ev.id} className="pl-4 relative">
                          <span className="absolute -left-1 top-1 w-2 h-2 rounded-full bg-gray-200 border-2 border-white" />
                          <p className="text-[12.5px] text-gray-700 leading-snug">
                            <span className="font-semibold">{ev.user_name || 'Someone'}</span>
                            {' '}{ACTION_LABEL[ev.action] ?? ev.action}
                            {ev.field_name && ev.action === 'updated' && (
                              <span className="text-gray-500"> <strong className="text-gray-600">{ev.field_name}</strong></span>
                            )}
                            {ev.old_value && ev.new_value && (
                              <span className="text-gray-400"> from <em>{ev.old_value}</em> to <em>{ev.new_value}</em></span>
                            )}
                          </p>
                          <p className="text-[11px] text-gray-400 mt-0.5">{timeAgo(ev.created_at)}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ── RIGHT COLUMN ── */}
          <div className="flex-[2] min-w-0 border-t md:border-t-0 md:border-l border-gray-100 bg-white overflow-y-auto scrollbar-none px-4 py-4 sm:px-5 sm:py-5 flex flex-col">

            {/* Status picker */}
            <div className="relative" ref={statusMenuRef}>
              <button
                onClick={() => canChangeStatus && setStatusMenuOpen(v => !v)}
                disabled={!canChangeStatus}
                className={[
                  'w-full flex items-center justify-between h-9 px-4 text-[13px] font-semibold rounded-lg transition-colors border',
                  canChangeStatus ? 'cursor-pointer hover:opacity-90' : 'cursor-default',
                ].join(' ')}
                style={{
                  backgroundColor: currentStatus.color + '18',
                  color: currentStatus.color,
                  borderColor: currentStatus.color + '40',
                }}
              >
                <span>{currentStatus.name}</span>
                {canChangeStatus && <ChevronDown size={13} />}
              </button>
              {statusMenuOpen && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-20 py-1">
                  {statuses.map(s => (
                    <button
                      key={s.slug}
                      onClick={() => { onUpdate({ status: s.slug }); setStatusMenuOpen(false); }}
                      className={['w-full flex items-center gap-2 px-3 py-2 text-[12.5px] hover:bg-gray-50 text-left transition-colors',
                        node.status === s.slug ? 'font-semibold text-gray-900' : 'text-gray-700'].join(' ')}
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                      {s.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <hr className="border-gray-100 my-3" />
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-gray-400 mb-1">Details</p>

            {/* Labels */}
            <div className="flex items-start gap-2 py-[7px]">
              <span className="text-[12px] text-gray-400 w-[88px] shrink-0 pt-0.5">Labels</span>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap gap-1 mb-1">
                  {node.labels.map(lbl => {
                    const c = LABEL_COLORS.find(x => x.value === lbl.color) ?? LABEL_COLORS[0];
                    return (
                      <span key={lbl.id} className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10.5px] font-medium ${c.bg} ${c.text}`}>
                        {lbl.name}
                        {canEditFields && (
                          <button onClick={() => onRemoveLabel(lbl.id)} className="hover:opacity-70 ml-0.5">
                            <X size={9} />
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
                {canEditFields && (
                  <div className="relative" ref={labelPickerRef}>
                    <button
                      onClick={() => setLabelPickerOpen(v => !v)}
                      className="text-[11px] text-primary-600 hover:text-primary-800 flex items-center gap-0.5"
                    >
                      <Plus size={10} /> Add label
                    </button>
                    {labelPickerOpen && (
                      <div className="absolute left-0 top-5 w-52 bg-white border border-gray-200 rounded-xl shadow-lg z-20 p-2">
                        <div className="max-h-32 overflow-y-auto space-y-0.5 mb-2">
                          {workspaceLabels.filter(l => !node.labels.some(nl => nl.id === l.id)).map(lbl => {
                            const c = LABEL_COLORS.find(x => x.value === lbl.color) ?? LABEL_COLORS[0];
                            return (
                              <button
                                key={lbl.id}
                                onClick={() => { onAddLabel(lbl.id); setLabelPickerOpen(false); }}
                                className={`w-full text-left px-2 py-1 rounded-lg text-[11.5px] font-medium ${c.bg} ${c.text} hover:opacity-80`}
                              >
                                {lbl.name}
                              </button>
                            );
                          })}
                          {workspaceLabels.filter(l => !node.labels.some(nl => nl.id === l.id)).length === 0 && (
                            <p className="text-[11px] text-gray-400 px-2 py-1">All labels assigned</p>
                          )}
                        </div>
                        <div className="border-t border-gray-100 pt-2 space-y-1.5">
                          <input
                            value={newLabelName}
                            onChange={e => setNewLabelName(e.target.value)}
                            placeholder="New label name…"
                            className="w-full text-[11.5px] px-2 py-1 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary-300"
                          />
                          <div className="flex gap-1 flex-wrap">
                            {LABEL_COLORS.map(c => (
                              <button
                                key={c.value}
                                onClick={() => setNewLabelColor(c.value)}
                                className={`w-4 h-4 rounded-full ${c.bg} border-2 ${newLabelColor === c.value ? c.ring + ' ring-2' : 'border-transparent'}`}
                              />
                            ))}
                          </div>
                          <button
                            onClick={() => {
                              if (!newLabelName.trim()) return;
                              onCreateLabel(newLabelName.trim(), newLabelColor);
                              setNewLabelName('');
                              setLabelPickerOpen(false);
                            }}
                            disabled={!newLabelName.trim()}
                            className="w-full py-1 text-[11.5px] bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white rounded-lg font-medium"
                          >
                            Create & add
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <Row label="Node ID">
              <span className="font-mono text-[11.5px] text-primary-700 bg-primary-50 px-1.5 py-0.5 rounded font-semibold">
                #{String(node.id).padStart(3, '0')}
              </span>
            </Row>

            <Row label="Assignee">
              <select
                value={node.assignee?.id ?? ''} disabled={!canEditFields}
                onChange={e => {
                  const id = e.target.value ? Number(e.target.value) : null;
                  const name = id ? (members.find(m => m.id === id)?.full_name ?? 'Unknown') : 'Unassigned';
                  setPendingAssignee({ id, name });
                }}
                className="w-full bg-transparent outline-none text-[12.5px] text-gray-700 cursor-pointer disabled:cursor-default"
              >
                <option value="">Unassigned</option>
                {members.map(m => <option key={m.id} value={m.id}>{m.full_name}</option>)}
              </select>
            </Row>

            <Row label="Priority">
              <select
                value={node.priority} disabled={!canEditFields}
                onChange={e => onUpdate({ priority: e.target.value as NodePriority })}
                className="w-full bg-transparent outline-none text-[12.5px] text-gray-700 cursor-pointer disabled:cursor-default"
              >
                {PRIORITY_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </Row>

            {parentNode && (
              <Row label="Parent">
                <div className="flex items-center gap-1.5 flex-1 min-w-0">
                  {canEditFields ? (
                    <select
                      value={node.parent ?? ''}
                      onChange={e => onUpdate({ parent: e.target.value ? Number(e.target.value) : null })}
                      className="flex-1 bg-transparent outline-none text-[12.5px] text-gray-700 cursor-pointer min-w-0"
                    >
                      <option value="">— No parent (top-level)</option>
                      {nodes
                        .filter(n => n.id !== node.id && n.parent !== node.id)
                        .map(n => <option key={n.id} value={n.id}>{n.title}</option>)}
                    </select>
                  ) : (
                    <button
                      onClick={() => onSelectNode(parentNode)}
                      className="flex items-center gap-1.5 text-primary-600 hover:text-primary-800 hover:underline text-left"
                    >
                      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: statusFor(parentNode.status, statuses).color }} />
                      <span className="truncate text-[12.5px]">{parentNode.title}</span>
                    </button>
                  )}
                </div>
              </Row>
            )}

            {!parentNode && canEditFields && (
              <Row label="Parent">
                <select
                  value=""
                  onChange={e => onUpdate({ parent: e.target.value ? Number(e.target.value) : null })}
                  className="w-full bg-transparent outline-none text-[12.5px] text-gray-500 cursor-pointer"
                >
                  <option value="">— No parent (top-level)</option>
                  {nodes
                    .filter(n => n.id !== node.id && n.parent !== node.id)
                    .map(n => <option key={n.id} value={n.id}>{n.title}</option>)}
                </select>
              </Row>
            )}

            <Row label="Due Date">
              <div className="flex items-center gap-1.5">
                <input
                  type="date" value={node.due_date ?? ''} disabled={!canEditFields}
                  onChange={e => onUpdate({ due_date: e.target.value || null })}
                  className={[
                    'w-full bg-transparent outline-none text-[12px] cursor-pointer disabled:cursor-default',
                    isOverdue ? 'text-red-600 font-semibold' : 'text-gray-700',
                  ].join(' ')}
                />
                {isOverdue && (
                  <span className="text-[10px] text-red-500 shrink-0">!</span>
                )}
              </div>
            </Row>

            <Row label="Effort">
              <select
                value={node.effort_points ?? ''} disabled={!canEditFields}
                onChange={e => onUpdate({ effort_points: e.target.value ? Number(e.target.value) : null })}
                className="w-full bg-transparent outline-none text-[12px] text-gray-700 cursor-pointer disabled:cursor-default"
              >
                <option value="">—</option>
                {[1, 2, 3, 5, 8, 13, 21].map(n => <option key={n} value={n}>{n}pt</option>)}
              </select>
            </Row>

            {/* Time Tracking */}
            <div className="flex items-start gap-2 py-[7px]">
              <span className="text-[12px] text-gray-400 w-[88px] shrink-0 mt-0.5">Time</span>
              <div className="flex-1 min-w-0">
                {/* Summary row */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[12.5px] text-gray-700">
                    {timeLogs.reduce((s, l) => s + l.hours, 0).toFixed(1)}h
                    {node.time_estimate ? ` / ${node.time_estimate}h est` : ''}
                  </span>
                  {canEditFields && (
                    <input
                      type="number" min="0.1" step="0.5"
                      value={node.time_estimate ?? ''}
                      onChange={e => onUpdate({ time_estimate: e.target.value ? Number(e.target.value) : null })}
                      placeholder="Est"
                      className="w-14 text-[11px] px-1.5 py-0.5 border border-gray-200 rounded text-gray-600 focus:outline-none"
                      title="Set estimate (hours)"
                    />
                  )}
                  {!showLogForm && (
                    <button
                      onClick={() => setShowLogForm(true)}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md transition-colors"
                    >
                      Log work
                    </button>
                  )}
                </div>
                {/* Progress bar */}
                {node.time_estimate && node.time_estimate > 0 && (
                  <div className="w-full h-1 bg-gray-100 rounded-full overflow-hidden mt-1">
                    <div
                      className={[
                        'h-full rounded-full transition-all',
                        (timeLogs.reduce((s, l) => s + l.hours, 0) / node.time_estimate) > 1
                          ? 'bg-red-400' : 'bg-blue-400',
                      ].join(' ')}
                      style={{ width: `${Math.min(100, (timeLogs.reduce((s, l) => s + l.hours, 0) / node.time_estimate) * 100)}%` }}
                    />
                  </div>
                )}
                {/* Log entries */}
                {timeLogsLoading ? (
                  <span className="text-[10px] text-gray-400">Loading…</span>
                ) : timeLogs.slice(0, 3).map(l => (
                  <div key={l.id} className="flex items-center gap-1 group text-[10.5px] text-gray-500 mt-0.5">
                    <span className="font-medium">{l.hours}h</span>
                    <span>{l.user_name}</span>
                    {l.note && <span className="text-gray-400 truncate max-w-[60px]">{l.note}</span>}
                    <button
                      onClick={() => handleDeleteTimeLog(l.id)}
                      className="ml-auto opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-400"
                    >
                      <X size={9} />
                    </button>
                  </div>
                ))}
                {/* Inline log form */}
                {showLogForm && (
                  <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                    <input
                      type="number" min="0.1" step="0.5"
                      value={logHours}
                      onChange={e => setLogHours(e.target.value)}
                      placeholder="Hours"
                      className="w-16 text-[11px] px-1.5 py-1 border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-primary-300"
                    />
                    <input
                      value={logNote}
                      onChange={e => setLogNote(e.target.value)}
                      placeholder="Note (optional)"
                      className="flex-1 min-w-[80px] text-[11px] px-1.5 py-1 border border-gray-200 rounded focus:outline-none"
                    />
                    <button
                      onClick={handleLogTime}
                      disabled={!logHours || parseFloat(logHours) <= 0}
                      className="px-2.5 py-1 text-[11px] bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white rounded font-medium transition-colors"
                    >
                      Log
                    </button>
                    <button
                      onClick={() => { setShowLogForm(false); setLogHours(''); setLogNote(''); }}
                      className="px-2.5 py-1 text-[11px] border border-gray-200 text-gray-500 rounded hover:bg-gray-50 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            <Row label="Type">
              <select
                value={node.node_type} disabled={!canEditFields}
                onChange={e => onUpdate({ node_type: e.target.value as NodeType })}
                className="w-full bg-transparent outline-none text-[12px] text-gray-700 cursor-pointer disabled:cursor-default"
              >
                {TYPE_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </Row>

            {node.created_by && (
              <Row label="Reporter">
                <span className="text-[12px] text-gray-700">{node.created_by.full_name}</span>
              </Row>
            )}

            {canSetNodePermission && (
              <Row label="Permission">
                <div className="flex items-center gap-1">
                  {(['inherit', 'open', 'restricted'] as const).map(opt => {
                    const active = opt === 'inherit'
                      ? node.permission_override == null
                      : node.permission_override === opt;
                    const label = opt === 'inherit'
                      ? `Inherit (${canvasPermissionMode})`
                      : opt.charAt(0).toUpperCase() + opt.slice(1);
                    return (
                      <button
                        key={opt}
                        onClick={() => onUpdate({ permission_override: opt === 'inherit' ? null : opt } as Partial<WorkspaceNode>)}
                        className={[
                          'flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium border transition-colors',
                          active
                            ? opt === 'open' || (opt === 'inherit' && canvasPermissionMode === 'open')
                              ? 'bg-green-50 border-green-200 text-green-700'
                              : 'bg-amber-50 border-amber-200 text-amber-700'
                            : 'border-gray-200 text-gray-400 hover:bg-gray-50',
                        ].join(' ')}
                      >
                        {(opt === 'restricted' || (opt === 'inherit' && canvasPermissionMode === 'restricted'))
                          ? <Lock size={8} /> : <Unlock size={8} />}
                        {label}
                      </button>
                    );
                  })}
                </div>
              </Row>
            )}

            <hr className="border-gray-100 my-3" />

            {/* Watchers */}
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-gray-400 mb-2">Watchers</p>
            <div className="flex items-center gap-2 mb-2">
              {watchersLoading ? (
                <span className="text-[11px] text-gray-400">Loading…</span>
              ) : watchers.length === 0 ? (
                <span className="text-[11px] text-gray-400">No watchers yet</span>
              ) : (
                <div className="flex -space-x-1">
                  {watchers.map(w => (
                    <div
                      key={w.id}
                      title={w.full_name}
                      className="w-6 h-6 rounded-full bg-primary-100 border-2 border-white flex items-center justify-center text-[9px] font-bold text-primary-700 overflow-hidden"
                    >
                      {w.avatar
                        ? <img src={w.avatar} alt={w.full_name} className="w-full h-full object-cover" />
                        : w.full_name.charAt(0).toUpperCase()
                      }
                    </div>
                  ))}
                </div>
              )}
              <button
                onClick={handleToggleWatch}
                className={[
                  'ml-auto text-[11px] font-medium px-2 py-1 rounded-lg border transition-colors',
                  isWatching
                    ? 'bg-primary-50 border-primary-200 text-primary-700 hover:bg-primary-100'
                    : 'border-gray-200 text-gray-500 hover:bg-gray-50',
                ].join(' ')}
              >
                {isWatching ? '● Watching' : '+ Watch'}
              </button>
            </div>

            <hr className="border-gray-100 my-3" />
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-gray-400 mb-2">Linked Task</p>
            {node.linked_task ? (
              <div className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2">
                <span className="text-[12px] text-gray-700 truncate">{node.linked_task.title}</span>
                {canLinkTask && (
                  <button onClick={onUnlinkTask} className="text-gray-400 hover:text-red-500 ml-2 shrink-0 transition-colors">
                    <Unlink size={11} />
                  </button>
                )}
              </div>
            ) : canLinkTask ? (
              <div className="relative">
                <button
                  onClick={() => setShowTaskPicker(v => !v)}
                  className="flex items-center gap-1.5 text-[12px] text-primary-600 hover:text-primary-800"
                >
                  <Link size={11} /> Link to task
                </button>
                {showTaskPicker && (
                  <div className="absolute left-0 top-6 w-full bg-white border border-gray-200 rounded-xl shadow-lg z-10">
                    <div className="p-2 border-b border-gray-100">
                      <input
                        autoFocus value={taskSearch} onChange={e => setTaskSearch(e.target.value)}
                        placeholder="Search tasks…"
                        className="w-full text-[12px] px-2 py-1.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary-300"
                      />
                    </div>
                    <div className="max-h-40 overflow-y-auto py-1">
                      {filteredTasks.length === 0
                        ? <p className="px-3 py-2 text-[12px] text-gray-400">No tasks found</p>
                        : filteredTasks.map(t => (
                            <button key={t.id}
                              onClick={() => { onLinkTask(t.id); setShowTaskPicker(false); setTaskSearch(''); }}
                              className="w-full text-left px-3 py-1.5 text-[12px] text-gray-700 hover:bg-gray-50 truncate">
                              {t.title}
                            </button>
                          ))
                      }
                    </div>
                  </div>
                )}
                <button
                  onClick={handleCreateTask} disabled={creatingTask}
                  className="mt-1 flex items-center gap-1 text-[11.5px] text-gray-400 hover:text-gray-700 disabled:opacity-50"
                >
                  <PlusSquare size={11} /> {creatingTask ? 'Creating…' : 'Create task from node'}
                </button>
              </div>
            ) : (
              <span className="text-[12px] text-gray-400">None</span>
            )}

            <hr className="border-gray-100 my-3" />
            <div className="text-[11px] text-gray-400 space-y-0.5">
              {node.created_by && <p>Created by {node.created_by.full_name}</p>}
              <p>Created {new Date(node.created_at).toLocaleDateString()}</p>
              <p>Updated {new Date(node.updated_at).toLocaleDateString()}</p>
            </div>

          </div>
        </div>
      </div>
    </div>

    {/* ── Resource Picker modal ── */}
    {showResourcePicker && (
      <div
        className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center px-4"
        onClick={() => setShowResourcePicker(false)}
      >
        <div
          className="bg-white rounded-xl shadow-2xl w-full max-w-md flex flex-col max-h-[70vh]"
          onClick={e => e.stopPropagation()}
        >
          <div className="px-5 py-4 border-b border-gray-100">
            <h3 className="text-[15px] font-semibold text-gray-900 mb-3">Link a resource</h3>
            <input
              autoFocus
              value={resourcePickerSearch}
              onChange={e => setResourcePickerSearch(e.target.value)}
              placeholder="Search resources…"
              className="w-full text-[13px] px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary-300"
            />
          </div>
          <div className="overflow-y-auto flex-1 px-2 py-2">
            {(() => {
              const alreadyLinked = new Set(linkedResources.map(r => r.id));
              const filtered = (allResources as NodeLinkedResource[]).filter(r =>
                r.title.toLowerCase().includes(resourcePickerSearch.toLowerCase()) ||
                r.resource_type.includes(resourcePickerSearch.toLowerCase())
              );
              if (filtered.length === 0) return <p className="text-[12px] text-gray-400 px-3 py-3">No resources found</p>;
              return filtered.map(r => {
                const linked = alreadyLinked.has(r.id);
                const Icon = r.resource_type === 'file' ? FileText : r.resource_type === 'link' ? Link2 : StickyNote;
                const iconColor = r.resource_type === 'file' ? 'text-blue-500' : r.resource_type === 'link' ? 'text-green-500' : 'text-amber-500';
                return (
                  <button
                    key={r.id}
                    disabled={linked}
                    onClick={async () => { await handleLinkResource(r); setShowResourcePicker(false); }}
                    className={[
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors',
                      linked ? 'opacity-50 cursor-default' : 'hover:bg-gray-50 cursor-pointer',
                    ].join(' ')}
                  >
                    <Icon size={14} className={`${iconColor} shrink-0`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] text-gray-800 truncate">{r.title}</p>
                      <p className="text-[11px] text-gray-400 capitalize">{r.resource_type} · {r.category || 'other'}</p>
                    </div>
                    {linked && <Check size={13} className="text-green-500 shrink-0" />}
                  </button>
                );
              });
            })()}
          </div>
          <div className="px-5 py-3 border-t border-gray-100 flex justify-end">
            <button
              onClick={() => setShowResourcePicker(false)}
              className="px-4 py-2 text-[12.5px] text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    )}

    {/* ── Note resource modal ── */}
    {noteModalResource && (
      <div
        className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center px-4"
        onClick={() => setNoteModalResource(null)}
      >
        <div
          className="bg-white rounded-xl shadow-2xl w-full max-w-lg flex flex-col max-h-[70vh]"
          onClick={e => e.stopPropagation()}
        >
          <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
            <StickyNote size={15} className="text-amber-500 shrink-0" />
            <h3 className="text-[15px] font-semibold text-gray-900 flex-1 truncate">{noteModalResource.title}</h3>
            <button onClick={() => setNoteModalResource(null)} className="text-gray-400 hover:text-gray-700">
              <X size={16} />
            </button>
          </div>
          <div
            className="flex-1 overflow-y-auto px-5 py-4 text-[13px] text-gray-700 leading-relaxed prose prose-sm max-w-none"
            dangerouslySetInnerHTML={{ __html: noteModalResource.body || '<p class="text-gray-400">No content</p>' }}
          />
          <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between">
            <a
              href={`/w/${workspace?.slug}/resources`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-[12px] text-primary-600 hover:text-primary-800 transition-colors"
            >
              <ExternalLink size={12} /> Go to Resources page
            </a>
            <button
              onClick={() => setNoteModalResource(null)}
              className="px-4 py-2 text-[12.5px] text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    )}

    {/* ── Delete comment confirmation dialog ── */}
    {/* ── Delete attachment confirmation dialog ── */}
    {pendingDeleteAttachment && (
      <div
        className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center px-4"
        onClick={() => setPendingDeleteAttachment(null)}
      >
        <div
          className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full"
          onClick={e => e.stopPropagation()}
        >
          <h3 className="text-[15px] font-semibold text-gray-900 mb-1.5">Delete attachment?</h3>
          <p className="text-[13px] text-gray-500 mb-5">
            <span className="font-medium text-gray-800">"{pendingDeleteAttachment.name}"</span> will be permanently deleted and cannot be recovered.
          </p>
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => setPendingDeleteAttachment(null)}
              className="px-4 py-2 text-[12.5px] text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => { handleDeleteAttachment(pendingDeleteAttachment.id); setPendingDeleteAttachment(null); }}
              className="px-4 py-2 text-[12.5px] font-semibold bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    )}

    {/* ── Unlink resource confirmation dialog ── */}
    {pendingUnlinkResource && (
      <div
        className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center px-4"
        onClick={() => setPendingUnlinkResource(null)}
      >
        <div
          className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full"
          onClick={e => e.stopPropagation()}
        >
          <h3 className="text-[15px] font-semibold text-gray-900 mb-1.5">Remove linked resource?</h3>
          <p className="text-[13px] text-gray-500 mb-5">
            <span className="font-medium text-gray-800">"{pendingUnlinkResource.title}"</span> will be unlinked from this node. The resource itself will not be deleted.
          </p>
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => setPendingUnlinkResource(null)}
              className="px-4 py-2 text-[12.5px] text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => { handleUnlinkResource(pendingUnlinkResource.id); setPendingUnlinkResource(null); }}
              className="px-4 py-2 text-[12.5px] font-semibold bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors"
            >
              Remove
            </button>
          </div>
        </div>
      </div>
    )}

    {/* ── Delete node confirmation dialog ── */}
    {showDeleteNodeConfirm && (
      <div
        className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center px-4"
        onClick={() => setShowDeleteNodeConfirm(false)}
      >
        <div
          className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full"
          onClick={e => e.stopPropagation()}
        >
          <h3 className="text-[15px] font-semibold text-gray-900 mb-1.5">Delete node?</h3>
          <p className="text-[13px] text-gray-500 mb-5">
            <span className="font-medium text-gray-800">"{node.title}"</span> will be permanently deleted along with all its comments, checklist items, and attachments. This cannot be undone.
          </p>
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => setShowDeleteNodeConfirm(false)}
              className="px-4 py-2 text-[12.5px] text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => { setShowDeleteNodeConfirm(false); handleDelete(); }}
              className="px-4 py-2 text-[12.5px] font-semibold bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    )}

    {/* ── Assign confirmation dialog ── */}
    {pendingAssignee && (
      <div
        className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center px-4"
        onClick={() => setPendingAssignee(null)}
      >
        <div
          className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full"
          onClick={e => e.stopPropagation()}
        >
          <h3 className="text-[15px] font-semibold text-gray-900 mb-1.5">Confirm assignment</h3>
          <p className="text-[13px] text-gray-500 mb-5">
            {pendingAssignee.id
              ? <>Assign this node to <span className="font-medium text-gray-800">{pendingAssignee.name}</span>?</>
              : 'Remove the current assignee from this node?'
            }
          </p>
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => setPendingAssignee(null)}
              className="px-4 py-2 text-[12.5px] text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                onUpdate({ assignee: pendingAssignee.id ? Number(pendingAssignee.id) as unknown as WorkspaceNode['assignee'] : null });
                setPendingAssignee(null);
              }}
              className="px-4 py-2 text-[12.5px] font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
            >
              Confirm
            </button>
          </div>
        </div>
      </div>
    )}

    {deletingCommentId && (
      <div
        className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center px-4"
        onClick={() => setDeletingCommentId(null)}
      >
        <div
          className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full"
          onClick={e => e.stopPropagation()}
        >
          <h3 className="text-[15px] font-semibold text-gray-900 mb-1.5">Delete comment?</h3>
          <p className="text-[13px] text-gray-500 mb-5">
            This {deletingCommentId.isReply ? 'reply' : 'comment'} will be permanently deleted and cannot be recovered.
          </p>
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => setDeletingCommentId(null)}
              className="px-4 py-2 text-[12.5px] text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={confirmDeleteComment}
              className="px-4 py-2 text-[12.5px] font-semibold bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    )}

    {/* ── Discard-changes confirmation dialog ── */}
    {showDiscardConfirm && (
      <div
        className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center px-4"
        onClick={() => setShowDiscardConfirm(false)}
      >
        <div
          className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full"
          onClick={e => e.stopPropagation()}
        >
          <h3 className="text-[15px] font-semibold text-gray-900 mb-1.5">Unsaved changes</h3>
          <p className="text-[13px] text-gray-500 mb-5">
            You have unsaved changes to the{' '}
            {titleEditing && descDirty ? 'title and description' : titleEditing ? 'title' : 'description'}.
            {' '}Discard them and close?
          </p>
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => setShowDiscardConfirm(false)}
              className="px-4 py-2 text-[12.5px] text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Keep editing
            </button>
            <button
              onClick={confirmDiscard}
              className="px-4 py-2 text-[12.5px] font-semibold bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors"
            >
              Discard & close
            </button>
          </div>
        </div>
      </div>
    )}

    {showShareModal && workspace && (
      <ShareNodeModal
        node={node}
        workspaceId={workspaceId}
        workspaceSlug={workspace.slug}
        workspaceName={workspace.name}
        onClose={() => setShowShareModal(false)}
      />
    )}
    </>
  );
}
