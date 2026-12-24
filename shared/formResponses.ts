import { isQuestion } from './formLayout';

/** The parts of a saved form field needed to read its answers. */
export interface ResponseField {
  id: string;
  type: string;
  label?: string;
  options?: string[];
  numberVariant?: string;
  rateVariant?: string;
  validation?: { min?: number; max?: number };
}

export type AnswerValue = string | number | boolean | string[] | null;
export interface Answer {
  id: string;
  type: string;
  /** Missing when the field has no label or is no longer on the form. */
  label?: string;
  value: AnswerValue;
  /** The submission has this answer, but the current form has no such field. */
  extra?: boolean;
}

export interface QuestionSummary {
  id: string;
  type: string;
  label?: string;
  kind: 'choice' | 'rating' | 'boolean' | 'number' | 'text';
  answered: number;
  counts?: { value: string; count: number }[];
  average?: number;
  min?: number;
  max?: number;
  recent?: string[];
}

export interface ResponseSummary {
  overview: { total: number; today: number; week: number; latest: string | null };
  /** Responses that match the filters. */
  matching: number;
  /** Responses read for the question breakdown, newest first. */
  analyzed: number;
  days: { date: string; count: number }[];
  questions: QuestionSummary[];
}

const recentAnswers = 5;
const recentLength = 300;

export function parseResponse(responseData: string): Record<string, unknown> {
  try {
    const data = JSON.parse(responseData);
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch {
    // Keep unreadable submissions visible instead of dropping them.
  }
  return { response: responseData };
}

function readValue(value: unknown): AnswerValue {
  if (Array.isArray(value)) {
    const items = value.map(item => typeof item === 'object' ? JSON.stringify(item) : String(item).trim()).filter(Boolean);
    return items.length ? items : null;
  }
  if (typeof value === 'string') return value.trim() || null;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  return value == null ? null : JSON.stringify(value);
}

/** Every question on the form in order, then answers to fields since removed. */
export function readAnswers(fields: ResponseField[], responseData: string): Answer[] {
  const data = new Map(Object.entries(parseResponse(responseData)));
  if (data.get('source') === 'google_signin') {
    // Google sign-ups are saved under fixed names. File them under the form's own questions.
    const move = (from: string, to?: string) => {
      if (!to || !data.has(from)) return;
      data.set(to, data.get(from));
      data.delete(from);
    };
    const name = fields.find(({ type }) => type === 'full-name')?.id;
    move('email', fields.find(({ type }) => type === 'email-input')?.id);
    move('firstName', name && `${name}_first`);
    move('lastName', name && `${name}_last`);
  }
  const take = (key: string) => {
    const value = readValue(data.get(key));
    data.delete(key);
    return value;
  };
  const answers: Answer[] = fields.filter(isQuestion).map(({ id, type, label }) => {
    const whole = take(id);
    const name = type === 'full-name'
      ? [take(`${id}_first`), take(`${id}_last`)].filter(Boolean).join(' ') : '';
    return { id, type, label: label?.trim() || undefined, value: name || whole };
  });
  for (const [id, raw] of data) {
    const value = readValue(raw);
    if (value !== null) answers.push({ id, type: 'text-input', value, extra: true });
  }
  return answers;
}

const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Who sent a response, as far as their answers say. */
export function respondent(answers: Answer[]) {
  const text = (test: (answer: Answer) => boolean) => {
    const found = answers.find(answer => typeof answer.value === 'string' && test(answer));
    return found?.value as string | undefined;
  };
  // Google sign-ups store these keys instead of form fields.
  const google = [text(({ id }) => id === 'firstName'), text(({ id }) => id === 'lastName')].filter(Boolean).join(' ');
  const parts = [text(({ label }) => /^(first name|nombre)$/i.test(label ?? '')),
    text(({ label }) => /^(last name|apellidos?)$/i.test(label ?? ''))].filter(Boolean).join(' ');
  return {
    name: text(({ type }) => type === 'full-name') || google || parts
      || text(({ label }) => /^(your |full |tu )?(name|nombre( completo)?)$/i.test(label ?? '')) || undefined,
    email: text(({ value }) => email.test(value as string)),
  };
}

/** Totals answers one submission at a time so large forms never sit in memory. */
export function summarizeAnswers(fields: ResponseField[]) {
  const questions = fields.filter(isQuestion).map(field => {
    const { id, type, label, options, numberVariant = 'number', validation } = field;
    const kind: QuestionSummary['kind'] =
      type === 'rate-scale' ? 'rating'
      : type === 'boolean-switch' || (type === 'checkbox' && !options?.length) ? 'boolean'
      : ['select', 'radio', 'checkbox'].includes(type) ? 'choice'
      : type === 'number-input' && ['number', 'currency'].includes(numberVariant) ? 'number'
      : 'text';
    const counts = new Map<string, number>();
    if (kind === 'choice') options?.forEach(option => counts.set(option.trim(), 0));
    if (kind === 'boolean') ['true', 'false'].forEach(option => counts.set(option, 0));
    if (kind === 'rating') {
      // Match the limits of the rating control itself.
      const min = Math.max(1, Math.min(10, validation?.min || 1));
      const max = Math.max(min, Math.min(10, validation?.max || 10));
      for (let value = min; value <= max; value++) counts.set(String(value), 0);
    }
    return { id, type, label: label?.trim() || undefined, kind, counts, answered: 0,
      sum: 0, numbers: 0, min: Infinity, max: -Infinity, recent: [] as string[] };
  });
  let analyzed = 0;

  return {
    add(responseData: string) {
      analyzed++;
      const answers = readAnswers(fields, responseData);
      questions.forEach((question, index) => {
        const { value } = answers[index];
        if (value === null) return;
        question.answered++;
        if (question.kind === 'text') {
          if (question.recent.length < recentAnswers) {
            question.recent.push((Array.isArray(value) ? value.join(', ') : String(value)).slice(0, recentLength));
          }
          return;
        }
        if (question.kind === 'number' || question.kind === 'rating') {
          const number = Number(value);
          if (Number.isFinite(number)) {
            question.sum += number;
            question.numbers++;
            question.min = Math.min(question.min, number);
            question.max = Math.max(question.max, number);
          }
          if (question.kind === 'number') return;
        }
        for (const item of new Set(Array.isArray(value) ? value : [String(value)])) {
          question.counts.set(item, (question.counts.get(item) ?? 0) + 1);
        }
      });
    },
    result(): { analyzed: number; questions: QuestionSummary[] } {
      return {
        analyzed,
        questions: questions.map(({ id, type, label, kind, counts, answered, sum, numbers, min, max, recent }) => ({
          id, type, label, kind, answered,
          ...(counts.size ? { counts: topCounts(counts) } : {}),
          ...(numbers ? { average: sum / numbers, min, max } : {}),
          ...(kind === 'text' ? { recent } : {}),
        })),
      };
    },
  };
}

// Anyone can submit values outside the listed options, so bound the list.
function topCounts(counts: Map<string, number>) {
  return [...counts].slice(0, 50).map(([value, count]) => ({ value: value.slice(0, recentLength), count }));
}
