import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Parent } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { MainLayout } from './main-layout';

const me: Parent = { id: 1, email: 'a@b.c', name: null, phone: null, avatar: null, created_at: null, doll_name: null, doll_name_asked: false };

describe('MainLayout : nom de la poupée', () => {
  let ctrl: HttpTestingController;

  function setup(profile: Partial<Parent>) {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    ctrl = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).login('a@b.c', 'pw').subscribe();
    ctrl.expectOne(`${environment.apiUrl}/auth/login`).flush({ token: 'tok' });
    const fixture = TestBed.createComponent(MainLayout);
    fixture.detectChanges();
    ctrl.expectOne(`${environment.apiUrl}/children`).flush([]);
    ctrl.expectOne(`${environment.apiUrl}/me`).flush({ ...me, ...profile });
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }
  afterEach(() => ctrl.verify());

  it('un nouveau parent voit la fenêtre ; la barre latérale affiche « Smart Doll » en attendant', () => {
    const { el } = setup({});
    expect(el.querySelector('app-doll-name-dialog')).not.toBeNull();
    expect(el.querySelector('aside')!.textContent).toContain('Smart Doll');
  });

  it('« Plus tard » ferme la fenêtre ; le nom reste « Smart Doll »', () => {
    const { el, fixture } = setup({});
    [...el.querySelectorAll<HTMLButtonElement>('app-doll-name-dialog button')].find(b => b.textContent?.trim() === 'Plus tard')!.click();
    ctrl.expectOne(`${environment.apiUrl}/me/doll-name`).flush({ ...me, doll_name_asked: true });
    fixture.detectChanges();
    expect(el.querySelector('app-doll-name-dialog')).toBeNull();
    expect(el.querySelector('aside')!.textContent).toContain('Smart Doll');
  });

  it('le nom choisi remplace « Smart Doll » dans la barre latérale', () => {
    const { el, fixture } = setup({});
    const input = el.querySelector<HTMLInputElement>('#doll-name')!;
    input.value = 'Luna';
    input.dispatchEvent(new Event('input'));
    el.querySelector('app-doll-name-dialog form')!.dispatchEvent(new Event('submit'));
    ctrl.expectOne(`${environment.apiUrl}/me/doll-name`).flush({ ...me, doll_name: 'Luna', doll_name_asked: true });
    fixture.detectChanges();
    expect(el.querySelector('app-doll-name-dialog')).toBeNull();
    const brand = el.querySelector('aside')!.textContent ?? '';
    expect(brand).toContain('Luna');
    expect(brand).not.toContain('Smart Doll');
  });

  it('un parent déjà interrogé ne revoit pas la fenêtre ; son nom est affiché', () => {
    const { el } = setup({ doll_name: 'Luna', doll_name_asked: true });
    expect(el.querySelector('app-doll-name-dialog')).toBeNull();
    expect(el.querySelector('aside')!.textContent).toContain('Luna');
  });
});
