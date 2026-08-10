import { useState, useRef } from 'react';
import { X, ImagePlus, Link, MapPin, Calendar, Plus, Trash2 } from 'lucide-react';
import apiClient from '../../api/apiClient';
import { feedApi } from '../../api/feed';
import type { FeedPost, PostType, OppField } from '../../types';
import RichTextEditor from '../ui/RichTextEditor';

interface DraftField extends Omit<OppField, 'id'> {
  _key: number;
}

interface Props {
  mode: 'create' | 'edit';
  initial?: FeedPost;
  onClose: () => void;
  onSaved: (post: FeedPost) => void;
}

const TYPE_OPTIONS: { value: PostType; label: string }[] = [
  { value: 'general',     label: 'General'     },
  { value: 'event',       label: 'Event'       },
  { value: 'opportunity', label: 'Opportunity' },
];

const FIELD_TYPES: { value: OppField['field_type']; label: string }[] = [
  { value: 'text',     label: 'Short text' },
  { value: 'textarea', label: 'Long text'  },
  { value: 'url',      label: 'URL'        },
  { value: 'select',   label: 'Dropdown'   },
];

let _fieldKey = 0;
const nextKey = () => ++_fieldKey;

export default function CreatePostModal({ mode, initial, onClose, onSaved }: Props) {
  const [postType, setPostType]             = useState<PostType>(initial?.post_type ?? 'general');
  const [title, setTitle]                   = useState(initial?.title ?? '');
  const [body, setBody]                     = useState(initial?.body ?? '');
  const [tags, setTags]                     = useState(initial?.tags ?? '');
  const [linkUrl, setLinkUrl]               = useState(initial?.link_url ?? '');
  const [linkTitle, setLinkTitle]           = useState(initial?.link_title ?? '');
  const [eventDate, setEventDate]           = useState(initial?.event_date?.slice(0, 16) ?? '');
  const [eventLocation, setEventLocation]   = useState(initial?.event_location ?? '');
  const [oppDeadline, setOppDeadline]       = useState(initial?.opp_deadline ?? '');
  const [draftFields, setDraftFields]       = useState<DraftField[]>(() =>
    (initial?.opp_fields ?? []).map(f => ({ ...f, _key: nextKey() }))
  );
  const [allowComments, setAllowComments]   = useState(initial?.allow_comments ?? true);
  const [allowReactions, setAllowReactions] = useState(initial?.allow_reactions ?? true);
  const [imageFile, setImageFile]           = useState<File | null>(null);
  const [imagePreview, setImagePreview]     = useState<string | null>(initial?.image ?? null);
  const [saving, setSaving]                 = useState(false);
  const [error, setError]                   = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setImageFile(f);
    setImagePreview(URL.createObjectURL(f));
  };

  const addField = () =>
    setDraftFields(prev => [...prev, {
      _key: nextKey(), label: '', field_type: 'text',
      options: [], required: true, order: prev.length,
    }]);

  const updateField = (key: number, patch: Partial<DraftField>) =>
    setDraftFields(prev => prev.map(f => f._key === key ? { ...f, ...patch } : f));

  const removeField = (key: number) =>
    setDraftFields(prev => prev.filter(f => f._key !== key).map((f, i) => ({ ...f, order: i })));

  const submit = async () => {
    if (!title.trim()) { setError('Title is required.'); return; }
    if (postType === 'opportunity' && draftFields.some(f => !f.label.trim())) {
      setError('All application fields need a label.'); return;
    }
    setSaving(true);
    setError('');
    try {
      await apiClient.initCsrf();
      const fd = new FormData();
      fd.append('post_type', postType);
      fd.append('title', title.trim());
      fd.append('body', body);
      fd.append('tags', tags);
      fd.append('link_url', linkUrl);
      fd.append('link_title', linkTitle);
      fd.append('event_location', eventLocation);
      fd.append('allow_comments', String(allowComments));
      fd.append('allow_reactions', String(allowReactions));
      if (eventDate) fd.append('event_date', eventDate);
      if (oppDeadline) fd.append('opp_deadline', oppDeadline);
      if (postType === 'opportunity') {
        fd.append('opp_fields', JSON.stringify(
          draftFields.map(({ label, field_type, options, required, order }) =>
            ({ label, field_type, options, required, order })
          )
        ));
      }
      if (imageFile) fd.append('image', imageFile);

      const saved = mode === 'create'
        ? await feedApi.create(fd)
        : await feedApi.update(initial!.id, fd);
      onSaved(saved);
    } catch {
      setError('Failed to save post. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const inputCls = 'w-full px-3 py-2 text-[12px] border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500';

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/40" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">

          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="text-[14px] font-bold text-gray-900">
              {mode === 'create' ? 'New Post' : 'Edit Post'}
            </h2>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <X size={18} />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">

            {/* Post type toggle */}
            <div className="flex gap-2">
              {TYPE_OPTIONS.map(({ value, label }) => (
                <button
                  key={value}
                  onClick={() => setPostType(value)}
                  disabled={mode === 'edit'}
                  className={[
                    'flex-1 py-2 text-[12px] font-semibold rounded-lg capitalize transition-colors disabled:cursor-not-allowed',
                    postType === value
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-100 text-gray-500 hover:bg-gray-200',
                  ].join(' ')}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Title */}
            <div>
              <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-1">Title *</label>
              <input
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder={postType === 'opportunity' ? 'Opportunity title…' : 'Post title…'}
                className={inputCls.replace('py-2', 'py-2.5') + ' text-[13px]'}
              />
            </div>

            {/* Body */}
            <div>
              <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-1">
                {postType === 'opportunity' ? 'Description' : 'Body'}
              </label>
              <RichTextEditor value={body} onChange={setBody} placeholder="Write your post…" minHeight={100} />
            </div>

            {/* Event fields */}
            {postType === 'event' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-1 flex items-center gap-1">
                    <Calendar size={10} /> Event date
                  </label>
                  <input type="datetime-local" value={eventDate} onChange={e => setEventDate(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-1 flex items-center gap-1">
                    <MapPin size={10} /> Location
                  </label>
                  <input value={eventLocation} onChange={e => setEventLocation(e.target.value)} placeholder="Location…" className={inputCls} />
                </div>
              </div>
            )}

            {/* Opportunity: deadline + field builder */}
            {postType === 'opportunity' && (<>
              {/* Deadline */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-1 flex items-center gap-1">
                  <Calendar size={10} /> Application deadline <span className="font-normal normal-case">(optional)</span>
                </label>
                <input type="date" value={oppDeadline} onChange={e => setOppDeadline(e.target.value)} className={inputCls} />
              </div>

              {/* Field builder */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
                  Application fields
                </label>
                <div className="space-y-2">
                  {draftFields.map((f, idx) => (
                    <div key={f._key} className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-gray-400 font-medium shrink-0">Q{idx + 1}</span>
                        <input
                          value={f.label}
                          onChange={e => updateField(f._key, { label: e.target.value })}
                          placeholder="Question / field label…"
                          className="flex-1 px-2.5 py-1.5 text-[12px] border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
                        />
                        <button onClick={() => removeField(f._key)} className="text-gray-400 hover:text-red-500 transition-colors shrink-0">
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className="flex items-center gap-3 pl-5">
                        <select
                          value={f.field_type}
                          onChange={e => updateField(f._key, { field_type: e.target.value as OppField['field_type'] })}
                          className="px-2.5 py-1 text-[11px] border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-primary-400"
                        >
                          {FIELD_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                        </select>
                        {f.field_type === 'select' && (
                          <input
                            value={f.options.join(', ')}
                            onChange={e => updateField(f._key, { options: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                            placeholder="Options (comma-separated)"
                            className="flex-1 px-2.5 py-1 text-[11px] border border-gray-300 rounded-lg bg-white focus:outline-none"
                          />
                        )}
                        <label className="flex items-center gap-1.5 ml-auto cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={f.required}
                            onChange={e => updateField(f._key, { required: e.target.checked })}
                            className="accent-primary-600"
                          />
                          <span className="text-[11px] text-gray-500">Required</span>
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  onClick={addField}
                  className="mt-2 flex items-center gap-1.5 text-[12px] text-primary-600 hover:text-primary-700 font-medium transition-colors"
                >
                  <Plus size={14} /> Add field
                </button>
              </div>
            </>)}

            {/* Image (not for opportunity) */}
            {postType !== 'opportunity' && (
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-1">Image</label>
                {imagePreview && (
                  <div className="relative mb-2">
                    <img src={imagePreview} alt="" className="w-full max-h-40 object-cover rounded-lg" />
                    <button
                      onClick={() => { setImageFile(null); setImagePreview(null); }}
                      className="absolute top-1.5 right-1.5 bg-black/50 text-white rounded-full p-0.5 hover:bg-black/70"
                    >
                      <X size={12} />
                    </button>
                  </div>
                )}
                <input ref={fileRef} type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                <button
                  onClick={() => fileRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-2 text-[12px] text-gray-500 border border-dashed border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <ImagePlus size={14} /> {imagePreview ? 'Change image' : 'Add image'}
                </button>
              </div>
            )}

            {/* Link */}
            {postType !== 'opportunity' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-1 flex items-center gap-1">
                    <Link size={10} /> Link URL
                  </label>
                  <input value={linkUrl} onChange={e => setLinkUrl(e.target.value)} placeholder="https://…" className={inputCls} />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-1">Link label</label>
                  <input value={linkTitle} onChange={e => setLinkTitle(e.target.value)} placeholder="Label…" className={inputCls} />
                </div>
              </div>
            )}

            {/* Tags */}
            <div>
              <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-1">
                Tags <span className="normal-case font-normal">(comma-separated)</span>
              </label>
              <input value={tags} onChange={e => setTags(e.target.value)} placeholder="e.g. volunteer, internship" className={inputCls} />
            </div>

            {/* Permissions */}
            <div className="flex gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={allowComments} onChange={e => setAllowComments(e.target.checked)} className="accent-primary-600" />
                <span className="text-[12px] text-gray-600">Allow comments</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={allowReactions} onChange={e => setAllowReactions(e.target.checked)} className="accent-primary-600" />
                <span className="text-[12px] text-gray-600">Allow reactions</span>
              </label>
            </div>

            {error && <p className="text-[12px] text-red-500">{error}</p>}
          </div>

          {/* Footer */}
          <div className="px-5 py-4 border-t border-gray-100 flex justify-end gap-2">
            <button onClick={onClose} className="px-4 py-2 text-[13px] text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg transition-colors">
              Cancel
            </button>
            <button
              onClick={submit}
              disabled={saving}
              className="px-4 py-2 text-[13px] font-semibold bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white rounded-lg transition-colors"
            >
              {saving ? 'Saving…' : mode === 'create' ? 'Post' : 'Save changes'}
            </button>
          </div>

        </div>
      </div>
    </>
  );
}
