import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, effect, inject, input } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { gsap } from 'gsap';

export interface DamageStep {
  kind: 'BASE' | 'ADD' | 'MULTIPLY' | 'REDUCE' | 'PREVENT' | 'DIRECT';
  sourceKey: string;
  amount: number;
  valueBefore: number;
  valueAfter: number;
  factor?: number | null;
  count?: number | null;
  unitAmount?: number | null;
  cardId?: string | null;
  attackName?: string | null;
}

export interface DamageBreakdown {
  tick: number;
  phase?: 'announcement' | 'calculation';
  attackerName: string;
  defenderName: string;
  attackName: string;
  baseDamage: number;
  damageSteps?: DamageStep[];
  preResistanceDamage: number;
  flatModifier: number;
  modifierSourceCardId: string;
  weaknessAdded: number;
  resistanceReduced: number;
  finalDamage: number;
}

@Component({
  selector: 'app-damage-breakdown-overlay',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (breakdown(); as damage) {
      <section class="damage-calc" role="status" aria-live="assertive" aria-atomic="true">
        <div class="damage-calc__eyebrow">{{ 'GAME.DAMAGE_CALC.LIVE' | translate }}</div>
        <h2 class="damage-calc__call" data-call>
          {{ 'GAME.DAMAGE_CALC.ATTACK_CALL' | translate: { attacker: damage.attackerName, attack: damage.attackName } }}
        </h2>
        @if (damage.phase !== 'announcement') {
          <p class="damage-calc__context" data-context>{{ commentary(damage) }}</p>
          <div class="damage-calc__formula">
            @if (damage.damageSteps?.length) {
              @for (step of damage.damageSteps; track $index) {
                <div class="damage-calc__step"
                     [class.damage-calc__step--bonus]="step.kind === 'ADD' || step.kind === 'MULTIPLY'"
                     [class.damage-calc__step--resistance]="step.kind === 'REDUCE' || step.kind === 'PREVENT'"
                     [attr.data-kind]="step.kind" data-step>
                  <span>{{ stepLabel(step) }}</span>
                  <strong>{{ stepValue(step) }}</strong>
                </div>
              }
            } @else {
              <div class="damage-calc__step" data-step>
                <span>{{ 'GAME.DAMAGE_CALC.BASE' | translate }}</span>
                <strong>{{ damage.baseDamage }}</strong>
              </div>
            @if (damage.flatModifier !== 0) {
              <div class="damage-calc__step damage-calc__step--bonus" data-step>
                <span class="damage-calc__source">{{ sourceName(damage.modifierSourceCardId) }}</span>
                <strong>+{{ damage.flatModifier }}</strong>
              </div>
            }
            @if (damage.weaknessAdded > 0) {
              <div class="damage-calc__step damage-calc__step--weakness" data-step>
                <span>{{ 'GAME.DAMAGE_CALC.WEAKNESS' | translate }}</span>
                <strong>+{{ damage.weaknessAdded }}</strong>
              </div>
            }
            @if (damage.resistanceReduced > 0) {
              <div class="damage-calc__step damage-calc__step--resistance" data-step data-resistance>
                <span class="damage-calc__shield">◆</span>
                <span>{{ 'GAME.DAMAGE_CALC.RESISTANCE' | translate }}</span>
                <strong>−{{ damage.resistanceReduced }}</strong>
              </div>
            }
            }
            <div class="damage-calc__equals" data-equals>=</div>
            <div class="damage-calc__final" data-final>
              <span>{{ 'GAME.DAMAGE_CALC.FINAL' | translate }}</span>
              <strong>{{ damage.finalDamage }}</strong>
            </div>
          </div>
          <p class="damage-calc__verdict" data-verdict>
            {{ 'GAME.DAMAGE_CALC.VERDICT' | translate: { defender: damage.defenderName, damage: damage.finalDamage } }}
          </p>
        } @else {
          <p class="damage-calc__waiting" data-waiting>{{ 'GAME.DAMAGE_CALC.RESOLVING' | translate }}</p>
        }
      </section>
    }
  `,
  styles: `
    :host { position: fixed; top: 53%; left: calc(60% + clamp(100px, 6.2vw, 128px)); z-index: 1500; width: clamp(220px, 17vw, 285px); transform: translateY(-50%); pointer-events: none; }
    .damage-calc { width: 100%; padding: 12px; color: #f8fafc; border: 1px solid rgba(147,197,253,.58); border-left: 4px solid #60a5fa; border-radius: 10px; background: linear-gradient(160deg, rgba(5,10,20,.98), rgba(19,35,60,.96)); box-shadow: 0 18px 44px rgba(0,0,0,.68), 0 0 24px rgba(59,130,246,.2), inset 0 1px rgba(255,255,255,.08); backdrop-filter: blur(12px); }
    .damage-calc__eyebrow { margin-bottom: 5px; color: #fbbf24; font-size: .68rem; font-weight: 900; letter-spacing: .18em; text-align: center; text-transform: uppercase; }
    .damage-calc__call { margin: 0; color: #fff; font-size: .88rem; line-height: 1.3; text-align: left; text-wrap: balance; }
    .damage-calc__context { margin: 7px 0 9px; color: #cbd5e1; font-size: .68rem; line-height: 1.35; }
    .damage-calc__formula { display: flex; flex-direction: column; gap: 3px; }
    .damage-calc__step, .damage-calc__final { min-width: 0; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 9px; border-radius: 7px; background: rgba(255,255,255,.055); border: 1px solid rgba(255,255,255,.09); }
    .damage-calc__step span, .damage-calc__final span { font-size: .7rem; font-weight: 700; color: #cbd5e1; }
    strong { font-size: 1rem; line-height: 1; font-variant-numeric: tabular-nums; }
    .damage-calc__step--bonus { border-color: rgba(250,204,21,.45); color: #fde047; }
    .damage-calc__step--weakness { border-color: rgba(248,113,113,.5); color: #fca5a5; }
    .damage-calc__step--resistance { position: relative; overflow: hidden; border-color: rgba(56,189,248,.65); color: #7dd3fc; background: linear-gradient(135deg, rgba(14,116,144,.22), rgba(30,64,175,.22)); }
    .damage-calc__shield { color: #38bdf8 !important; filter: drop-shadow(0 0 7px #38bdf8); }
    .damage-calc__equals { position: relative; align-self: center; width: 34px; height: 20px; margin: 1px 0; overflow: hidden; border: 1px solid rgba(96,165,250,.42); border-radius: 6px; background: linear-gradient(145deg, rgba(15,30,52,.96), rgba(30,64,175,.25)); box-shadow: inset 0 1px rgba(255,255,255,.08), 0 0 12px rgba(59,130,246,.16); color: transparent; font-size: 0; clip-path: polygon(5px 0, calc(100% - 5px) 0, 100% 50%, calc(100% - 5px) 100%, 5px 100%, 0 50%); }
    .damage-calc__equals::before, .damage-calc__equals::after { content: ''; position: absolute; left: 9px; right: 9px; height: 2px; border-radius: 999px; background: linear-gradient(90deg, #60a5fa, #f8fafc 48%, #60a5fa); box-shadow: 0 0 6px rgba(147,197,253,.85); }
    .damage-calc__equals::before { top: 6px; }
    .damage-calc__equals::after { bottom: 6px; }
    .damage-calc__final { border-color: rgba(147,197,253,.5); background: rgba(59,130,246,.16); }
    .damage-calc__final strong { font-size: 1.25rem; color: #fff; text-shadow: 0 0 20px rgba(255,255,255,.35); }
    .damage-calc__verdict { margin: 8px 0 0; color: #f8fafc; font-size: .7rem; font-weight: 700; line-height: 1.35; }
    .damage-calc__waiting { margin: 9px 0 0; color: #93c5fd; font-size: .7rem; }
    @media (max-width: 900px) { :host { top: 50%; left: auto; right: .75rem; width: min(250px, 38vw); } }
    @media (max-width: 640px) { :host { top: auto; left: .75rem; right: .75rem; bottom: calc(var(--hand-zone-h, 112px) + 4.75rem); width: auto; transform: none; } }
  `,
})
export class DamageBreakdownOverlayComponent implements OnDestroy {
  readonly breakdown = input<DamageBreakdown | null>(null);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly translate = inject(TranslateService);
  private timeline: gsap.core.Timeline | null = null;

  constructor() {
    effect(() => {
      const value = this.breakdown();
      if (!value) return;
      queueMicrotask(() => this.animate());
    });
  }

  sourceName(cardId: string): string {
    const names: Record<string, string> = {
      'xy1-121': 'Muscle Band',
      'xy1-119': 'Hard Charm',
      'xy1-114': 'Furfrou · Fur Coat',
      'xy1-63': 'Lunatone · Moonblast',
    };
    return names[cardId] || cardId || this.translate.instant('GAME.DAMAGE_CALC.SOURCE.OTHER_EFFECT');
  }

  stepLabel(step: DamageStep): string {
    if (step.sourceKey === 'CARD_EFFECT' && step.cardId) return this.sourceName(step.cardId);
    const key = `GAME.DAMAGE_CALC.SOURCE.${step.sourceKey}`;
    const translated = this.translate.instant(key, step);
    if (translated !== key) return translated;
    if (step.cardId) return this.sourceName(step.cardId);
    return step.attackName || this.translate.instant('GAME.DAMAGE_CALC.SOURCE.OTHER_EFFECT');
  }

  stepValue(step: DamageStep): string {
    if (step.kind === 'BASE' || step.kind === 'DIRECT') return `${step.valueAfter}`;
    if (step.kind === 'PREVENT') return this.translate.instant('GAME.DAMAGE_CALC.PREVENTED');
    return `${step.amount > 0 ? '+' : '−'}${Math.abs(step.amount)}`;
  }

  commentary(damage: DamageBreakdown): string {
    const tool = damage.flatModifier > 0 && damage.modifierSourceCardId === 'xy1-121';
    if (tool && damage.resistanceReduced > 0) {
      return this.translate.instant('GAME.DAMAGE_CALC.COMMENTARY_TOOL_RESISTANCE', damage);
    }
    if (damage.resistanceReduced > 0) {
      return this.translate.instant('GAME.DAMAGE_CALC.COMMENTARY_RESISTANCE', damage);
    }
    if (damage.weaknessAdded > 0) {
      return this.translate.instant('GAME.DAMAGE_CALC.COMMENTARY_WEAKNESS', damage);
    }
    if (tool) return this.translate.instant('GAME.DAMAGE_CALC.COMMENTARY_TOOL', damage);
    return this.translate.instant('GAME.DAMAGE_CALC.COMMENTARY_STANDARD');
  }

  private animate(): void {
    const root = this.host.nativeElement;
    const panel = root.querySelector('.damage-calc');
    const steps = root.querySelectorAll('[data-step]');
    const resistance = root.querySelector('[data-resistance]');
    const call = root.querySelector('[data-call]');
    const context = root.querySelector('[data-context]');
    const equals = root.querySelector('[data-equals]');
    const final = root.querySelector('[data-final]');
    const verdict = root.querySelector('[data-verdict]');
    if (!panel) return;
    this.timeline?.kill();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.timeline = gsap.timeline({ defaults: { duration: reduced ? 0 : .32, ease: 'power2.out' } })
      .fromTo(panel, { autoAlpha: 0, x: 18, scale: .96 }, { autoAlpha: 1, x: 0, scale: 1 })
      .fromTo(call, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0 });
    if (!final) return;
    this.timeline.fromTo(context, { autoAlpha: 0 }, { autoAlpha: 1 }, '+=0.15')
      .fromTo(steps, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, stagger: reduced ? 0 : .42 })
      .fromTo(equals, { autoAlpha: 0 }, { autoAlpha: 1, duration: reduced ? 0 : .15 });
    if (resistance) {
      this.timeline.fromTo(resistance, { scale: .86 }, { scale: 1.08, repeat: 1, yoyo: true, ease: 'back.out(2)' });
    }
    this.timeline.fromTo(final, { autoAlpha: 0, scale: .72 }, { autoAlpha: 1, scale: 1, ease: 'back.out(1.8)' })
      .fromTo(verdict, { autoAlpha: 0, y: 7 }, { autoAlpha: 1, y: 0 }, '+=0.15');
  }

  ngOnDestroy(): void { this.timeline?.kill(); }
}
