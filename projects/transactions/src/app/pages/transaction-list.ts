import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Summary } from '../components/summary';
import { Transaction } from '../data/transaction';
import { TransactionApi } from '../data/transaction-api';

@Component({
  selector: 'app-transaction-list',
  imports: [CurrencyPipe, DatePipe, Summary],
  template: `
    <h1>Transações</h1>
    @if (loading()) {
      <p role="status">Carregando...</p>
    } @else if (error()) {
      <p role="alert">Não foi possível carregar as transações.</p>
    } @else {
      <app-summary [transactions]="transactions()" />

      <ul class="transactions">
        @for (item of transactions(); track item.id) {
          <li>
            <div class="details">
              <span class="description">{{ item.description }}</span>
              <span class="meta">{{ item.category }} · {{ item.date | date: 'shortDate' }}</span>
            </div>
            <div class="amount">
              <span>{{ item.amount | currency: 'BRL' }}</span>
              <span class="meta">{{ item.type === 'income' ? 'Receita' : 'Despesa' }}</span>
            </div>
          </li>
        } @empty {
          <li>Nenhuma transação cadastrada.</li>
        }
      </ul>
    }
  `,
  styles: `
    .transactions {
      list-style: none;
      padding: 0;
    }

    .transactions li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem 1rem;
      padding: 0.75rem 0;
      border-bottom: 1px solid #ccc;
    }

    .details,
    .amount {
      display: flex;
      flex-direction: column;
    }

    .details {
      flex: 1;
    }

    .amount {
      align-items: flex-end;
    }

    .description {
      font-weight: 600;
    }

    .meta {
      font-size: 0.875rem;
      color: #555;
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
