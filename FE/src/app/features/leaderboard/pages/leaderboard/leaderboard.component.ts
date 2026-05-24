import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-leaderboard',
  template: `
    <section class="p-8 text-center">
      <h2 class="text-2xl font-semibold text-[var(--text-primary)]">Leaderboard</h2>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaderboardComponent {}
