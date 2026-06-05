import { ChangeDetectionStrategy, Component, computed, inject, input, OnDestroy, OnInit, output, signal } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';
import { PackCardComponent } from '../pack-card/pack-card.component';
import { ShopThemeService, PackTheme } from '../../services/shop-theme.service';
import { TranslatePipe } from '@ngx-translate/core';

const ELEMENT_TYPES = ['Fire', 'Water', 'Grass', 'Lightning', 'Psychic',
  'Fighting', 'Darkness', 'Metal', 'Colorless', 'Fairy'] as const;

type ElementType = (typeof ELEMENT_TYPES)[number];

@Component({
  selector: 'app-elemental-pack-grid',
  standalone: true,
  imports: [PackCardComponent, TranslatePipe],
  templateUrl: './elemental-pack-grid.component.html',
  styleUrl: './elemental-pack-grid.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ElementalPackGridComponent implements OnInit, OnDestroy {
  readonly packs = input.required<BoosterPack[]>();
  readonly loading = input<boolean>(false);
  readonly disabled = input<boolean>(false);

  readonly buyPack = output<BoosterPack>();

  private readonly themeService = inject(ShopThemeService);
  private autoAdvanceRef: ReturnType<typeof setInterval> | null = null;

  readonly elementTypes = ELEMENT_TYPES;

  readonly selectedType = signal<ElementType>('Fire');
  readonly slideDirection = signal<'left' | 'right'>('right');

  readonly selectedPack = computed(() =>
    this.packs().find(p => p.elementType === this.selectedType()));

  ngOnInit(): void {
    this.startTimer();
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  private startTimer(): void {
    this.stopTimer();
    this.autoAdvanceRef = setInterval(() => this.advance(), 6000);
  }

  private stopTimer(): void {
    if (this.autoAdvanceRef) {
      clearInterval(this.autoAdvanceRef);
      this.autoAdvanceRef = null;
    }
  }

  private advance(): void {
    const types = this.elementTypes;
    const current = types.indexOf(this.selectedType());
    const next = (current + 1) % types.length;
    this.selectType(types[next]);
  }

  selectType(type: ElementType): void {
    const current = this.elementTypes.indexOf(this.selectedType());
    const next = this.elementTypes.indexOf(type);
    this.slideDirection.set(next >= current ? 'right' : 'left');
    this.selectedType.set(type);
    this.startTimer();
  }

  getEmoji(type: ElementType): string {
    return this.themeService.getEmojiForType([type]);
  }

  getPillColor(type: ElementType): string | null {
    if (this.selectedType() !== type) return null;
    const pack = this.selectedPack();
    if (!pack) return null;
    return this.getTheme(pack).themeColor;
  }

  onPillsEnter(): void {
    this.stopTimer();
  }

  onPillsLeave(): void {
    this.startTimer();
  }

  getTheme(pack: BoosterPack): PackTheme {
    const index = this.packs().findIndex(p => p.id === pack.id);
    return this.themeService.getTheme(pack, index);
  }
}
