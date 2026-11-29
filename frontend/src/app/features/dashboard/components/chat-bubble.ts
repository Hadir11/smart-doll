import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Message } from '../../../core/models/api.models';
import { TunisTimePipe } from '../../../core/pipes/tunis-time.pipe';
import { BearLogo } from '../../../shared/ui/bear-logo/bear-logo';

/** Une bulle de conversation : la poupée à gauche, l'enfant à droite. */
@Component({
  selector: 'app-chat-bubble',
  imports: [BearLogo, TunisTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bubble-in flex items-end gap-2" [class.flex-row-reverse]="message().role === 'child'">
      @if (message().role === 'doll') {
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft"><app-bear-logo [size]="28" /></span>
      }
      <div class="bubble max-w-[80%] rounded-3xl px-4 py-2.5 text-sm shadow-card"
           [class]="message().role === 'doll' ? 'bubble-doll rounded-bl-md bg-primary-soft text-navy' : 'bubble-child rounded-br-md bg-primary-dark text-white'">
        <p>{{ message().text }}</p>
        <p class="mt-0.5 text-[11px] opacity-80">{{ message().created_at | tunisTime: 'time' }}</p>
      </div>
    </div>
  `,
})
export class ChatBubble {
  readonly message = input.required<Message>();
}
