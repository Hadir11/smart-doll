import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { SessionDetail } from '../models/api.models';
import { LiveLessonService, POLL_MS } from './live-lesson.service';
import { SessionsService } from './sessions.service';
import { TopicsService } from './topics.service';

const api = environment.apiUrl;
const statusUrl = `${api}/doll/${environment.dollId}/status`;

describe('Caches en mémoire', () => {
  let ctrl: HttpTestingController;
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    ctrl = TestBed.inject(HttpTestingController);
  });
  afterEach(() => ctrl.verify());

  it('TopicsService.cached ne recharge pas la liste, sauf après une modification', () => {
    const s = TestBed.inject(TopicsService);
    s.cached().subscribe();
    ctrl.expectOne(`${api}/topics`).flush([]);
    s.cached().subscribe();                         // servi par le cache : aucune requête
    ctrl.expectNone(`${api}/topics`);

    s.add({ title: 'Test', subject: null, content: 'c', active: true }).subscribe();
    ctrl.expectOne(`${api}/topics`).flush({});
    s.cached().subscribe();                         // cache invalidé : nouvelle requête
    ctrl.expectOne(`${api}/topics`).flush([]);
  });

  it('SessionsService.progressCached ne recharge pas, sauf après invalidateProgress', () => {
    const s = TestBed.inject(SessionsService);
    s.progressCached(4).subscribe();
    ctrl.expectOne(`${api}/children/4/progress`).flush([]);
    s.progressCached(4).subscribe();
    ctrl.expectNone(`${api}/children/4/progress`);

    s.invalidateProgress();
    s.progressCached(4).subscribe();
    ctrl.expectOne(`${api}/children/4/progress`).flush([]);
  });
});

describe('LiveLessonService (polling)', () => {
  const session = { id: 5, child_id: 1, child_name: 'Test', topic_id: 2, topic_title: 'Test', question_number: 1 };
  const detail: SessionDetail = {
    session: { id: 5, started_at: '2026-11-29T10:00:00+00:00', ended_at: null, topic: 'Test', child: 'Test' },
    messages: [], attempts: [],
  };
  const status = (s: typeof session | null) => ({ online: true, last_seen: null, busy: !!s, session: s });
  let ctrl: HttpTestingController;
  let live: LiveLessonService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [LiveLessonService, provideHttpClient(), provideHttpClientTesting()] });
    ctrl = TestBed.inject(HttpTestingController);
    live = TestBed.inject(LiveLessonService);
  });
  afterEach(() => {
    live.ngOnDestroy();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('suit la leçon, charge le résultat quand la session disparaît, puis s’arrête à la destruction', () => {
    live.begin();
    vi.advanceTimersByTime(0);
    ctrl.expectOne(statusUrl).flush(status(session));
    ctrl.expectOne(`${api}/sessions/5`).flush(detail);
    expect(live.live()).toEqual(detail);

    vi.advanceTimersByTime(POLL_MS);
    ctrl.expectOne(statusUrl).flush(status(null));          // session null après en avoir vu une = leçon finie
    ctrl.expectOne(`${api}/sessions/5`).flush(detail);       // résultat final
    expect(live.result()).toEqual(detail);
    expect(live.live()).toBeNull();
    expect(live.lessonsFinished()).toBe(1);

    live.ngOnDestroy();
    vi.advanceTimersByTime(POLL_MS * 3);
    ctrl.expectNone(statusUrl);
  });

  it('ne conclut pas à la fin de leçon tant qu’aucune session n’a été vue (délai de grâce après start)', () => {
    live.begin();
    live.markStarting();
    vi.advanceTimersByTime(0);
    ctrl.expectOne(statusUrl).flush(status(null));
    expect(live.starting()).toBe(true);
    expect(live.result()).toBeNull();
  });

  it('met le polling en pause quand l’onglet est caché et le reprend au retour', () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    live.begin();
    vi.advanceTimersByTime(POLL_MS * 3);
    ctrl.expectNone(statusUrl);                              // onglet caché : aucune requête

    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(0);
    ctrl.expectOne(statusUrl).flush(status(null));           // reprise immédiate
  });
});
