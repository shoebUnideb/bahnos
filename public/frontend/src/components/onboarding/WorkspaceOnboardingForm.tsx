import { useState, useEffect } from 'react';
import { X, Save } from 'lucide-react';
import { onboardingApi } from '../../api/onboarding';
import type { WorkspaceOnboardingQuestion, WorkspaceOnboardingAnswer } from '../../types';
import { decodeQuestion, encodeAnswer, type QuestionType } from '../../utils/surveyQuestion';

interface Props {
  workspaceId: number;
  onClose: () => void;
  onSaved?: () => void;
}

export default function WorkspaceOnboardingForm({ workspaceId, onClose, onSaved }: Props) {
  const [questions, setQuestions] = useState<WorkspaceOnboardingQuestion[]>([]);
  const [answers,   setAnswers]   = useState<Record<number, string | string[]>>({});
  const [saving,    setSaving]    = useState(false);
  const [saved,     setSaved]     = useState(false);
  const [loading,   setLoading]   = useState(true);

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(onClose, 800);
    return () => clearTimeout(t);
  }, [saved, onClose]);

  useEffect(() => {
    Promise.all([
      onboardingApi.getQuestions(workspaceId),
      onboardingApi.getMyResponse(workspaceId),
    ]).then(([qs, existing]) => {
      setQuestions(qs);
      const map: Record<number, string | string[]> = {};
      existing.forEach((a: WorkspaceOnboardingAnswer) => {
        const { type } = decodeQuestion(qs.find(q => q.id === a.question)?.question_text ?? '');
        if (type === 'checkbox') {
          try { map[a.question] = JSON.parse(a.answer_text) as string[]; } catch { map[a.question] = []; }
        } else {
          map[a.question] = a.answer_text;
        }
      });
      setAnswers(map);
    }).catch(() => {}).finally(() => setLoading(false));
  }, [workspaceId]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = questions.map(q => ({
        question:    q.id,
        answer_text: encodeAnswer(answers[q.id] ?? ''),
      }));
      await onboardingApi.submitMyResponse(workspaceId, payload);
      setSaved(true);
      onSaved?.();
    } catch (_) { /* noop */ } finally { setSaving(false); }
  };

  const setAnswer = (qid: number, value: string | string[]) =>
    setAnswers(a => ({ ...a, [qid]: value }));

  const toggleCheckbox = (qid: number, option: string) => {
    const current = (answers[qid] as string[] | undefined) ?? [];
    setAnswer(qid, current.includes(option)
      ? current.filter(v => v !== option)
      : [...current, option]);
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden">

        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-gray-100">
          <div>
            <h2 className="text-[16px] font-bold text-gray-900">Workspace Intake</h2>
            <p className="text-[12px] text-gray-500 mt-0.5">Answer these questions so your coordinator can get to know you.</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors">
            <X size={16} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5 max-h-[60vh] overflow-y-auto">
          {loading ? (
            <p className="text-[13px] text-gray-400 text-center py-4">Loading questions…</p>
          ) : questions.length === 0 ? (
            <p className="text-[13px] text-gray-400 text-center py-4">No questions yet.</p>
          ) : (
            questions.map(q => {
              const { text, type, options } = decodeQuestion(q.question_text);
              return (
                <div key={q.id}>
                  <label className="block text-[12.5px] font-semibold text-gray-800 mb-1.5">
                    {text}
                    {q.required && <span className="text-red-500 ml-1">*</span>}
                  </label>

                  {type === 'short_text' && (
                    <input
                      type="text"
                      value={(answers[q.id] as string) ?? ''}
                      onChange={e => setAnswer(q.id, e.target.value)}
                      className="w-full px-3 py-2 text-[13px] border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400 bg-white"
                      placeholder="Your answer…"
                    />
                  )}

                  {type === 'long_text' && (
                    <textarea
                      rows={3}
                      value={(answers[q.id] as string) ?? ''}
                      onChange={e => setAnswer(q.id, e.target.value)}
                      className="w-full px-3 py-2 text-[13px] border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-primary-400 bg-white"
                      placeholder="Your answer…"
                    />
                  )}

                  {type === 'multiple_choice' && (
                    <div className="space-y-2 mt-1">
                      {options.map((opt, i) => (
                        <label key={i} className="flex items-center gap-2.5 cursor-pointer group">
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            value={opt}
                            checked={(answers[q.id] as string) === opt}
                            onChange={() => setAnswer(q.id, opt)}
                            className="w-4 h-4 accent-primary-600"
                          />
                          <span className="text-[13px] text-gray-700 group-hover:text-gray-900 transition-colors">{opt}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {type === 'checkbox' && (
                    <div className="space-y-2 mt-1">
                      {options.map((opt, i) => {
                        const checked = ((answers[q.id] as string[]) ?? []).includes(opt);
                        return (
                          <label key={i} className="flex items-center gap-2.5 cursor-pointer group">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCheckbox(q.id, opt)}
                              className="w-4 h-4 accent-primary-600 rounded"
                            />
                            <span className="text-[13px] text-gray-700 group-hover:text-gray-900 transition-colors">{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-6 pb-5">
          <button onClick={onClose} className="px-3 py-2 text-[12.5px] text-gray-500 hover:text-gray-700 transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || loading || saved}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white text-[12.5px] font-semibold transition-colors"
          >
            <Save size={13} />
            {saved ? 'Saved!' : saving ? 'Saving…' : 'Save answers'}
          </button>
        </div>
      </div>
    </div>
  );
}
