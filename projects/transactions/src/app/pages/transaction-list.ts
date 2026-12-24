import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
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
      <!-- tabindex=-1: o título recebe o foco depois de uma exclusão, sem entrar na ordem do Tab. -->
      <h1 #heading tabindex="-1">Transações</h1>
      <a routerLink="new">Nova transação</a>
    </header>

    @if (loading()) {
      <p role="status">Carregando...</p>
    } @else if (error()) {
      <p role="alert">Não foi possível carregar as transações.</p>
    } @else {
      <app-summary [transactions]="transactions()" />
      <app-transaction-filter [filter]="filter()" (filterChange)="filter.set($event)" />

      <!-- Fica sempre na tela (vazio quando não há aviso), para o leitor de tela anunciar a mudança. -->
      <p role="status" class="status">{{ statusMessage() }}</p>

      @if (deleteError()) {
        <p role="alert">Não foi possível excluir a transação. Tente novamente.</p>
      }

      <ul class="transactions">
        @for (item of filteredTransactions(); track item.id) {
          <li>
            <div class="details">
              <span class="description">{{ item.description }}</span>
              <span class="meta">{{ item.category }} · {{ item.date | date: 'shortDate' }}</span>
            </div>
            <!-- A cor ajuda, mas o tipo também aparece escrito: não depende só da cor. -->
            <div class="amount" [class.income]="item.type === 'income'">
              <span class="value">{{ item.amount | currency: 'BRL' }}</span>
              <span class="meta">{{ item.type === 'income' ? 'Receita' : 'Despesa' }}</span>
            </div>
            <div class="actions">
              <a [routerLink]="[item.id, 'edit']" [attr.aria-label]="'Editar ' + item.description">
                Editar
              </a>
              <button
                type="button"
                [attr.aria-label]="'Excluir ' + item.description"
                (click)="askDelete(item)"
              >
                Excluir
              </button>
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

    <dialog #deleteDialog aria-labelledby="delete-title" aria-describedby="delete-description">
      <h2 id="delete-title">Excluir transação?</h2>
      <p id="delete-description">
        "{{ pendingDelete()?.description }}" será excluída. Essa ação não pode ser desfeita.
      </p>
      <div class="actions">
        <button type="button" (click)="deleteDialog.close()">Cancelar</button>
        <button type="button" (click)="confirmDelete()">Excluir</button>
      </div>
    </dialog>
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

    .value {
      font-weight: 600;
      color: #b42318;
    }

    .income .value {
      color: #1a7f37;
    }

    .status:empty {
      margin: 0;
    }

    h1:focus {
      outline: none;
    }

    .actions {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    dialog {
      max-width: 24rem;
      border: 1px solid #ccc;
      border-radius: 0.5rem;
    }

    dialog .actions {
      justify-content: flex-end;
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
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('deleteDialog');
  private readonly heading = viewChild.required<ElementRef<HTMLHeadingElement>>('heading');

  protected readonly transactions = signal<Transaction[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly filter = signal<TransactionFilterValue>({ type: 'all', search: '' });
  protected readonly pendingDelete = signal<Transaction | null>(null);
  protected readonly deleteError = signal(false);
  protected readonly statusMessage = signal('');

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

  protected askDelete(transaction: Transaction): void {
    this.pendingDelete.set(transaction);
    this.dialog().nativeElement.showModal();
  }

  protected confirmDelete(): void {
    const transaction = this.pendingDelete();
    this.dialog().nativeElement.close();
    if (!transaction) {
      return;
    }

    this.deleteError.set(false);
    this.statusMessage.set('');
    this.api
      .remove(transaction.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          // Tirar a transação do signal basta: o resumo é computed e se atualiza sozinho.
          this.transactions.update((list) => list.filter((item) => item.id !== transaction.id));
          this.statusMessage.set(`"${transaction.description}" foi excluída.`);
          // O botão clicado sumiu junto com o item: o foco vai para o título, e não para o início da página.
          this.heading().nativeElement.focus();
        },
        error: () => this.deleteError.set(true),
      });
  }
}
