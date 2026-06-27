import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { PaymentHistory } from '../../../../shared/models/shop.models';
import { CurrencyByTypePipe } from '../../pipes/currency-by-type.pipe';
import { ArrayToDatePipe } from '../../../../shared/pipes/array-to-date.pipe';
import { NgIconComponent } from '@ng-icons/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { AudioService } from '../../../../shared/services/audio.service';

@Component({
  selector: 'app-purchase-history',
  standalone: true,
  imports: [DatePipe, CurrencyByTypePipe, ArrayToDatePipe, NgIconComponent, TranslatePipe],
  templateUrl: './purchase-history.component.html',
  styleUrl: './purchase-history.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PurchaseHistoryComponent {
  private readonly translate = inject(TranslateService);
  private readonly audioService = inject(AudioService);

  readonly history = input.required<PaymentHistory[]>();
  readonly loading = input<boolean>(false);
  readonly totalElements = input<number>(0);
  readonly totalPages = input<number>(0);
  readonly currentPage = input<number>(0);
  readonly pageSize = input<number>(10);
  readonly isFirstPage = input<boolean>(true);
  readonly isLastPage = input<boolean>(true);

  readonly nextPage = output<void>();
  readonly prevPage = output<void>();

  getStatusKey(status: string): string {
    const map: Record<string, string> = {
      APPROVED: 'SHOP.HISTORY.STATUS.APPROVED',
      PENDING: 'SHOP.HISTORY.STATUS.PENDING',
      REJECTED: 'SHOP.HISTORY.STATUS.REJECTED',
      COMPLETED: 'SHOP.HISTORY.STATUS.COMPLETED',
    };
    return map[status.toUpperCase()] ?? status;
  }

  getDescriptionLabel(item: PaymentHistory): string {
    if (item.currency === 'ARS') {
      const m = item.description.match(/^(.+) \((\d+) coins\)$/);
      if (m) return this.translate.instant('SHOP.HISTORY.DESC_MP', { name: m[1], amount: m[2] });
    }

    if (item.description.startsWith('Opened pack: ')) {
      const name = item.description.slice('Opened pack: '.length);
      return this.translate.instant('SHOP.HISTORY.DESC_PACK', { name });
    }

    if (item.description === 'Pack purchase') {
      return this.translate.instant('SHOP.HISTORY.DESC_FALLBACK');
    }

    return item.description;
  }

  getStatusClass(status: string): string {
    const s = status.toUpperCase();
    if (s === 'APPROVED' || s === 'COMPLETED') return 'approved';
    if (s === 'PENDING') return 'pending';
    return 'failed';
  }

  isFailedStatus(status: string): boolean {
    const s = status.toUpperCase();
    return s !== 'APPROVED' && s !== 'COMPLETED' && s !== 'PENDING';
  }

  getTypeIcon(currency: string): 'coin' | 'pack' {
    return currency === 'ARS' ? 'coin' : 'pack';
  }

  onPrevPage(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.prevPage.emit();
  }

  onNextPage(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.nextPage.emit();
  }
}
