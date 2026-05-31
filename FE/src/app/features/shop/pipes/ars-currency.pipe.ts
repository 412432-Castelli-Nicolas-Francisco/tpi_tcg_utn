import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'arsCurrency' })
export class ArsCurrencyPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    if (value == null) return '';
    return `$ ${value.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ARS`;
  }
}
