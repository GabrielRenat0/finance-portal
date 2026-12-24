import { CurrencyPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { Transaction, TransactionType } from '../data/transaction';

@Component({
  selector: 'app-summary',
  imports: [CurrencyPipe],
  template: `
    <dl class="summary">
      <div>
        <dt>Receitas</dt>
        <dd>{{ income() | currency: 'BRL' }}</dd>
      </div>
      <div>
        <dt>Despesas</dt>
        <dd>{{ expense() | currency: 'BRL' }}</dd>
      </div>
      <div>
        <dt>Saldo</dt>
        <dd>{{ balance() | currency: 'BRL' }}</dd>
      </div>
    </dl>
  `,
  styles: `
    .summary {
      display: flex;
      flex-wrap: wrap;
      gap: 1rem;
      margin: 0;
    }

    .summary div {
      flex: 1 1 10rem;
      padding: 0.75rem 1rem;
      border: 1px solid #ccc;
      border-radius: 0.5rem;
    }

    dd {
      margin: 0.25rem 0 0;
      font-size: 1.25rem;
      font-weight: 600;
    }
  `,
})
export class Summary {
  readonly transactions = input.required<Transaction[]>();

  protected readonly income = computed(() => this.total('income'));
  protected readonly expense = computed(() => this.total('expense'));
  protected readonly balance = computed(() => this.income() - this.expense());

  private total(type: TransactionType): number {
    return this.transactions()
      .filter((transaction) => transaction.type === type)
      .reduce((sum, transaction) => sum + transaction.amount, 0);
  }
}
