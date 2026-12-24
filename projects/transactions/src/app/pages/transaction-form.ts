import { formatDate } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NewTransaction, TransactionType } from '../data/transaction';
import { TransactionApi } from '../data/transaction-api';

/** Igual a Validators.minLength, mas não conta os espaços das pontas. */
function minTrimmedLength(length: number): ValidatorFn {
  return (control) => {
    const value = control.value as string;
    return value && value.trim().length < length ? { minlength: { requiredLength: length } } : null;
  };
}

const greaterThanZero: ValidatorFn = (control) =>
  control.value !== null && control.value <= 0 ? { greaterThanZero: true } : null;

type Field = 'description' | 'amount' | 'category' | 'date';

const errorMessages: Record<Field, Record<string, string>> = {
  description: {
    required: 'Informe a descrição.',
    minlength: 'A descrição precisa ter pelo menos 3 caracteres.',
    maxlength: 'A descrição pode ter no máximo 100 caracteres.',
  },
  amount: {
    required: 'Informe o valor.',
    greaterThanZero: 'O valor precisa ser maior que zero.',
  },
  category: {
    required: 'Informe a categoria.',
    minlength: 'Informe a categoria.',
    maxlength: 'A categoria pode ter no máximo 50 caracteres.',
  },
  date: {
    required: 'Informe a data.',
  },
};

@Component({
  selector: 'app-transaction-form',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <h1>{{ id === null ? 'Nova transação' : 'Editar transação' }}</h1>

    @if (loading()) {
      <p role="status">Carregando...</p>
    } @else if (loadError()) {
      <p role="alert">Não foi possível carregar a transação.</p>
      <a routerLink="./" [relativeTo]="route.parent">Voltar para a lista</a>
    } @else {
      <form [formGroup]="form" (ngSubmit)="save()">
        <div class="field">
          @let descriptionError = errorMessage('description');
          <label for="description">Descrição</label>
          <input
            id="description"
            maxlength="100"
            formControlName="description"
            [attr.aria-invalid]="descriptionError ? true : null"
            [attr.aria-describedby]="descriptionError ? 'description-error' : null"
          />
          @if (descriptionError) {
            <p id="description-error" class="error">{{ descriptionError }}</p>
          }
        </div>

        <div class="field">
          @let amountError = errorMessage('amount');
          <label for="amount">Valor (R$)</label>
          <input
            id="amount"
            type="number"
            inputmode="decimal"
            step="0.01"
            formControlName="amount"
            [attr.aria-invalid]="amountError ? true : null"
            [attr.aria-describedby]="amountError ? 'amount-error' : null"
          />
          @if (amountError) {
            <p id="amount-error" class="error">{{ amountError }}</p>
          }
        </div>

        <fieldset>
          <legend>Tipo</legend>
          <label><input type="radio" formControlName="type" value="income" /> Receita</label>
          <label><input type="radio" formControlName="type" value="expense" /> Despesa</label>
        </fieldset>

        <div class="field">
          @let categoryError = errorMessage('category');
          <label for="category">Categoria</label>
          <input
            id="category"
            maxlength="50"
            formControlName="category"
            [attr.aria-invalid]="categoryError ? true : null"
            [attr.aria-describedby]="categoryError ? 'category-error' : null"
          />
          @if (categoryError) {
            <p id="category-error" class="error">{{ categoryError }}</p>
          }
        </div>

        <div class="field">
          @let dateError = errorMessage('date');
          <label for="date">Data</label>
          <input
            id="date"
            type="date"
            formControlName="date"
            [attr.aria-invalid]="dateError ? true : null"
            [attr.aria-describedby]="dateError ? 'date-error' : null"
          />
          @if (dateError) {
            <p id="date-error" class="error">{{ dateError }}</p>
          }
        </div>

        @if (saveError()) {
          <p role="alert" class="error">Não foi possível salvar a transação. Tente novamente.</p>
        }

        <div class="actions">
          <button type="submit" [disabled]="saving()">
            {{ saving() ? 'Salvando...' : 'Salvar' }}
          </button>
          <a routerLink="./" [relativeTo]="route.parent">Cancelar</a>
        </div>
      </form>
    }
  `,
  styles: `
    form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      max-width: 30rem;
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    fieldset {
      margin: 0;
      border: 1px solid #ccc;
      border-radius: 0.5rem;
    }

    fieldset label {
      margin-right: 1.5rem;
    }

    .error {
      margin: 0;
      color: #b00020;
      font-size: 0.875rem;
    }

    .actions {
      display: flex;
      align-items: center;
      gap: 1.5rem;
    }
  `,
})
export class TransactionForm {
  private readonly api = inject(TransactionApi);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly route = inject(ActivatedRoute);

  /** Id da transação em edição, ou null quando a rota é "new". */
  protected readonly id = this.readId();

  protected readonly loading = signal(this.id !== null);
  protected readonly loadError = signal(false);
  protected readonly saving = signal(false);
  protected readonly saveError = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    description: ['', [Validators.required, minTrimmedLength(3)]],
    amount: [null as number | null, [Validators.required, greaterThanZero]],
    type: ['expense' as TransactionType],
    category: ['', [Validators.required, minTrimmedLength(1)]],
    // O input de data usa sempre o formato ISO, por isso 'en-US' e não o idioma da tela.
    date: [formatDate(new Date(), 'yyyy-MM-dd', 'en-US'), Validators.required],
  });

  constructor() {
    if (this.id !== null) {
      this.api
        .get(this.id)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (transaction) => {
            this.form.patchValue(transaction);
            this.loading.set(false);
          },
          error: () => {
            this.loadError.set(true);
            this.loading.set(false);
          },
        });
    }
  }

  protected errorMessage(field: Field): string | null {
    const control = this.form.controls[field];
    if (!control.touched || !control.errors) {
      return null;
    }
    const [error] = Object.keys(control.errors);
    return errorMessages[field][error];
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      // Espera a tela mostrar as mensagens e leva o foco ao primeiro campo com erro.
      afterNextRender(() => this.focusFirstInvalidField(), { injector: this.injector });
      return;
    }

    const value = this.form.getRawValue();
    const transaction: NewTransaction = {
      ...value,
      description: value.description.trim(),
      amount: Number(value.amount),
      category: value.category.trim(),
    };

    this.saving.set(true);
    this.saveError.set(false);
    const request =
      this.id === null
        ? this.api.create(transaction)
        : this.api.update({ id: this.id, ...transaction });

    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.goToList(),
      error: () => {
        this.saving.set(false);
        this.saveError.set(true);
      },
    });
  }

  private focusFirstInvalidField(): void {
    this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }

  private readId(): number | null {
    // Lido da rota e não com withComponentInputBinding: dentro do shell, quem
    // configura o router é o shell, e o remote não deve depender dessa opção.
    const id = this.route.snapshot.paramMap.get('id');
    return id === null ? null : Number(id);
  }

  private goToList(): void {
    // A rota-pai é a lista: "/" com o transactions sozinho e "/transactions" dentro do shell.
    this.router.navigate(['./'], { relativeTo: this.route.parent });
  }
}
