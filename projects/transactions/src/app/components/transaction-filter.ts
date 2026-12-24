import { Component, input, output } from '@angular/core';
import { TransactionType } from '../data/transaction';

export interface TransactionFilterValue {
  type: TransactionType | 'all';
  search: string;
}

@Component({
  selector: 'app-transaction-filter',
  template: `
    <div class="filter" role="search">
      <label>
        Tipo
        <select #type [value]="filter().type" (change)="changeType(type.value)">
          <option value="all">Todos</option>
          <option value="income">Receitas</option>
          <option value="expense">Despesas</option>
        </select>
      </label>

      <label>
        Buscar por descrição
        <input
          #search
          type="search"
          [value]="filter().search"
          (input)="changeSearch(search.value)"
        />
      </label>
    </div>
  `,
  styles: `
    .filter {
      display: flex;
      flex-wrap: wrap;
      gap: 1rem;
      margin: 1.5rem 0 0.5rem;
    }

    label {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
  `,
})
export class TransactionFilter {
  readonly filter = input.required<TransactionFilterValue>();
  readonly filterChange = output<TransactionFilterValue>();

  protected changeType(type: string): void {
    this.filterChange.emit({ ...this.filter(), type: type as TransactionFilterValue['type'] });
  }

  protected changeSearch(search: string): void {
    this.filterChange.emit({ ...this.filter(), search });
  }
}
