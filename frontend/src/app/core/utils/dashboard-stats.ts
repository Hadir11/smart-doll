import { Child, Progress, SessionSummary } from '../models/api.models';

// Statistiques du tableau de bord : fonctions pures calculées UNIQUEMENT à partir de /sessions et /progress.

export interface DashboardStats {
  sessions: number;        // nombre de sessions de l'enfant
  questions: number;       // total des questions posées
  correct: number;         // total des bonnes réponses
  rate: number | null;     // taux de réussite en % (null s'il n'y a aucune question)
  practiced: number | null; // leçons déjà pratiquées (null si /progress n'a pas pu être lu)
  totalTopics: number | null;
}

export function computeStats(sessions: SessionSummary[], progress: Progress[] | null): DashboardStats {
  const questions = sessions.reduce((n, s) => n + s.questions, 0);
  const correct = sessions.reduce((n, s) => n + s.correct, 0);
  return {
    sessions: sessions.length,
    questions,
    correct,
    rate: questions > 0 ? Math.round((correct / questions) * 100) : null,
    practiced: progress ? progress.filter(p => p.total > 0).length : null,
    totalTopics: progress ? progress.length : null,
  };
}

const WEEK_MS = 7 * 86_400_000;

export interface WeekCount {
  startMs: number;   // début de la tranche de 7 jours
  count: number;     // sessions commencées pendant cette tranche
  questions: number; // questions posées pendant cette tranche
  correct: number;   // bonnes réponses pendant cette tranche
}

/** Totaux par tranche de 7 jours (la dernière tranche se termine à `nowMs`), d'après started_at. */
export function sessionsPerWeek(sessions: SessionSummary[], nowMs: number, weeks = 6): WeekCount[] {
  const buckets: WeekCount[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    buckets.push({ startMs: nowMs - (i + 1) * WEEK_MS, count: 0, questions: 0, correct: 0 });
  }
  for (const s of sessions) {
    const age = nowMs - new Date(s.started_at).getTime();
    if (age < 0 || age >= weeks * WEEK_MS) continue;
    const bucket = buckets[weeks - 1 - Math.floor(age / WEEK_MS)];
    bucket.count++;
    bucket.questions += s.questions;
    bucket.correct += s.correct;
  }
  return buckets;
}

/** Taux de réussite d'une session en % (null si aucune question). */
export function sessionPercent(s: Pick<SessionSummary, 'questions' | 'correct'>): number | null {
  return s.questions > 0 ? Math.round((s.correct / s.questions) * 100) : null;
}

/** Une session avec l'enfant concerné (vue globale du tableau de bord). */
export interface SessionWithChild extends SessionSummary {
  child_id: number;
  child_name: string;
}

/** Résumé d'un enfant pour la carte « Mes enfants ». */
export interface ChildSummary {
  childId: number;
  name: string;
  age: number | null;
  sessions: number;
  questions: number;
  correct: number;
  rate: number | null;        // % de réussite, null s'il n'a répondu à aucune question
  lastAt: string | null;      // date de début de sa dernière session
}

export function childSummary(child: Pick<Child, 'id' | 'name' | 'age'>, sessions: SessionSummary[]): ChildSummary {
  const stats = computeStats(sessions, null);
  const last = sessions.reduce<string | null>((max, s) => (max === null || s.started_at > max ? s.started_at : max), null);
  return {
    childId: child.id, name: child.name, age: child.age,
    sessions: stats.sessions, questions: stats.questions, correct: stats.correct, rate: stats.rate, lastAt: last,
  };
}
