export type QuestionType = 'short_text' | 'long_text' | 'multiple_choice' | 'checkbox';

export interface DecodedQuestion {
  text: string;
  type: QuestionType;
  options: string[];
}

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  short_text:       'Short text',
  long_text:        'Long text',
  multiple_choice:  'Multiple choice',
  checkbox:         'Checkbox',
};

export function decodeQuestion(raw: string): DecodedQuestion {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && 'text' in parsed) {
      return {
        text:    parsed.text    ?? '',
        type:    parsed.type    ?? 'short_text',
        options: parsed.options ?? [],
      };
    }
  } catch { /* not JSON */ }
  return { text: raw, type: 'short_text', options: [] };
}

export function encodeQuestion(text: string, type: QuestionType, options: string[]): string {
  return JSON.stringify({ text, type, options });
}

export function decodeAnswer(raw: string, type: QuestionType): string | string[] {
  if (type === 'checkbox') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as string[];
    } catch { /* fall through */ }
  }
  return raw;
}

export function encodeAnswer(value: string | string[]): string {
  if (Array.isArray(value)) return JSON.stringify(value);
  return value;
}
