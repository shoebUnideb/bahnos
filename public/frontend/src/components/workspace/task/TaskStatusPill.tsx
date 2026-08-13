import { Circle, Loader2, Clock, AlertCircle, CheckCircle } from 'lucide-react';
import type { SubmissionStatus } from '../../../types';

export const STATUS_STYLE: Record<SubmissionStatus, { label: string; icon: React.ReactNode; pill: string }> = {
  not_started:    { label: 'Not Started',    icon: <Circle      size={12} />, pill: 'bg-gray-50 text-gray-400 border border-gray-200' },
  in_progress:    { label: 'In Progress',    icon: <Loader2     size={12} />, pill: 'bg-gray-50 text-gray-500 border border-gray-200' },
  submitted:      { label: 'Submitted',      icon: <Clock       size={12} />, pill: 'bg-gray-100 text-gray-600 border border-gray-200' },
  needs_revision: { label: 'Needs Revision', icon: <AlertCircle size={12} />, pill: 'bg-gray-100 text-gray-600 border border-gray-300' },
  resubmitted:    { label: 'Resubmitted',    icon: <Clock       size={12} />, pill: 'bg-gray-100 text-gray-600 border border-gray-200' },
  completed:      { label: 'Completed',      icon: <CheckCircle size={12} />, pill: 'bg-gray-800 text-gray-100 border border-gray-800' },
};

export function StatusPill({ s }: { s: SubmissionStatus }) {
  const m = STATUS_STYLE[s];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium ${m.pill}`}>
      {m.icon}{m.label}
    </span>
  );
}
