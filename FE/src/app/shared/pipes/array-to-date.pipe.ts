import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'arrayToDate', standalone: true })
export class ArrayToDatePipe implements PipeTransform {
  transform(value: string | number[] | null): Date | null {
    if (!value) return null;

    // Backend sends array: [year, month, day, hour, minute, second]
    if (Array.isArray(value)) {
      const [year, month, day, hour = 0, minute = 0, second = 0] = value;
      return new Date(year, month - 1, day, hour, minute, second);
    }

    // If already a string (ISO 8601), parse it too for backward/future compatibility
    return new Date(value);
  }
}
