import { describe, expect, it } from 'vitest';
import { validateTransaction } from './transaction.js';

const valid = {
  description: 'Aluguel',
  amount: 1500,
  type: 'expense',
  category: 'Casa',
  date: '2026-12-15',
};

function errorsFor(changes: Record<string, unknown>) {
  const result = validateTransaction({ ...valid, ...changes });
  return result.ok ? {} : result.errors;
}

describe('validateTransaction', () => {
  it('aceita uma transação válida e tira os espaços das pontas', () => {
    const result = validateTransaction({ ...valid, description: ' Aluguel ', category: ' Casa ' });

    expect(result).toEqual({ ok: true, value: valid });
  });

  it.each([null, [], 'texto', 5])('recusa um corpo que não é objeto: %j', (body) => {
    expect(validateTransaction(body)).toEqual({
      ok: false,
      errors: { body: 'O corpo precisa ser um objeto JSON.' },
    });
  });

  it.each(['ab', '  ab  ', 'x'.repeat(101), 42, undefined])('recusa a descrição %j', (description) => {
    expect(errorsFor({ description })).toHaveProperty('description');
  });

  it.each(['abc', 'x'.repeat(100)])('aceita a descrição nos limites: %s', (description) => {
    expect(errorsFor({ description })).toEqual({});
  });

  it.each([0, -5, '10', Number.NaN, Number.POSITIVE_INFINITY, 0.004, 10_000_000_000])(
    'recusa o valor %j',
    (amount) => {
      expect(errorsFor({ amount })).toHaveProperty('amount');
    },
  );

  it('arredonda o valor para duas casas, como o banco guarda', () => {
    const result = validateTransaction({ ...valid, amount: 10.556 });

    expect(result.ok && result.value.amount).toBe(10.56);
  });

  it.each(['Income', 'transfer', undefined])('recusa o tipo %j', (type) => {
    expect(errorsFor({ type })).toHaveProperty('type');
  });

  it.each(['', '   ', 'x'.repeat(51)])('recusa a categoria %j', (category) => {
    expect(errorsFor({ category })).toHaveProperty('category');
  });

  it('aceita a categoria com 50 caracteres', () => {
    expect(errorsFor({ category: 'x'.repeat(50) })).toEqual({});
  });

  it.each(['2026-02-30', '2026-13-01', '2026-1-05', '05/12/2026', '1899-12-31', '', 20261205])(
    'recusa a data %j',
    (date) => {
      expect(errorsFor({ date })).toHaveProperty('date');
    },
  );

  it('aceita 29 de fevereiro em ano bissexto', () => {
    expect(errorsFor({ date: '2028-02-29' })).toEqual({});
  });
});
