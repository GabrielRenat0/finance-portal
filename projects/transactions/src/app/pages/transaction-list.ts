import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Summary } from '../components/summary';
import { TransactionFilter, TransactionFilterValue } from '../components/transaction-filter';
import { Transaction } from '../data/transaction';
import { TransactionApi } from '../data/transaction-api';

/** Deixa a busca indiferente a maiúsculas e acentos: "salario" encontra "Salário". */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

@Component({
  selector: 'app-transaction-list',
  imports: [CurrencyPipe, DatePipe, RouterLink, Summary, TransactionFilter],
  template: `
    <header class="header">
      <h1>Transações</h1>
      <a routerLink="new">Nova transação</a>
    </header>

    @if (loading()) {
      <p role="status">Carregando...</p>
    } @else if (error()) {
      <p role="alert">Não foi possível carregar as transações.</p>
    } @else {
      <app-summary [transactions]="transactions()" />
      <app-transaction-filter [filter]="filter()" (filterChange)="filter.set($event)" />

      <ul class="transactions">
        @for (item of filteredTransactions(); track item.id) {
          <li>
            <div class="details">
              <span class="description">{{ item.description }}</span>
              <span class="meta">{{ item.category }} · {{ item.date | date: 'shortDate' }}</span>
            </div>
            <div class="amount">
              <span>{{ item.amount | currency: 'BRL' }}</span>
              <span class="meta">{{ item.type === 'income' ? 'Receita' : 'Despesa' }}</span>
            </div>
            <div class="actions">
              <a [routerLink]="[item.id, 'edit']" [attr.aria-label]="'Editar ' + item.description">
                Editar
              </a>
            </div>
          </li>
        } @empty {
          <li>
            {{
              transactions().length
                ? 'Nenhuma transação encontrada.'
                : 'Nenhuma transação cadastrada.'
            }}
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }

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

    .actions {
      display: flex;
      align-items: center;
      gap: 1rem;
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
  protected readonly filter = signal<TransactionFilterValue>({ type: 'all', search: '' });

  protected readonly filteredTransactions = computed(() => {
    const { type, search } = this.filter();
    const term = normalize(search.trim());

    return this.transactions().filter(
      (transaction) =>
        (type === 'all' || transaction.type === type) &&
        normalize(transaction.description).includes(term),
    );
  });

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
