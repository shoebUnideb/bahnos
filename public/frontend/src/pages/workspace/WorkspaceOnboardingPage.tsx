import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, Pencil, Trash2, Search,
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

/* ── Type label ─────────────────────────────────── */
function TypeLabel({ type }: { type: QuestionType }) {
  return <span className="text-[12.5px] text-gray-500">{QUESTION_TYPE_LABELS[type]}</span>;
}

/* ── Question form modal ────────────────────────── */
interface QuestionFormProps {
  initial?: { text: string; type: QuestionType; options: string[]; required: boolean };
  onSave: (data: { text: string; type: QuestionType; options: string[]; required: boolean }) => void;
  onCancel: () => void;
}
function QuestionFormModal({ initial, onSave, onCancel }: QuestionFormProps) {
  const [text,     setText]     = useState(initial?.text     ?? '');
  const [type,     setType]     = useState<QuestionType>(initial?.type     ?? 'short_text');
  const [options,  setOptions]  = useState<string[]>(initial?.options?.length ? initial.options : ['', '']);
  const [required, setRequired] = useState(initial?.required ?? false);
  const [typeOpen, setTypeOpen] = useState(false);
  const dropRef  = useRef<HTMLDivElement>(null);
  const textaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) setTypeOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    const el = textaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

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
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={onCancel}>
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 space-y-4"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-[15px] font-bold text-gray-900">{initial ? 'Edit question' : 'Add question'}</h3>
          <button onClick={onCancel} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 transition-colors">
            <X size={15} />
          </button>
        </div>

        <textarea
          ref={textaRef}
          autoFocus
          rows={1}
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Question text"
          className="w-full px-3 py-2 text-[13px] border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400 resize-none overflow-hidden"
        />

        <div className="flex items-center gap-4 flex-wrap">
          <div className="relative" ref={dropRef}>
            <button
              type="button"
              onClick={() => setTypeOpen(o => !o)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <TypeLabel type={type} />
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
                    <TypeLabel type={t} />
                  </button>
                ))}
              </div>
            )}
          </div>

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
                  className="flex-1 px-3 py-1.5 text-[12.5px] border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400"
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

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleSave}
            disabled={!text.trim()}
            className="px-5 py-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white text-[13px] font-semibold rounded-lg transition-colors"
          >
            Save
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 text-[13px] font-semibold rounded-lg transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Inline answer cell ─────────────────────────── */
function AnswerCell({ raw, type }: { raw: string | undefined; type: QuestionType }) {
  if (!raw?.trim()) return <span className="text-gray-300 text-[12px]">—</span>;

  const decoded = decodeAnswer(raw, type);

  if (type === 'checkbox' && Array.isArray(decoded)) {
    return decoded.length === 0
      ? <span className="text-gray-300 text-[12px]">—</span>
      : <span className="text-[12.5px] text-gray-700">{decoded.join(', ')}</span>;
  }

  return <span className="text-[12.5px] text-gray-700 line-clamp-2">{decoded as string}</span>;
}

