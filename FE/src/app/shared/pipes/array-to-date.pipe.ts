import { Pipe, PipeTransform } from '@angular/core';

const AR_OFFSET = '-03:00';

@Pipe({ name: 'arrayToDate', standalone: true })
export class ArrayToDatePipe implements PipeTransform {
  transform(value: string | number[] | null): Date | null {
    if (!value) return null;

    // Backend envía [year, month, day, hour, minute, second] en hora AR (UTC-3 fijo)
    if (Array.isArray(value)) {
      const [year, month, day, hour = 0, minute = 0, second = 0] = value;
      const p = (n: number) => String(n).padStart(2, '0');
      return new Date(`${year}-${p(month)}-${p(day)}T${p(hour)}:${p(minute)}:${p(second)}${AR_OFFSET}`);
    }

    // String ISO sin timezone → es hora AR
    if (typeof value === 'string' && !/[+-]\d{2}:\d{2}$/.test(value)) {
      return new Date(value.substring(0, 23) + AR_OFFSET);
    }

    return new Date(value);
  }
}
