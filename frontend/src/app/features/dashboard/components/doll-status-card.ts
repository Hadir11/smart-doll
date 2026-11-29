import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DollStatus } from '../../../core/models/api.models';
import { DollState, StatusHighlight } from '../../../core/directives/status-highlight.directive';
import { TunisTimePipe } from '../../../core/pipes/tunis-time.pipe';
import { DollFace, DollMood } from '../../../shared/ui/doll-face/doll-face';

/** État de la poupée : humeur de la mascotte, en ligne / occupée / hors ligne et dernier signal (heure de Tunis). */
@Component({
  selector: 'app-doll-status-card',
  imports: [DollFace, StatusHighlight, TunisTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card card-hover relative overflow-hidden" aria-label="État de la poupée">
      <span class="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary-soft" aria-hidden="true"></span>
      <div class="relative flex items-center gap-4">
        <span class="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary-soft ring-4 transition-colors"
              [class]="ring()">
          <app-doll-face [mood]="mood()" [size]="48" />
        </span>
        <div class="min-w-0 flex-1">
          <h2 class="card-title">Ma poupée</h2>
          @if (status(); as s) {
            <p class="text-xs text-muted">Dernier signal : {{ s.last_seen | tunisTime }} (heure de Tunis)</p>
          } @else if (error()) {
            <p class="text-xs font-semibold text-danger-ink" role="alert">
              {{ error() }}
              <button type="button" (click)="retry.emit()" class="ml-1 min-h-11 font-bold underline">Réessayer</button>
            </p>
          } @else {
            <p class="text-xs text-muted" role="status">Chargement…</p>
          }
        </div>
        @if (status()) {
          <span [appStatusHighlight]="state()">
            <span class="h-2 w-2 rounded-full bg-current" [class.pulse-dot]="state() === 'online'" aria-hidden="true"></span>
            {{ label() }}
          </span>
        }
      </div>
      @if (status() && error()) {
        <p class="relative mt-2 text-xs font-semibold text-danger-ink" role="alert">
          {{ error() }}
          <button type="button" (click)="retry.emit()" class="ml-1 min-h-11 font-bold underline">Réessayer</button>
        </p>
      }
    </section>
  `,
})
export class DollStatusCard {
  readonly status = input<DollStatus | null>(null);
  readonly error = input('');
  readonly retry = output<void>();

  protected readonly state = computed<DollState>(() => {
    const s = this.status();
    if (!s || !s.online) return 'offline';
    return s.busy || s.session ? 'busy' : 'online';
  });
  protected readonly mood = computed<DollMood>(() => {
    const s = this.status();
    if (!s || !s.online) return 'sleep';
    if (s.session) return 'talk';
    return s.busy ? 'think' : 'awake';
  });
  /** Anneau autour de la poupée : vert en ligne, ambre occupée, rouge hors ligne. */
  protected readonly ring = computed(() => ({ offline: 'ring-danger/40', busy: 'ring-amber/60', online: 'ring-success/60' })[this.state()]);
  protected readonly label = computed(() => ({ offline: 'Hors ligne', busy: 'Occupée', online: 'En ligne' })[this.state()]);
}
