import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SessionDetail } from '../../core/models/api.models';
import { TunisTimePipe } from '../../core/pipes/tunis-time.pipe';
import { SessionsService } from '../../core/services/sessions.service';
import { errorMessage } from '../../core/utils/api-error';
import { Skeleton } from '../../shared/ui/skeleton/skeleton';
import { ConversationPanel } from '../dashboard/components/conversation-panel';

/** Détail d'une session : toute la conversation et les tentatives (GET /sessions/{id}). */
@Component({
  selector: 'app-historique-detail',
  imports: [ConversationPanel, RouterLink, Skeleton, TunisTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-5xl space-y-4">
      <a routerLink="/app/historique" class="inline-flex min-h-11 items-center text-sm font-bold text-primary underline-offset-2 hover:underline">← Retour à l’historique</a>

      @if (error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      } @else if (detail(); as d) {
        <div>
          <h2 class="text-2xl font-extrabold text-navy">{{ d.session.topic }}</h2>
          <p class="page-intro">
            {{ d.session.child }} · {{ d.session.started_at | tunisTime }}
            @if (d.session.ended_at) { → {{ d.session.ended_at | tunisTime: 'time' }} } @else { · en cours }
          </p>
        </div>
        <app-conversation-panel [detail]="d" />
      } @else {
        <app-skeleton [count]="2" [height]="160" />
      }
    </div>
  `,
})
export class HistoriqueDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(SessionsService);

  protected readonly detail = signal<SessionDetail | null>(null);
  protected readonly error = signal('');

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isInteger(id)) {
      this.error.set('Session introuvable.');
      return;
    }
    this.api.detail(id).subscribe({
      next: d => this.detail.set(d),
      error: err => this.error.set(errorMessage(err, { 404: 'Session introuvable.' })),
    });
  }
}
