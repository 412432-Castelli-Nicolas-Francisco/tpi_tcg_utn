import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { PaymentHistory } from '../../../../shared/models/shop.models';
import { CurrencyByTypePipe } from '../../pipes/currency-by-type.pipe';

@Component({
  selector: 'app-purchase-history',
  standalone: true,
  imports: [DatePipe, CurrencyByTypePipe],
  templateUrl: './purchase-history.component.html',
  styleUrl: './purchase-history.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PurchaseHistoryComponent {
  readonly history = input.required<PaymentHistory[]>();
  readonly loading = input<boolean>(false);

  getStatusClass(status: string): string {
    const s = status.toUpperCase();
    if (s === 'APPROVED' || s === 'COMPLETED') return 'approved';
    if (s === 'PENDING') return 'pending';
    return 'failed';
  }
}