/* ── Main page ──────────────────────────────────── */
export default function WorkspaceOnboardingPage() {
  const { workspace, isOwner } = useWorkspace();
  const navigate = useNavigate();
  const [tab,       setTab]       = useState<'form' | 'responses'>('form');
  const [search,    setSearch]    = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingQ,  setEditingQ]  = useState<WorkspaceOnboardingQuestion | null>(null);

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
  const hasAnswered = (s: WorkspaceOnboardingSubmission) => s.answers.some(a => a.answer_text.trim());
  const submittedCount = submissions.filter(hasAnswered).length;

  /* ── handlers ── */
  const handleAdd = async (data: { text: string; type: QuestionType; options: string[]; required: boolean }) => {
    await onboardingApi.createQuestion(workspace.id, {
      question_text: encodeQuestion(data.text, data.type, data.options),
      required: data.required,
    });
    setModalOpen(false);
    refetchQ();
  };

  const handleEdit = async (data: { text: string; type: QuestionType; options: string[]; required: boolean }) => {
    if (!editingQ) return;
    await onboardingApi.updateQuestion(workspace.id, editingQ.id, {
      question_text: encodeQuestion(data.text, data.type, data.options),
      required: data.required,
    });
    setEditingQ(null);
    refetchQ();
  };

  const handleDelete = async (qid: number) => {
    await onboardingApi.deleteQuestion(workspace.id, qid);
    refetchQ();
  };

  return (
    <div>

      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between mb-5 gap-3">
        <div>
          <h1 className="text-[17px] font-bold text-gray-900">Submissions</h1>
          <p className="text-[12px] text-gray-400 mt-0.5">Build an intake form and review member responses.</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {tab === 'responses' && (
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search members…"
                className="pl-8 pr-3 py-2 text-[12.5px] border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-400 w-52"
              />
            </div>
          )}
          {tab === 'form' && (
            <button
              onClick={() => { setModalOpen(true); setEditingQ(null); }}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-primary-600 hover:bg-primary-700 text-white text-[12.5px] font-semibold rounded-lg transition-colors"
            >
              Add question
            </button>
          )}
        </div>
      </div>

      {/* ── Form / Responses tabs ── */}
      <div className="flex items-center gap-4 border-b border-gray-200 mb-5">
        <button
          onClick={() => setTab('form')}
          className={`pb-3 text-[13px] font-medium border-b-2 transition-colors -mb-px ${
            tab === 'form' ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-400 hover:text-gray-600'
          }`}
        >
          Form {questions.length > 0 && `(${questions.length})`}
        </button>
        <button
          onClick={() => setTab('responses')}
          className={`pb-3 text-[13px] font-medium border-b-2 transition-colors -mb-px ${
            tab === 'responses' ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-400 hover:text-gray-600'
          }`}
        >
          Responses {submissions.length > 0 && `(${submittedCount}/${submissions.length})`}
        </button>
      </div>

      {/* ── Form tab: questions table ── */}
      {tab === 'form' && (
        <div className="flex-1 bg-white border border-gray-200 rounded-2xl overflow-hidden">
          {questions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 gap-2">
              <p className="text-[14px] font-medium text-gray-600">No questions yet</p>
              <p className="text-[12.5px] text-gray-400">Click "Add question" to build your intake form.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="w-10 px-5 py-3 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">#</th>
                  <th className="px-4 py-3 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Question</th>
                  <th className="w-36 px-4 py-3 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Type</th>
                  <th className="w-24 px-4 py-3 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Required</th>
                  <th className="w-20 px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {questions.map((q, idx) => (
                  <tr key={q.id} className="hover:bg-gray-50/60 transition-colors group">
                    <td className="px-5 py-3.5">
                      <span className="text-[12px] font-bold text-gray-300">{idx + 1}</span>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-[13px] text-gray-800">{q.decoded.text}</p>
                      {q.decoded.options.length > 0 && (
                        <p className="text-[12px] text-gray-400 mt-0.5">{q.decoded.options.join(', ')}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <TypeLabel type={q.decoded.type} />
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="text-[12.5px] text-gray-500">{q.required ? 'Yes' : 'No'}</span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity justify-end">
                        <button
                          onClick={() => { setEditingQ(q); setModalOpen(false); }}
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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── Responses tab: spreadsheet table ── */}
      {tab === 'responses' && (
        <div className="flex-1 bg-white border border-gray-200 rounded-2xl overflow-hidden">
          {questions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 gap-2">
              <p className="text-[13.5px] font-medium text-gray-600">No form questions yet</p>
              <p className="text-[12.5px] text-gray-400">
                Go to the{' '}
                <button onClick={() => setTab('form')} className="text-primary-600 hover:underline">Form</button>
                {' '}tab to add questions first.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex items-center justify-center h-40">
              <p className="text-[13px] text-gray-400">No members found.</p>
            </div>
          ) : (
            <div className="overflow-x-auto h-full">
              <table className="w-full text-left border-collapse min-w-max">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="sticky left-0 z-10 bg-gray-50 px-5 py-3 text-[11px] font-semibold text-gray-400 uppercase tracking-wider min-w-[180px]">
                      Member
                    </th>
                    <th className="px-4 py-3 text-[11px] font-semibold text-gray-400 uppercase tracking-wider w-28">
                      Status
                    </th>
                    {questions.map(q => (
                      <th key={q.id} className="px-4 py-3 text-[12px] font-semibold text-gray-600 min-w-[160px] max-w-[240px] normal-case">
                        <span className="line-clamp-2 leading-snug">{q.decoded.text}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.map(sub => {
                    const answerMap: Record<number, string> = {};
                    sub.answers.forEach(a => { answerMap[a.question] = a.answer_text; });
                    const submitted = hasAnswered(sub);
                    return (
                      <tr key={sub.student_id} className="hover:bg-gray-50/60 transition-colors">
                        <td className="sticky left-0 z-10 bg-white px-5 py-3 border-r border-gray-100">
                          <div className="flex items-center gap-2.5">
                            <Avatar src={sub.student_picture ?? undefined} name={sub.student_name} size="sm" />
                            <span className="text-[13px] font-semibold text-gray-900 whitespace-nowrap">{sub.student_name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-[12.5px] text-gray-500">{submitted ? 'Submitted' : 'Pending'}</span>
                        </td>
                        {questions.map(q => (
                          <td key={q.id} className="px-4 py-3 max-w-[240px]">
                            <AnswerCell raw={answerMap[q.id]} type={q.decoded.type} />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Add question modal ── */}
      {modalOpen && (
        <QuestionFormModal
          onSave={handleAdd}
          onCancel={() => setModalOpen(false)}
        />
      )}

      {/* ── Edit question modal ── */}
      {editingQ && (() => {
        const dec = decodeQuestion(editingQ.question_text);
        return (
          <QuestionFormModal
            initial={{ text: dec.text, type: dec.type, options: dec.options, required: editingQ.required }}
            onSave={handleEdit}
            onCancel={() => setEditingQ(null)}
          />
        );
      })()}
    </div>
  );
}
