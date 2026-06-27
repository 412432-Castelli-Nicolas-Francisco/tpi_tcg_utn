import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateLoader, TranslateModule } from '@ngx-translate/core';
import { of } from 'rxjs';
import { DamageBreakdownOverlayComponent } from './damage-breakdown-overlay.component';

class EmptyTranslationLoader implements TranslateLoader {
  getTranslation() { return of({}); }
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

  it('does not render when there is no calculation', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.damage-calc')).toBeNull();
  });
});
