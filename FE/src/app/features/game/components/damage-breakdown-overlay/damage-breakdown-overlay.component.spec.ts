import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateLoader, TranslateModule } from '@ngx-translate/core';
import { of } from 'rxjs';
import { DamageBreakdownOverlayComponent } from './damage-breakdown-overlay.component';

class EmptyTranslationLoader implements TranslateLoader {
  getTranslation() {
    return of({ GAME: { DAMAGE_CALC: { ENERGY_BONUS: '{{count}} Energies × {{perEnergy}}' } } });
  }
}

describe('DamageBreakdownOverlayComponent', () => {
  let fixture: ComponentFixture<DamageBreakdownOverlayComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        DamageBreakdownOverlayComponent,
        TranslateModule.forRoot({ loader: { provide: TranslateLoader, useClass: EmptyTranslationLoader } }),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(DamageBreakdownOverlayComponent);
  });

  it('shows the complete Muscle Band and resistance calculation', () => {
    fixture.componentRef.setInput('breakdown', {
      tick: 1,
      attackerName: 'Yveltal-EX',
      defenderName: 'Xerneas-EX',
      attackName: 'Y Cyclone',
      baseDamage: 90,
      preResistanceDamage: 110,
      flatModifier: 20,
      modifierSourceCardId: 'xy1-121',
      weaknessAdded: 0,
      resistanceReduced: 20,
      finalDamage: 90,
    });
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('90');
    expect(text).toContain('Muscle Band');
    expect(text).toContain('+20');
    expect(text).toContain('−20');
    expect(fixture.nativeElement.querySelector('[data-resistance]')).not.toBeNull();
  });

  it('shows how attached energies contribute to variable damage', () => {
    fixture.componentRef.setInput('breakdown', {
      tick: 2,
      attackerName: 'Yveltal-EX',
      defenderName: 'Xerneas-EX',
      attackName: 'Evil Ball',
      baseDamage: 20,
      damageSteps: [
        { kind: 'BASE', sourceKey: 'DAMAGE_BASE', amount: 20, valueBefore: 0, valueAfter: 20 },
        { kind: 'ADD', sourceKey: 'ENERGY_BONUS_BOTH_ACTIVE', amount: 60, valueBefore: 20,
          valueAfter: 80, count: 3, unitAmount: 20 },
      ],
      preResistanceDamage: 80,
      flatModifier: 0,
      modifierSourceCardId: '',
      weaknessAdded: 0,
      resistanceReduced: 0,
      finalDamage: 80,
    });
    fixture.detectChanges();

    const energyBonus = fixture.nativeElement.querySelector('[data-kind="ADD"]');
    expect(energyBonus).not.toBeNull();
    expect(energyBonus?.textContent).toContain('+60');
  });

  it('shows prevention as an explicit structured step', () => {
    fixture.componentRef.setInput('breakdown', {
      tick: 3, attackerName: 'A', defenderName: 'B', attackName: 'Barrier', baseDamage: 40,
      damageSteps: [
        { kind: 'BASE', sourceKey: 'DAMAGE_BASE', amount: 40, valueBefore: 0, valueAfter: 40 },
        { kind: 'PREVENT', sourceKey: 'CARD_EFFECT', amount: -40, valueBefore: 40, valueAfter: 0 },
      ],
      preResistanceDamage: 40, flatModifier: 0, modifierSourceCardId: '', weaknessAdded: 0,
      resistanceReduced: 0, finalDamage: 0,
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-kind="PREVENT"]')).not.toBeNull();
  });

  it('does not render when there is no calculation', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.damage-calc')).toBeNull();
  });
});
