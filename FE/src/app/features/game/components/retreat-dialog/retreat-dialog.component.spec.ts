import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RetreatDialogComponent } from './retreat-dialog.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';
import { InPlayPokemonDTO } from '../../game-board/game.models';

function makePokemon(id: string, retreatCost = 1): InPlayPokemonDTO {
  return {
    id, cardId: id, name: 'Bulbasaur', hp: 60, maxHp: 60,
    retreatCost, attachedEnergies: [], attachedTool: null,
    statusEffect: null, damageCounters: 0, abilityUsed: false,
    imageSmallUrl: '',
  } as any;
}

const ACTIVE = makePokemon('active-1', 1);
const BENCH = [makePokemon('bench-1', 0), makePokemon('bench-2', 0)];

describe('RetreatDialogComponent', () => {
  let fixture: ComponentFixture<RetreatDialogComponent>;
  let component: RetreatDialogComponent;
  let ref: ComponentRef<RetreatDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RetreatDialogComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(RetreatDialogComponent);
    ref = fixture.componentRef;
    ref.setInput('bench', BENCH);
    ref.setInput('active', ACTIVE);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('chosenBenchId starts null', () => { expect(component.chosenBenchId()).toBeNull(); });
  it('selectedIndices starts empty', () => { expect(component.selectedIndices()).toEqual([]); });
  it('canConfirm() is false initially', () => { expect(component.canConfirm()).toBe(false); });

  it('toggleIndex() adds index', () => {
    component.toggleIndex(0);
    expect(component.selectedIndices()).toContain(0);
  });

  it('toggleIndex() removes already-selected index', () => {
    component.toggleIndex(0);
    component.toggleIndex(0);
    expect(component.selectedIndices()).not.toContain(0);
  });

  it('cancelled output emits', () => {
    let emitted = 0;
    component.cancelled.subscribe(() => emitted++);
    component.cancelled.emit();
    expect(emitted).toBe(1);
  });
});
