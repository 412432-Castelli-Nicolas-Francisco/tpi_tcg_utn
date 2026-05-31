import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { PaymentHistory } from '../../../../shared/models/shop.models';
import { CurrencyByTypePipe } from '../../pipes/currency-by-type.pipe';
import { ArrayToDatePipe } from '../../../../shared/pipes/array-to-date.pipe';

@Component({
  selector: 'app-purchase-history',
  standalone: true,
  imports: [DatePipe, CurrencyByTypePipe, ArrayToDatePipe],
  templateUrl: './purchase-history.component.html',
  styleUrl: './purchase-history.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PurchaseHistoryComponent {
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
}
