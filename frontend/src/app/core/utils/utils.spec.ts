import { HttpErrorResponse } from '@angular/common/http';
import { Progress, SessionSummary } from '../models/api.models';
import { TunisTimePipe } from '../pipes/tunis-time.pipe';
import { PercentLabelPipe } from '../pipes/percent.pipe';
import { errorMessage } from './api-error';
import { childSummary, computeStats, sessionsPerWeek } from './dashboard-stats';

const session = (id: number, started_at: string, questions: number, correct: number): SessionSummary =>
  ({ id, started_at, ended_at: null, topic: 'Test', questions, correct });

describe('errorMessage', () => {
  it('traduit les codes HTTP en français', () => {
    expect(errorMessage(new HttpErrorResponse({ status: 0 }))).toContain('serveur');
    expect(errorMessage(new HttpErrorResponse({ status: 503 }))).toBe('Serveur indisponible.');
    expect(errorMessage(new HttpErrorResponse({ status: 409, error: { detail: 'Occupée' } }))).toBe('Occupée');
  });
  it('utilise les messages personnalisés en priorité', () => {
    expect(errorMessage(new HttpErrorResponse({ status: 401 }), { 401: 'Email ou mot de passe incorrect.' })).toBe('Email ou mot de passe incorrect.');
  });
  it('affiche la liste d’erreurs d’un 422', () => {
    const err = new HttpErrorResponse({ status: 422, error: { detail: [{ msg: 'trop court' }] } });
    expect(errorMessage(err)).toContain('trop court');
  });
});

describe('dashboard-stats', () => {
  it('calcule les totaux et le taux de réussite', () => {
    const progress = [{ total: 2 }, { total: 0 }] as Progress[];
    const stats = computeStats([session(1, '2026-11-01T10:00:00Z', 5, 4), session(2, '2026-11-02T10:00:00Z', 5, 1)], progress);
    expect(stats).toEqual({ sessions: 2, questions: 10, correct: 5, rate: 50, practiced: 1, totalTopics: 2 });
  });
  it('taux null sans question', () => {
    expect(computeStats([], []).rate).toBeNull();
  });
  it('regroupe les sessions par semaine d’après started_at', () => {
    const now = Date.parse('2026-11-29T12:00:00Z');
    const weeks = sessionsPerWeek([
      session(1, '2026-11-28T12:00:00Z', 1, 1),   // cette semaine
      session(2, '2026-11-27T12:00:00Z', 1, 1),   // cette semaine
      session(3, '2026-11-18T12:00:00Z', 1, 1),   // semaine précédente
      session(4, '2025-01-01T12:00:00Z', 1, 1),   // trop ancienne : ignorée
    ], now);
    expect(weeks.map(w => w.count)).toEqual([0, 0, 0, 0, 1, 2]);
  });
});

describe('pipes', () => {
  it('tunisTime convertit l’UTC en heure de Tunis', () => {
    const pipe = new TunisTimePipe();
    expect(pipe.transform('2026-11-29T10:00:00+00:00', 'time')).toBe('11:00');
    expect(pipe.transform(null)).toBe('—');
  });
  it('percentLabel gère le null', () => {
    const pipe = new PercentLabelPipe();
    expect(pipe.transform(80)).toBe('80 %');
    expect(pipe.transform(null)).toBe('Pas encore pratiqué');
  });
});

describe('childSummary', () => {
  const s = (id: number, started_at: string, questions: number, correct: number): SessionSummary =>
    ({ id, started_at, ended_at: null, topic: 'T', questions, correct });

  it('résume les sessions d’un enfant : totaux, taux et dernière leçon', () => {
    const r = childSummary({ id: 2, name: 'Baya', age: 4 }, [s(1, '2026-11-01T10:00:00Z', 4, 3), s(2, '2026-11-05T10:00:00Z', 6, 3)]);
    expect(r).toEqual({ childId: 2, name: 'Baya', age: 4, sessions: 2, questions: 10, correct: 6, rate: 60, lastAt: '2026-11-05T10:00:00Z' });
  });

  it('enfant sans session : pas de taux ni de date', () => {
    const r = childSummary({ id: 3, name: 'Lina', age: null }, []);
    expect(r.sessions).toBe(0);
    expect(r.rate).toBeNull();
    expect(r.lastAt).toBeNull();
  });
});
