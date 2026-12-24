import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Transaction } from '../data/transaction';
import { TransactionList } from './transaction-list';

const url = 'http://localhost:3000/transactions';

const transactions: Transaction[] = [
  {
    id: 1,
    description: 'Salário',
    amount: 3000,
    type: 'income',
    category: 'Trabalho',
    date: '2026-12-05',
  },
  {
    id: 2,
    description: 'Mercado',
    amount: 420.5,
    type: 'expense',
    category: 'Alimentação',
    date: '2026-12-10',
  },
];

describe('TransactionList', () => {
  let fixture: ComponentFixture<TransactionList>;
  let http: HttpTestingController;
  let element: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    // O construtor da lista já faz o GET, que fica pendente até o teste responder.
    fixture = TestBed.createComponent(TransactionList);
    element = fixture.nativeElement as HTMLElement;
  });

  it('should show a loading message while the request is pending', () => {
    fixture.detectChanges();

    expect(element.querySelector('[role="status"]')?.textContent).toContain('Carregando...');

    http.expectOne(url).flush([]);
    http.verify();
  });

  it('should show an error message when the API fails', async () => {
    http.expectOne(url).flush('Erro', { status: 500, statusText: 'Internal Server Error' });
    await fixture.whenStable();

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível carregar as transações.',
    );
    expect(element.querySelector('.transactions')).toBeNull();
    http.verify();
  });

  it('should list the transactions', async () => {
    http.expectOne(url).flush(transactions);
    await fixture.whenStable();

    const items = element.querySelectorAll('.transactions li');
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('Salário');
    expect(items[1].textContent).toContain('Mercado');
    http.verify();
  });

  it('should delete only after confirmation and move the focus to the heading', async () => {
    http.expectOne(url).flush(transactions);
    await fixture.whenStable();

    const dialog = element.querySelector('dialog') as HTMLDialogElement;
    // O jsdom não implementa showModal() e close() do <dialog>, então o teste usa dublês.
    dialog.showModal = vi.fn();
    dialog.close = vi.fn();

    element.querySelector<HTMLButtonElement>('[aria-label="Excluir Mercado"]')?.click();
    expect(dialog.showModal).toHaveBeenCalled();
    // Só abriu a confirmação: nenhuma requisição foi feita ainda.
    http.verify();

    const confirm = Array.from(dialog.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === 'Excluir',
    );
    confirm?.click();
    http.expectOne({ method: 'DELETE', url: `${url}/2` }).flush({});
    await fixture.whenStable();

    expect(element.querySelectorAll('.transactions li').length).toBe(1);
    expect(element.querySelector('.status')?.textContent).toContain('"Mercado" foi excluída.');
    expect(document.activeElement).toBe(element.querySelector('h1'));
    http.verify();
  });

  it('should tell when there are no transactions', async () => {
    http.expectOne(url).flush([]);
    await fixture.whenStable();

    expect(element.querySelector('.transactions')?.textContent).toContain(
      'Nenhuma transação cadastrada.',
    );
    http.verify();
  });
});
