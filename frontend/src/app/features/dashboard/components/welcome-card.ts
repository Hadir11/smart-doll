import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DollStatus } from '../../../core/models/api.models';
import { DollState, StatusHighlight } from '../../../core/directives/status-highlight.directive';
import { TunisTimePipe } from '../../../core/pipes/tunis-time.pipe';
import { DollMood, DollFace } from '../../../shared/ui/doll-face/doll-face';

/**
 * Carte de la poupée : accueil + état en un seul bloc (petite scène décorative : nuages, étoiles, bulles, vagues).
 * Le message, la pastille « En ligne / Occupée / Hors ligne » et le dernier signal (heure de Tunis)
 * viennent de l'état réel de la poupée (/status) : jamais de donnée inventée.
 */
@Component({
  selector: 'app-welcome-card',
  imports: [DollFace, StatusHighlight, TunisTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="relative h-full overflow-hidden rounded-card border border-line bg-linear-to-br from-primary-soft via-white to-primary-soft p-5 shadow-card sm:p-7"
             aria-label="Ma poupée">
      <!-- Décor SVG : purement décoratif -->
      <svg class="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 600 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g fill="var(--color-surface)" opacity="0.9" class="float-slow">
          <rect x="420" y="30" width="90" height="26" rx="13" />
          <circle cx="445" cy="30" r="16" /><circle cx="478" cy="26" r="20" />
        </g>
        <g fill="var(--color-surface)" opacity="0.8">
          <rect x="60" y="150" width="70" height="20" rx="10" />
          <circle cx="82" cy="150" r="12" /><circle cx="106" cy="147" r="15" />
        </g>
        <g fill="var(--color-amber)">
          <path class="float-slow" d="M540 80l4 9 10 1-7.500 6.500 2.500 9.500-9-5.500-9 5.500 2.500-9.500L526 90l10-1z" />
          <path d="M300 22l3 6.500 7 .8-5.200 4.700 1.600 7-6.400-3.800-6.400 3.800 1.600-7-5.200-4.700 7-.8z" opacity="0.8" />
          <path d="M120 40l2.500 5.500 6 .7-4.400 4 1.400 6-5.500-3.300-5.500 3.300 1.400-6-4.400-4 6-.7z" opacity="0.7" />
        </g>
        <g fill="none" stroke="var(--color-accent)" stroke-width="2" opacity="0.55">
          <circle cx="360" cy="150" r="10" /><circle cx="385" cy="125" r="6" /><circle cx="150" cy="100" r="7" />
        </g>
        <path d="M0 200q50-24 100 0t100 0 100 0 100 0 100 0 100 0v20H0z" fill="var(--color-accent)" opacity="0.18" />
        <path d="M0 212q50-18 100 0t100 0 100 0 100 0 100 0 100 0v8H0z" fill="var(--color-primary)" opacity="0.14" />
      </svg>

      <div class="relative flex h-full flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
        <span class="flex h-28 w-28 shrink-0 items-center justify-center rounded-full bg-white shadow-card ring-4 transition-colors"
              [class]="ring()">
          <app-doll-face [mood]="mood()" [size]="88" />
        </span>
        <div class="min-w-0">
          <p class="text-xs font-extrabold uppercase tracking-wide text-primary">Ma poupée</p>
          <h2 class="break-words text-2xl font-extrabold text-navy">{{ title() }}</h2>
          <p class="mt-1 text-sm text-ink" aria-live="polite">{{ message() }}</p>

          <!-- État et dernier signal -->
          <div class="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 sm:justify-start">
            @if (!hasChildren()) {
              <button type="button" (click)="addChild.emit()" class="btn btn-fill">Ajouter un enfant</button>
            } @else if (status(); as s) {
              <span [appStatusHighlight]="state()">
                <span class="h-2 w-2 rounded-full bg-current" [class.pulse-dot]="state() === 'online'" aria-hidden="true"></span>
                {{ label() }}
              </span>
              <span class="text-xs text-muted">Dernier signal : {{ s.last_seen | tunisTime }} (heure de Tunis)</span>
            } @else if (!error()) {
              <span class="text-xs text-muted" role="status">Chargement…</span>
            }
          </div>
          @if (hasChildren() && error()) {
            <p class="mt-1 text-xs font-semibold text-danger-ink" role="alert">
              {{ error() }}
              <button type="button" (click)="retry.emit()" class="ml-1 min-h-11 font-bold underline">Réessayer</button>
            </p>
          }
        </div>
      </div>
    </section>
  `,
})
export class WelcomeCard {
  readonly status = input<DollStatus | null>(null);
  /** Nom choisi par le parent ; sans nom, les textes disent « La poupée » comme avant. */
  readonly dollName = input<string | null>(null);
  /** Faux pour un nouveau compte sans enfant : le serveur ne peut pas encore donner l'état de la poupée. */
  readonly hasChildren = input(true);
  /** Clic sur « Ajouter un enfant » (la page décide de la navigation). */
  readonly addChild = output<void>();
  /** Erreur de lecture de l'état (avec bouton « Réessayer »). */
  readonly error = input('');
  readonly retry = output<void>();

  protected readonly state = computed<DollState>(() => {
    const s = this.status();
    if (!s || !s.online) return 'offline';
    return s.busy || s.session ? 'busy' : 'online';
  });
  /** Anneau autour de la poupée : vert en ligne, ambre occupée, rouge hors ligne. */
  protected readonly ring = computed(() =>
    !this.hasChildren() ? 'ring-primary/30' : ({ offline: 'ring-danger/40', busy: 'ring-amber/60', online: 'ring-success/60' })[this.state()]);
  protected readonly label = computed(() => ({ offline: 'Hors ligne', busy: 'Occupée', online: 'En ligne' })[this.state()]);

  protected readonly mood = computed<DollMood>(() => {
    if (!this.hasChildren()) return 'wink';
    const s = this.status();
    if (!s || !s.online) return 'sleep';
    if (s.session) return 'talk';
    return s.busy ? 'think' : 'wink';
  });

  protected readonly title = computed(() => {
    const s = this.status();
    const who = this.dollName() ?? 'La poupée';
    if (!this.hasChildren()) return this.dollName() ? `Bonjour, je suis ${this.dollName()} !` : 'Bonjour !';
    if (!s) return 'Bonjour !';
    if (!s.online) return `${who} dort`;
    if (s.session) return 'Une leçon est en cours';
    return s.busy ? `${who} est occupée` : `${who} est prête`;
  });

  protected readonly message = computed(() => {
    const s = this.status();
    const who = this.dollName() ?? 'la poupée';
    if (!this.hasChildren()) return `Ajoutez un enfant, puis créez des leçons à lancer avec ${who}.`;
    if (!s) return `Je vérifie si ${who} est réveillée…`;
    if (!s.online) return 'Elle est hors ligne pour le moment. Allumez-la pour lancer une leçon.';
    if (s.session) return `${s.session.child_name} apprend « ${s.session.topic_title} » avec ${who}.`;
    if (s.busy) return 'Elle termine ce qu’elle faisait, encore quelques secondes.';
    return 'Choisissez un enfant et une leçon, puis appuyez sur Démarrer.';
  });
}
