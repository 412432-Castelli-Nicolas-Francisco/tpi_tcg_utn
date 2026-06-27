import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AttachedEnergySummary } from '../../game-board/game.models';
import { energyIconUrl } from '../../utils/energy-icon.utils';

@Component({
  selector: 'app-attached-energy-pip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="energy-pip"
      [class.energy-pip--bench]="variant() === 'bench'"
      [attr.title]="accessibleLabel()"
      [attr.aria-label]="accessibleLabel()"
    >
      <img
        class="energy-pip__icon"
        [src]="energyIconUrl(primaryProvidedType())"
        alt=""
        draggable="false"
      />
      @if (summary().units > 1) {
        <span class="energy-pip__units" aria-hidden="true">×{{ summary().units }}</span>
      }
    </span>
  `,
  styles: `
    :host {
      display: inline-flex;
    }

    .energy-pip {
      position: relative;
      width: 24px;
      height: 24px;
      display: grid;
      place-items: center;
      border: 1px solid rgba(255, 255, 255, .25);
      border-radius: 50%;
      background: rgba(17, 24, 39, .85);
      line-height: 1;
      animation: energy-pip-pop .55s cubic-bezier(.2, .78, .22, 1) both;
    }

    .energy-pip--bench {
      width: 18px;
      height: 18px;
    }

    .energy-pip__icon {
      width: 100%;
      height: 100%;
      display: block;
      border-radius: 50%;
      pointer-events: none;
    }

    .energy-pip__units {
      position: absolute;
      right: -5px;
      bottom: -4px;
      min-width: 14px;
      height: 14px;
      padding-inline: 2px;
      display: grid;
      place-items: center;
      box-sizing: border-box;
      border: 1px solid rgba(255, 255, 255, .82);
      border-radius: 999px;
      background: #111827;
      color: #fff;
      font-size: 8px;
      font-weight: 800;
      line-height: 1;
      text-shadow: 0 1px 1px #000;
      box-shadow: 0 1px 3px rgba(0, 0, 0, .75);
      pointer-events: none;
    }

    .energy-pip--bench .energy-pip__units {
      right: -6px;
      bottom: -5px;
      transform: scale(.88);
    }

    @keyframes energy-pip-pop {
      0% { transform: scale(.3) rotate(0deg); opacity: 0; }
      45% { transform: scale(2.1) rotate(180deg); opacity: 1; filter: brightness(1.7); }
      100% { transform: scale(1) rotate(360deg); opacity: 1; }
    }

    @media (max-width: 640px) {
      .energy-pip {
        width: 18px;
        height: 18px;
      }
    }
  `,
})
export class AttachedEnergyPipComponent {
  readonly summary = input.required<AttachedEnergySummary>();
  readonly variant = input<'active' | 'bench'>('active');
  readonly energyIconUrl = energyIconUrl;

  readonly primaryProvidedType = computed(() => {
    const energy = this.summary();
    return energy.providesAny ? 'Colorless' : (energy.provides[0] ?? energy.cardId);
  });

  readonly accessibleLabel = computed(() => {
    const energy = this.summary();
    const unitLabel = energy.units === 1 ? 'energy unit' : 'energy units';
    return `${energy.name} — ${energy.units} ${unitLabel}`;
  });
}
