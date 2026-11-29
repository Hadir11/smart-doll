import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, effect, inject, input, signal, viewChild } from '@angular/core';
import type { Chart } from 'chart.js';

/**
 * Graphique en barres Chart.js réutilisable (dashboard et progression).
 * - Chart.js est chargé à la demande, seulement dans le navigateur, et seuls les modules utiles sont inclus (bundle réduit).
 * - Couleurs lues dans les variables CSS de la charte ; barres en dégradé.
 * - Quand les entrées changent, le graphique est mis à jour sans être recréé.
 */
@Component({
  selector: 'app-chart-canvas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative h-64 w-full">
      <canvas #canvas role="img" [attr.aria-label]="ariaLabel()"></canvas>
    </div>
  `,
})
export class ChartCanvas {
  readonly labels = input.required<string[]>();
  readonly values = input.required<(number | null)[]>();
  readonly label = input('');
  readonly unit = input('');                    // ex. « % » ajouté dans l'infobulle
  readonly ariaLabel = input('Graphique');
  readonly yMax = input<number | null>(null);   // ex. 100 pour des pourcentages

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly chart = signal<Chart | null>(null);

  constructor() {
    afterNextRender(async () => {
      const { Chart, BarController, BarElement, CategoryScale, LinearScale, Tooltip } = await import('chart.js');
      Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

      const css = getComputedStyle(document.documentElement);
      const color = (name: string) => css.getPropertyValue(name).trim();
      Chart.defaults.font.family = color('--font-sans');
      Chart.defaults.color = color('--color-muted');

      const created = new Chart(this.canvas().nativeElement, {
        type: 'bar',
        data: {
          labels: this.labels(),
          datasets: [{
            label: this.label(),
            data: this.values(),
            // Dégradé vertical : accent en bas, primaire en haut
            backgroundColor: context => {
              const { ctx, chartArea } = context.chart;
              if (!chartArea) return color('--color-accent');
              const gradient = ctx.createLinearGradient(0, chartArea.bottom, 0, chartArea.top);
              gradient.addColorStop(0, color('--color-accent'));
              gradient.addColorStop(1, color('--color-primary'));
              return gradient;
            },
            borderRadius: 12,
            maxBarThickness: 36,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: color('--color-navy'),
              titleColor: color('--color-surface'),
              bodyColor: color('--color-surface'),
              padding: 12,
              cornerRadius: 12,
              titleFont: { size: 13, weight: 'bold' },
              bodyFont: { size: 14 },
              displayColors: false,
              callbacks: { label: item => `${item.dataset.label ? item.dataset.label + ' : ' : ''}${item.formattedValue}${this.unit()}` },
            },
          },
          scales: {
            y: { beginAtZero: true, max: this.yMax() ?? undefined, ticks: { precision: 0 }, grid: { color: color('--color-line') } },
            x: { grid: { display: false } },
          },
        },
      });
      this.chart.set(created);
    });

    effect(() => {
      const chart = this.chart();
      const labels = this.labels();
      const values = this.values();
      if (!chart) return;
      chart.data.labels = labels;
      chart.data.datasets[0].data = values;
      chart.update();
    });

    inject(DestroyRef).onDestroy(() => this.chart()?.destroy());
  }
}
