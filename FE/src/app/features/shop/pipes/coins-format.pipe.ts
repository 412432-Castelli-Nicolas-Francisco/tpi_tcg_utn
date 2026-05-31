import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'coinsFormat' })
export class CoinsFormatPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    if (value == null) return '';
    return `🪙 ${value.toLocaleString('es-AR')}`;
  }
}
