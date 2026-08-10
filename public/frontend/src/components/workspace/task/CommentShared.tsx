import { useState, useRef, useEffect } from 'react';
import { Send, Bold, Italic, Code, List } from 'lucide-react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';

export const EMOJI_SET = ['👍', '❤️', '😂', '😮', '😢', '🎉', '🙌', '🔥'];

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function CommentBody({ body, className = '' }: { body: string; className?: string }) {
  if (body.trim().startsWith('<')) {
    return (
      <div
        className={`prose prose-sm max-w-none ${className}`}
        dangerouslySetInnerHTML={{ __html: body }}
      />
    );
  }
  return <p className={className}>{body}</p>;
}

export function FmtBtn({ active, onClick, children }: {
  active: boolean; onClick: () => void; children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onMouseDown={e => { e.preventDefault(); onClick(); }}
      className={`p-1 rounded text-[12px] transition-colors ${active ? 'bg-gray-200 text-gray-900' : 'text-gray-400 hover:text-gray-700 hover:bg-gray-100'}`}
    >
      {children}
    </button>
  );
}

export function CommentEditor({
  onSubmit, placeholder = 'Add a comment…',
}: {
  onSubmit: (html: string) => Promise<void>;
  placeholder?: string;
}) {
  const [expanded, setExpanded]     = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [hasContent, setHasContent] = useState(false);
  const [error, setError]           = useState('');
  const onSubmitRef = useRef(onSubmit);
  useEffect(() => { onSubmitRef.current = onSubmit; });

  const editor = useEditor({
    extensions: [StarterKit, Placeholder.configure({ placeholder })],
    editorProps: { attributes: { class: 'focus:outline-none min-h-[60px] text-[13px] text-gray-800 leading-relaxed' } },
    onFocus:  () => setExpanded(true),
    onUpdate: ({ editor: e }) => setHasContent(!e.isEmpty),
  });

  const handleSubmit = async () => {
    if (!editor || !hasContent) return;
    const html = editor.getHTML();
    setSubmitting(true);
    setError('');
    try {
      await onSubmitRef.current(html);
      editor.commands.clearContent(true);
      setHasContent(false);
      setExpanded(false);
    } catch {
      setError('Failed to send. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!editor) return;
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); handleSubmit(); }
      if (e.key === 'Escape') { editor.commands.clearContent(true); setExpanded(false); editor.commands.blur(); }
    };
    editor.view.dom.addEventListener('keydown', handler);
    return () => editor.view.dom.removeEventListener('keydown', handler);
  });

  return (
    <div className="bg-gray-50 rounded-2xl border border-gray-200 focus-within:border-primary-300 focus-within:bg-white transition-colors">
      {expanded && (
        <div className="flex items-center gap-0.5 px-3 pt-2.5 pb-1 border-b border-gray-100">
          <FmtBtn active={editor?.isActive('bold') ?? false} onClick={() => editor?.chain().focus().toggleBold().run()}>
            <Bold size={13} />
          </FmtBtn>
          <FmtBtn active={editor?.isActive('italic') ?? false} onClick={() => editor?.chain().focus().toggleItalic().run()}>
            <Italic size={13} />
          </FmtBtn>
          <FmtBtn active={editor?.isActive('code') ?? false} onClick={() => editor?.chain().focus().toggleCode().run()}>
            <Code size={13} />
          </FmtBtn>
          <FmtBtn active={editor?.isActive('bulletList') ?? false} onClick={() => editor?.chain().focus().toggleBulletList().run()}>
            <List size={13} />
          </FmtBtn>
        </div>
      )}
      <div className="px-4 pt-3 pb-2">
        <EditorContent editor={editor} />
      </div>
      {expanded && (
        <div className="flex items-center justify-between px-3 pb-3">
          <span className="text-[11px] text-gray-400">
            {error ? <span className="text-red-500">{error}</span> : 'Press Enter to send'}
          </span>
          <button
            onClick={handleSubmit}
            disabled={submitting || !hasContent}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-primary-600 hover:bg-primary-700 disabled:bg-primary-300 disabled:cursor-not-allowed text-white text-[13px] font-medium rounded transition-colors"
          >
            {submitting
              ? <div className="w-[13px] h-[13px] border-2 border-white border-t-transparent rounded-full animate-spin" />
              : <Send size={13} />}
            <span>Send</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function CommentEditEditor({
  initialBody, onSave, onCancel,
}: {
  initialBody: string;
  onSave: (html: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const editor = useEditor({
    extensions: [StarterKit, Placeholder.configure({ placeholder: 'Edit comment…' })],
    content: initialBody,
    editorProps: { attributes: { class: 'focus:outline-none text-[13px] text-gray-800 leading-relaxed' } },
    autofocus: true,
  });

  const handleSave = async () => {
    if (!editor || editor.isEmpty) return;
    setSaving(true);
    try { await onSave(editor.getHTML()); } finally { setSaving(false); }
  };

  useEffect(() => {
    if (!editor) return;
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); handleSave(); }
      if (e.key === 'Escape') onCancel();
    };
    editor.view.dom.addEventListener('keydown', handler);
    return () => editor.view.dom.removeEventListener('keydown', handler);
  });

  return (
    <div className="bg-gray-50 rounded-xl border border-gray-200 focus-within:border-primary-300 transition-colors mt-1">
      <div className="px-3 pt-2 pb-1">
        <EditorContent editor={editor} />
      </div>
      <div className="flex justify-end gap-2 px-3 pb-2">
        <button onClick={onCancel} className="px-3 py-1 text-[11.5px] text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
          Cancel
        </button>
        <button onClick={handleSave} disabled={saving} className="px-3 py-1 text-[11.5px] bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors">
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}
