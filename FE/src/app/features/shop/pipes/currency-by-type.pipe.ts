import { Pipe, PipeTransform } from '@angular/core';
import { ArsCurrencyPipe } from './ars-currency.pipe';
import { CoinsFormatPipe } from './coins-format.pipe';

@Pipe({ name: 'currencyByType' })
export class CurrencyByTypePipe implements PipeTransform {
  private readonly arsPipe = new ArsCurrencyPipe();
  private readonly coinsPipe = new CoinsFormatPipe();

  transform(amount: number | null | undefined, currency: string): string {
    if (amount == null) return '';
    if (currency === 'COINS') {
      return this.coinsPipe.transform(amount);
    }
    return this.arsPipe.transform(amount);
  }
}
