import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { ChildrenService } from './children.service';
import { DollService } from './doll.service';
import { SessionsService } from './sessions.service';
import { TopicsService } from './topics.service';

const api = environment.apiUrl;

describe('Services HTTP', () => {
  let ctrl: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    ctrl = TestBed.inject(HttpTestingController);
  });
  afterEach(() => ctrl.verify());

  it('AuthService.login envoie email et mot de passe, puis garde le jeton', () => {
    const auth = TestBed.inject(AuthService);
    auth.login('test-nesrine@exemple.com', 'pw').subscribe();
    const req = ctrl.expectOne(`${api}/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'test-nesrine@exemple.com', password: 'pw' });
    req.flush({ token: 'tok' });
    expect(auth.token()).toBe('tok');
    expect(sessionStorage.getItem('smartdoll.token')).toBe('tok');
    auth.logout();
    expect(sessionStorage.getItem('smartdoll.token')).toBeNull();
  });

  it('ChildrenService : liste, ajout, modification', () => {
    const s = TestBed.inject(ChildrenService);
    s.list().subscribe();
    ctrl.expectOne(`${api}/children`).flush([]);
    s.add({ name: 'Test', age: 6, doll_id: 'doll1' }).subscribe();
    const post = ctrl.expectOne(`${api}/children`);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ name: 'Test', age: 6, doll_id: 'doll1' });
    post.flush({});
    s.update(3, { name: 'Test2', age: null, doll_id: 'doll1' }).subscribe();
    const put = ctrl.expectOne(`${api}/children/3`);
    expect(put.request.method).toBe('PUT');
    put.flush({});
  });

  it('TopicsService : ajout, modification et suppression', () => {
    const s = TestBed.inject(TopicsService);
    s.add({ title: 'Test', subject: 'math', content: 'c', active: true }).subscribe();
    ctrl.expectOne(`${api}/topics`).flush({});
    s.update(2, { title: 'Test', subject: null, content: 'c', active: false }).subscribe();
    expect(ctrl.expectOne(`${api}/topics/2`).request.method).toBe('PUT');
    s.remove(2).subscribe({ error: () => undefined });
    const del = ctrl.expectOne(`${api}/topics/2`);
    expect(del.request.method).toBe('DELETE');
    del.flush({ detail: 'x' }, { status: 409, statusText: 'Conflict' });
  });

  it('TopicsService.addForChildren : une leçon par enfant, avec son child_id', () => {
    const s = TestBed.inject(TopicsService);
    let result: unknown[] = [];
    s.addForChildren({ title: 'Test', subject: null, content: 'c', active: true }, [1, 2]).subscribe(r => (result = r));
    const first = ctrl.expectOne(`${api}/topics`);
    expect(first.request.body.child_id).toBe(1);
    first.flush({ id: 10, child_id: 1 });
    const second = ctrl.expectOne(`${api}/topics`);   // la 2e requête part après la 1re
    expect(second.request.body.child_id).toBe(2);
    second.flush({ id: 11, child_id: 2 });
    expect(result.length).toBe(2);
  });

  it('DollService : start envoie child_id et topic_id sur doll1', () => {
    const s = TestBed.inject(DollService);
    s.start(1, 2).subscribe();
    const req = ctrl.expectOne(`${api}/doll/doll1/start`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ child_id: 1, topic_id: 2 });
    req.flush({ started: true });
    s.stop().subscribe();
    ctrl.expectOne(`${api}/doll/doll1/stop`).flush({ stopped: true });
    s.status().subscribe();
    ctrl.expectOne(`${api}/doll/doll1/status`).flush({});
  });

  it('SessionsService : liste par enfant, détail et progression', () => {
    const s = TestBed.inject(SessionsService);
    s.list(5).subscribe();
    const list = ctrl.expectOne(r => r.url === `${api}/sessions`);
    expect(list.request.params.get('child_id')).toBe('5');
    list.flush([]);
    s.detail(9).subscribe();
    ctrl.expectOne(`${api}/sessions/9`).flush({});
    s.progress(5).subscribe();
    ctrl.expectOne(`${api}/children/5/progress`).flush([]);
  });
});
