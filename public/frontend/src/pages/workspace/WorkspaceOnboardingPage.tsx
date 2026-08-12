import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, Pencil, Trash2, Search, CheckCircle2, AlertCircle,
  ChevronDown, X, GripVertical,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useApiList } from '../../hooks/useApi';
import { onboardingApi } from '../../api/onboarding';
import type { WorkspaceOnboardingSubmission, WorkspaceOnboardingQuestion } from '../../types';
import Avatar from '../../components/ui/Avatar';
import {
  decodeQuestion, encodeQuestion, decodeAnswer,
  QUESTION_TYPE_LABELS,
  type QuestionType,
} from '../../utils/surveyQuestion';

/* ── Type badge ─────────────────────────────────── */
const TYPE_COLORS: Record<QuestionType, string> = {
  short_text:      'bg-blue-50 text-blue-600',
  long_text:       'bg-violet-50 text-violet-600',
  multiple_choice: 'bg-amber-50 text-amber-600',
  checkbox:        'bg-green-50 text-green-600',
};
function TypeBadge({ type }: { type: QuestionType }) {
  return (
    <span className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full ${TYPE_COLORS[type]}`}>
      {QUESTION_TYPE_LABELS[type]}
    </span>
  );
}

/* ── Question form (add / edit) ─────────────────── */
interface QuestionFormProps {
  initial?: { text: string; type: QuestionType; options: string[]; required: boolean };
  onSave: (data: { text: string; type: QuestionType; options: string[]; required: boolean }) => void;
  onCancel: () => void;
}
function QuestionForm({ initial, onSave, onCancel }: QuestionFormProps) {
  const [text,     setText]     = useState(initial?.text     ?? '');
  const [type,     setType]     = useState<QuestionType>(initial?.type     ?? 'short_text');
  const [options,  setOptions]  = useState<string[]>(initial?.options  ?? ['', '']);
  const [required, setRequired] = useState(initial?.required ?? false);
  const [typeOpen, setTypeOpen] = useState(false);
  const dropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) setTypeOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const needsOptions = type === 'multiple_choice' || type === 'checkbox';

  const setOption = (i: number, val: string) =>
    setOptions(prev => prev.map((o, idx) => idx === i ? val : o));
  const addOption = () => setOptions(prev => [...prev, '']);
  const removeOption = (i: number) => setOptions(prev => prev.filter((_, idx) => idx !== i));

  const handleSave = () => {
    if (!text.trim()) return;
    const cleanedOptions = needsOptions ? options.filter(o => o.trim()) : [];
    onSave({ text: text.trim(), type, options: cleanedOptions, required });
  };

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
      {/* Question text */}
      <input
        autoFocus
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder="Question text"
        className="w-full px-3 py-2 text-[13px] border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-400"
      />

      {/* Type selector + required */}
      <div className="flex items-center gap-3 flex-wrap">
        {/* Type dropdown */}
        <div className="relative" ref={dropRef}>
          <button
            type="button"
            onClick={() => setTypeOpen(o => !o)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <TypeBadge type={type} />
            <ChevronDown size={13} className={`text-gray-400 transition-transform ${typeOpen ? 'rotate-180' : ''}`} />
          </button>
          {typeOpen && (
            <div className="absolute z-20 mt-1 left-0 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden w-44">
              {(Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => { setType(t); setTypeOpen(false); }}
                  className={`w-full text-left px-3 py-2 text-[12.5px] hover:bg-gray-50 flex items-center gap-2 ${type === t ? 'font-semibold' : ''}`}
                >
                  <TypeBadge type={t} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Required toggle */}
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <button
            type="button"
            onClick={() => setRequired(r => !r)}
            className={`w-9 h-5 rounded-full transition-colors relative ${required ? 'bg-primary-600' : 'bg-gray-200'}`}
          >
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${required ? 'left-4.5' : 'left-0.5'}`} />
          </button>
          <span className="text-[12px] text-gray-600">Required</span>
        </label>
      </div>

      {/* Options editor for MC / checkbox */}
      {needsOptions && (
        <div className="space-y-1.5">
          <p className="text-[11.5px] font-semibold text-gray-500 uppercase tracking-wide">Options</p>
          {options.map((opt, i) => (
            <div key={i} className="flex items-center gap-2">
              <GripVertical size={13} className="text-gray-300 shrink-0" />
              <input
                value={opt}
                onChange={e => setOption(i, e.target.value)}
                placeholder={`Option ${i + 1}`}
                className="flex-1 px-3 py-1.5 text-[12.5px] border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-400"
              />
              {options.length > 2 && (
                <button type="button" onClick={() => removeOption(i)} className="text-gray-400 hover:text-red-500 transition-colors">
                  <X size={13} />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={addOption}
            className="text-[12px] text-primary-600 hover:text-primary-800 font-medium flex items-center gap-1 mt-1 transition-colors"
          >
            <Plus size={12} /> Add option
          </button>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={handleSave}
          disabled={!text.trim()}
          className="px-4 py-1.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white text-[12.5px] font-semibold rounded-lg transition-colors"
        >
          Save
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 text-[12.5px] font-semibold rounded-lg transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

/* ── Answer renderer ────────────────────────────── */
function AnswerView({ raw, type }: { raw: string | undefined; type: QuestionType }) {
  if (!raw?.trim()) return <p className="text-[12.5px] text-gray-400 italic">No answer</p>;

  const decoded = decodeAnswer(raw, type);

  if (type === 'checkbox' && Array.isArray(decoded)) {
    return (
      <div className="flex flex-wrap gap-1.5 mt-0.5">
        {decoded.length === 0
          ? <p className="text-[12.5px] text-gray-400 italic">No answer</p>
          : decoded.map((v, i) => (
              <span key={i} className="px-2 py-0.5 bg-green-50 text-green-700 text-[12px] font-medium rounded-full border border-green-200">{v}</span>
            ))
        }
      </div>
    );
  }

  if (type === 'multiple_choice') {
    return (
      <span className="inline-block px-2.5 py-0.5 bg-amber-50 text-amber-700 text-[12.5px] font-medium rounded-full border border-amber-200 mt-0.5">
        {decoded as string}
      </span>
    );
  }

  return <p className="text-[13px] text-gray-800 whitespace-pre-wrap mt-0.5">{decoded as string}</p>;
}

/* ── Main page ──────────────────────────────────── */
export default function WorkspaceOnboardingPage() {
  const { workspace, isOwner } = useWorkspace();
  const navigate = useNavigate();
  const [tab,       setTab]       = useState<'form' | 'responses'>('form');
  const [search,    setSearch]    = useState('');
  const [adding,    setAdding]    = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  useEffect(() => {
    if (workspace && !isOwner) navigate(`/w/${workspace.slug}`, { replace: true });
  }, [workspace?.id, isOwner, navigate]);

  const { data: rawQuestions, refetch: refetchQ } = useApiList<WorkspaceOnboardingQuestion>(
    () => (workspace ? onboardingApi.getQuestions(workspace.id) : Promise.resolve([])),
    [workspace?.id]
  );
  const { data: submissions, refetch: refetchS } = useApiList<WorkspaceOnboardingSubmission>(
    () => (workspace ? onboardingApi.getSubmissions(workspace.id) : Promise.resolve([])),
    [workspace?.id]
  );

  if (!workspace || !isOwner) return null;

  const questions = rawQuestions.map(q => ({ ...q, decoded: decodeQuestion(q.question_text) }));
  const filtered  = submissions.filter(s =>
    !search || s.student_name.toLowerCase().includes(search.toLowerCase())
  );

  /* ── handlers ── */
  const handleAdd = async (data: { text: string; type: QuestionType; options: string[]; required: boolean }) => {
    await onboardingApi.createQuestion(workspace.id, {
      question_text: encodeQuestion(data.text, data.type, data.options),
      required: data.required,
    });
    setAdding(false);
    refetchQ();
  };

  const handleEdit = async (q: WorkspaceOnboardingQuestion, data: { text: string; type: QuestionType; options: string[]; required: boolean }) => {
    await onboardingApi.updateQuestion(workspace.id, q.id, {
      question_text: encodeQuestion(data.text, data.type, data.options),
      required: data.required,
    });
    setEditingId(null);
    refetchQ();
  };

  const handleDelete = async (qid: number) => {
    await onboardingApi.deleteQuestion(workspace.id, qid);
    refetchQ();
  };

  const hasAnswered = (s: WorkspaceOnboardingSubmission) => s.answers.some(a => a.answer_text.trim());

  return (
    <div className="max-w-3xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
        <div className="flex items-center gap-2">
          {(['form', 'responses'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-1.5 rounded-lg text-[13px] font-semibold transition-colors ${
                tab === t
                  ? 'bg-primary-600 text-white'
                  : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {t === 'form' ? 'Form' : `Responses${submissions.length > 0 ? ` (${submissions.filter(hasAnswered).length}/${submissions.length})` : ''}`}
            </button>
          ))}
        </div>

        {tab === 'form' && !adding && (
          <button
            onClick={() => { setAdding(true); setEditingId(null); }}
            className="flex items-center gap-1.5 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-[13px] font-semibold rounded-lg transition-colors"
          >
            <Plus size={14} /> Add question
          </button>
        )}
        {tab === 'responses' && (
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search members…"
              className="pl-8 pr-3 py-1.5 text-[12.5px] border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-400 w-48"
            />
          </div>
        )}
      </div>

      {/* ── Form tab ── */}
      {tab === 'form' && (
        <div className="space-y-3">
          {adding && (
            <QuestionForm onSave={handleAdd} onCancel={() => setAdding(false)} />
          )}

          {questions.length === 0 && !adding ? (
            <div className="bg-white border border-gray-200 rounded-xl p-10 text-center">
              <div className="w-12 h-12 bg-primary-50 rounded-xl flex items-center justify-center mx-auto mb-3">
                <Plus size={22} className="text-primary-600" />
              </div>
              <p className="text-[14px] font-semibold text-gray-700 mb-1">No questions yet</p>
              <p className="text-[12.5px] text-gray-400">Click "Add question" to build your intake form.</p>
            </div>
          ) : (
            questions.map((q, idx) => (
              <div key={q.id}>
                {editingId === q.id ? (
                  <QuestionForm
                    initial={{ text: q.decoded.text, type: q.decoded.type, options: q.decoded.options, required: q.required }}
                    onSave={data => handleEdit(q, data)}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 flex items-start gap-3 group">
                    <span className="text-[12px] font-bold text-gray-300 mt-0.5 w-5 shrink-0 text-right">{idx + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13.5px] font-medium text-gray-800 leading-snug">{q.decoded.text}</p>
                      {q.decoded.options.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {q.decoded.options.map((o, i) => (
                            <span key={i} className="text-[11.5px] text-gray-500 bg-gray-100 rounded-full px-2 py-0.5">{o}</span>
                          ))}
                        </div>
                      )}
                      <div className="flex items-center gap-2 mt-1.5">
                        <TypeBadge type={q.decoded.type} />
                        {q.required && (
                          <span className="text-[10.5px] font-semibold text-red-500">Required</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                      <button
                        onClick={() => { setEditingId(q.id); setAdding(false); }}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={() => handleDelete(q.id)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* ── Responses tab ── */}
      {tab === 'responses' && (
        <div className="space-y-4">
          {questions.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
              <p className="text-[13.5px] font-semibold text-gray-600 mb-1">No form questions yet</p>
              <p className="text-[12.5px] text-gray-400">
                Go to the{' '}
                <button onClick={() => setTab('form')} className="text-primary-600 hover:underline font-medium">Form</button>
                {' '}tab to add questions first.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-[13px] text-gray-400 text-center py-10">No members found.</p>
          ) : (
            filtered.map(sub => {
              const answerMap: Record<number, string> = {};
              sub.answers.forEach(a => { answerMap[a.question] = a.answer_text; });
              const submitted = hasAnswered(sub);
              return (
                <div key={sub.student_id} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                  <div className="flex items-center gap-3 px-5 py-3 border-b border-gray-100 bg-gray-50">
                    <Avatar src={sub.student_picture ?? undefined} name={sub.student_name} size="sm" />
                    <span className="flex-1 text-[13px] font-semibold text-gray-900">{sub.student_name}</span>
                    {submitted ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-green-100 text-green-700">
                        <CheckCircle2 size={11} /> Submitted
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-500">
                        <AlertCircle size={11} /> Not submitted
                      </span>
                    )}
                  </div>
                  <div className="px-5 py-4 space-y-4">
                    {questions.map(q => (
                      <div key={q.id}>
                        <div className="flex items-center gap-2 mb-1">
                          <p className="text-[12px] font-semibold text-gray-600">{q.decoded.text}</p>
                          <TypeBadge type={q.decoded.type} />
                        </div>
                        <AnswerView raw={answerMap[q.id]} type={q.decoded.type} />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
