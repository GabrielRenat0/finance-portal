import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Transaction } from '../data/transaction';
import { TransactionForm } from './transaction-form';

const url = 'http://localhost:3000/transactions';

/** Ocupa o lugar da lista, para onde o formulário volta depois de salvar. */
@Component({ template: '' })
class ListStub {}

describe('TransactionForm', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  function element(): HTMLElement {
    return harness.fixture.nativeElement as HTMLElement;
  }

  /** Digita no campo como o usuário faria: muda o valor e dispara o evento input. */
  function fill(id: string, value: string): void {
    const input = element().querySelector<HTMLInputElement>(`#${id}`);
    if (!input) {
      throw new Error(`Campo #${id} não encontrado`);
    }
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function submit(): void {
    element().querySelector('form')?.dispatchEvent(new Event('submit'));
  }

  function fillValidForm(): void {
    fill('description', '  Freelance  ');
    fill('amount', '1500.75');
    fill('category', ' Trabalho ');
    fill('date', '2026-12-20');
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: '', component: ListStub },
          { path: 'new', component: TransactionForm },
          { path: ':id/edit', component: TransactionForm },
        ]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  describe('new transaction', () => {
    beforeEach(async () => {
      await harness.navigateByUrl('/new', TransactionForm);
    });

    it('should not call the API when the form is empty', async () => {
      submit();
      await harness.fixture.whenStable();

      const text = element().textContent;
      expect(text).toContain('Informe a descrição.');
      expect(text).toContain('Informe o valor.');
      expect(text).toContain('Informe a categoria.');
      // verify() falha se alguma requisição foi feita: o formulário inválido não chama a API.
      http.verify();
    });

    it('should not call the API when a field is invalid', async () => {
      fill('description', ' ab ');
      fill('amount', '0');
      fill('category', 'Trabalho');
      submit();
      await harness.fixture.whenStable();

      const text = element().textContent;
      expect(text).toContain('A descrição precisa ter pelo menos 3 caracteres.');
      expect(text).toContain('O valor precisa ser maior que zero.');
      http.verify();
    });

    it('should not send texts longer than the API accepts', async () => {
      fill('description', 'x'.repeat(101));
      fill('amount', '10');
      fill('category', 'x'.repeat(51));
      submit();
      await harness.fixture.whenStable();

      const text = element().textContent;
      expect(text).toContain('A descrição pode ter no máximo 100 caracteres.');
      expect(text).toContain('A categoria pode ter no máximo 50 caracteres.');
      http.verify();
    });

    it('should move the focus to the first invalid field', async () => {
      fill('description', 'Freelance');
      submit();
      await harness.fixture.whenStable();

      // A descrição é válida, então o primeiro campo com erro é o valor.
      expect(document.activeElement?.id).toBe('amount');
      http.verify();
    });

    it('should create the transaction and go back to the list', async () => {
      fillValidForm();
      submit();

      const request = http.expectOne({ method: 'POST', url });
      expect(request.request.body).toEqual({
        description: 'Freelance',
        amount: 1500.75,
        type: 'expense',
        category: 'Trabalho',
        date: '2026-12-20',
      });
      request.flush({ id: 3, ...request.request.body });
      await harness.fixture.whenStable();

      expect(TestBed.inject(Router).url).toBe('/');
      http.verify();
    });

    it('should send only one request while saving', async () => {
      fillValidForm();
      submit();
      submit();
      await Promise.resolve();
      harness.fixture.detectChanges();

      // expectOne falha se houver duas requisições.
      const request = http.expectOne({ method: 'POST', url });
      const button = element().querySelector<HTMLButtonElement>('button[type="submit"]');
      expect(button?.disabled).toBe(true);
      expect(button?.textContent).toContain('Salvando...');

      request.flush({ id: 3, ...request.request.body });
      await harness.fixture.whenStable();
      http.verify();
    });

    it('should show an error message when saving fails', async () => {
      fillValidForm();
      submit();
      http
        .expectOne({ method: 'POST', url })
        .flush('Erro', { status: 500, statusText: 'Internal Server Error' });
      await harness.fixture.whenStable();

      expect(element().querySelector('[role="alert"]')?.textContent).toContain(
        'Não foi possível salvar a transação.',
      );
      expect(TestBed.inject(Router).url).toBe('/new');
      http.verify();
    });
  });

  describe('edit transaction', () => {
    const market: Transaction = {
      id: 2,
      description: 'Mercado',
      amount: 420.5,
      type: 'expense',
      category: 'Alimentação',
      date: '2026-12-10',
    };

    it('should load the transaction and save it with PUT', async () => {
      await harness.navigateByUrl('/2/edit', TransactionForm);
      http.expectOne({ method: 'GET', url: `${url}/2` }).flush(market);
      await harness.fixture.whenStable();

      const description = element().querySelector<HTMLInputElement>('#description');
      expect(description?.value).toBe('Mercado');

      fill('amount', '450');
      submit();

      const request = http.expectOne({ method: 'PUT', url: `${url}/2` });
      expect(request.request.body).toEqual({ ...market, amount: 450 });
      request.flush(request.request.body);
      await harness.fixture.whenStable();

      expect(TestBed.inject(Router).url).toBe('/');
      http.verify();
    });
  });
});
