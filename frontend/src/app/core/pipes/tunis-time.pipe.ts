import { Pipe, PipeTransform } from '@angular/core';

export type TunisFormat = 'datetime' | 'time';

/**
 * Affiche une date ISO à l'heure de Tunis, quelle que soit l'heure du PC :
 * {{ session.startedAt | tunisTime }}  →  « 28 nov. 2026, 14:05 »
 * Un pipe pur ne se recalcule que si son entrée change : c'est rapide.
 */
@Pipe({ name: 'tunisTime' })
export class TunisTimePipe implements PipeTransform {
  transform(iso: string | null | undefined, format: TunisFormat = 'datetime'): string {
    if (!iso) return '—';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    const options: Intl.DateTimeFormatOptions = { timeZone: 'Africa/Tunis' };
    if (format === 'time') Object.assign(options, { hour: '2-digit', minute: '2-digit' });
    else Object.assign(options, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    return new Intl.DateTimeFormat('fr-FR', options).format(date);
  }
}
