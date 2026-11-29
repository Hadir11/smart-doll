import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SessionDetail } from '../../../core/models/api.models';
import { AutoScroll } from '../../../core/directives/auto-scroll.directive';
import { BearLogo } from '../../../shared/ui/bear-logo/bear-logo';
import { AttemptList } from './attempt-list';
import { ChatBubble } from './chat-bubble';

/** Conversation (bulles) et tentatives d'une session. Sert au direct et à l'historique. */
@Component({
  selector: 'app-conversation-panel',
  imports: [AutoScroll, AttemptList, BearLogo, ChatBubble],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid gap-4 lg:grid-cols-2">
      <section class="card" aria-label="Conversation">
        <h3 class="card-title mb-3">Conversation</h3>
        <!-- role="log" + aria-live : les nouveaux messages sont annoncés sans interrompre la lecture -->
        <div class="flex max-h-96 flex-col gap-4 overflow-y-auto scroll-smooth pl-2 pr-3" role="log" aria-live="polite"
             [appAutoScroll]="detail().messages.length + (thinking() ? 1 : 0)">
          @for (m of detail().messages; track $index) {
            <app-chat-bubble [message]="m" />
          } @empty {
            <p class="page-intro">La poupée n’a encore rien dit.</p>
          }
          @if (thinking()) {
            <div class="bubble-in flex items-end gap-2" role="status">
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft"><app-bear-logo [size]="28" /></span>
              <div class="bubble bubble-doll flex items-center gap-1 rounded-3xl rounded-bl-md bg-primary-soft px-4 py-3 shadow-card">
                <span class="thinking-dot h-2 w-2 rounded-full bg-primary"></span>
                <span class="thinking-dot h-2 w-2 rounded-full bg-primary" style="animation-delay: 0.15s"></span>
                <span class="thinking-dot h-2 w-2 rounded-full bg-primary" style="animation-delay: 0.3s"></span>
                <span class="sr-only">La poupée réfléchit…</span>
              </div>
            </div>
          }
        </div>
      </section>

      <section class="card" aria-label="Réponses">
        <h3 class="card-title mb-3">Réponses de l’enfant</h3>
        <app-attempt-list [attempts]="detail().attempts" />
      </section>
    </div>
  `,
})
export class ConversationPanel {
  readonly detail = input.required<SessionDetail>();
  /** Vrai quand la poupée parle ou réfléchit (status.busy). */
  readonly thinking = input(false);
}
