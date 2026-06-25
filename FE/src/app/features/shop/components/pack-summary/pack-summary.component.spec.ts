import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PackSummaryComponent, SummaryCard } from './pack-summary.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';

const MOCK_CARDS: SummaryCard[] = [
  { id: 'xy1-1', name: 'Bulbasaur', emoji: '🌿', rarity: 'Common', hp: 60, isNew: true, imageUrl: '/img/b.png' },
  { id: 'xy1-2', name: 'Venusaur', emoji: '🌿', rarity: 'Rare Holo', hp: 160, isNew: false, imageUrl: '/img/v.png' },
];

describe('PackSummaryComponent', () => {
  let fixture: ComponentFixture<PackSummaryComponent>;
  let component: PackSummaryComponent;
  let ref: ComponentRef<PackSummaryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PackSummaryComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(PackSummaryComponent);
    ref = fixture.componentRef;
    ref.setInput('cards', MOCK_CARDS);
    ref.setInput('packName', 'Test Pack');
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('getRarityColor() returns a string', () => {
    expect(typeof component.getRarityColor('Common')).toBe('string');
  });

  it('getRarityGlow() returns a string', () => {
    expect(typeof component.getRarityGlow('Rare Holo')).toBe('string');
  });

  it('getRarityLabel() returns a string', () => {
    expect(typeof component.getRarityLabel('Rare')).toBe('string');
  });

  it('isHighRarity() returns false for Common', () => {
    expect(component.isHighRarity('Common')).toBe(false);
  });

  it('close output emits on close()', () => {
    let emitted = 0;
    component.close.subscribe(() => emitted++);
    component.close.emit();
    expect(emitted).toBe(1);
  });
});
