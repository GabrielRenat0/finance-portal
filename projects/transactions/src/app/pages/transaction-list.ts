import { CurrencyPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Transaction } from '../data/transaction';
import { TransactionApi } from '../data/transaction-api';

@Component({
  selector: 'app-transaction-list',
  imports: [CurrencyPipe],
  template: `
    <h1>Transações</h1>
    @if (loading()) {
      <p role="status">Carregando...</p>
    } @else if (error()) {
      <p role="alert">Não foi possível carregar as transações.</p>
    } @else {
      <ul>
        @for (item of transactions(); track item.id) {
          <li>{{ item.description }}: {{ item.amount | currency: 'BRL' }}</li>
        } @empty {
          <li>Nenhuma transação cadastrada.</li>
        }
      </ul>
    }
  `,
})
export class TransactionList {
  private readonly api = inject(TransactionApi);

  protected readonly transactions = signal<Transaction[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);

  constructor() {
    this.api
      .list()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (transactions) => {
          this.transactions.set(transactions);
          this.loading.set(false);
        },
        error: () => {
          this.error.set(true);
          this.loading.set(false);
        },
      });
  }
}
