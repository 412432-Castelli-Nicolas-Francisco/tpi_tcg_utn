import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AttachedEnergySummary } from '../../game-board/game.models';
import { AttachedEnergyPipComponent } from './attached-energy-pip.component';

const summary = (units: number): AttachedEnergySummary => ({
  cardId: 'xy1-130',
  name: 'Double Colorless Energy',
  kind: 'SPECIAL',
  provides: ['Colorless'],
  units,
  providesAny: false,
});

describe('AttachedEnergyPipComponent', () => {
  let fixture: ComponentFixture<AttachedEnergyPipComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AttachedEnergyPipComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(AttachedEnergyPipComponent);
  });

  it('shows a multiplier for an energy card that provides multiple units', () => {
    fixture.componentRef.setInput('summary', summary(2));
    fixture.detectChanges();

    const pip = fixture.nativeElement.querySelector('.energy-pip') as HTMLElement;
    const badge = fixture.nativeElement.querySelector('.energy-pip__units') as HTMLElement;

    expect(badge.textContent?.trim()).toBe('×2');
    expect(pip.getAttribute('aria-label')).toBe('Double Colorless Energy — 2 energy units');
  });

  it('does not show a multiplier for a one-unit energy card', () => {
    fixture.componentRef.setInput('summary', {
      ...summary(1),
      cardId: 'xy1-138',
      name: 'Darkness Energy',
      kind: 'BASIC',
      provides: ['Darkness'],
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.energy-pip__units')).toBeNull();
  });

  it('uses the compact bench variant without changing the unit count', () => {
    fixture.componentRef.setInput('summary', summary(3));
    fixture.componentRef.setInput('variant', 'bench');
    fixture.detectChanges();

    const pip = fixture.nativeElement.querySelector('.energy-pip') as HTMLElement;
    expect(pip.classList).toContain('energy-pip--bench');
    expect(fixture.nativeElement.querySelector('.energy-pip__units').textContent.trim()).toBe('×3');
  });
});
