import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Transaction } from '../data/transaction';
import { Summary } from './summary';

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
    description: 'Freelance',
    amount: 500,
    type: 'income',
    category: 'Trabalho',
    date: '2026-12-08',
  },
  {
    id: 3,
    description: 'Mercado',
    amount: 420.5,
    type: 'expense',
    category: 'Alimentação',
    date: '2026-12-10',
  },
];

// Nos testes o idioma é o padrão do Angular (en-US), por isso os valores
// aparecem como R$3,500.00. Dentro do shell, eles saem como R$ 3.500,00.
describe('Summary', () => {
  let fixture: ComponentFixture<Summary>;

  async function render(list: Transaction[]): Promise<void> {
    fixture.componentRef.setInput('transactions', list);
    await fixture.whenStable();
  }

  /** Valores na ordem da tela: receitas, despesas e saldo. */
  function values(): string[] {
    const element = fixture.nativeElement as HTMLElement;
    return Array.from(element.querySelectorAll('dd'), (dd) => (dd.textContent ?? '').trim());
  }

  beforeEach(() => {
    fixture = TestBed.createComponent(Summary);
  });

  it('should add incomes and expenses and compute the balance', async () => {
    await render(transactions);

    expect(values()).toEqual(['R$3,500.00', 'R$420.50', 'R$3,079.50']);
  });

  it('should show zero for an empty list', async () => {
    await render([]);

    expect(values()).toEqual(['R$0.00', 'R$0.00', 'R$0.00']);
  });

  it('should show a negative balance when expenses exceed incomes', async () => {
    await render([transactions[2]]);

    expect(values()).toEqual(['R$0.00', 'R$420.50', '-R$420.50']);
  });

  it('should update the totals when the list changes', async () => {
    await render(transactions);
    await render(transactions.filter((transaction) => transaction.type === 'income'));

    expect(values()).toEqual(['R$3,500.00', 'R$0.00', 'R$3,500.00']);
  });
});
