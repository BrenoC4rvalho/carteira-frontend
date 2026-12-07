import { Pipe, PipeTransform } from '@angular/core';
import { formatDate, money } from '../../core/format';

@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(cents: number): string {
    return money(cents);
  }
}

@Pipe({ name: 'brDate' })
export class BrDatePipe implements PipeTransform {
  transform(value?: string | null): string {
    return formatDate(value);
  }
}
