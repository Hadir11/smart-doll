import { Pipe, PipeTransform } from '@angular/core';

/** Pourcentage lisible : 80 → « 80 % », null → « Pas encore pratiqué » (valeur renvoyée par /progress). */
@Pipe({ name: 'percentLabel' })
export class PercentLabelPipe implements PipeTransform {
  transform(percent: number | null | undefined, empty = 'Pas encore pratiqué'): string {
    return percent === null || percent === undefined ? empty : `${percent} %`;
  }
}
