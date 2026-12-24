export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: number;
  description: string;
  amount: number;
  type: TransactionType;
  category: string;
  /** Data no formato AAAA-MM-DD. */
  date: string;
}

export type NewTransaction = Omit<Transaction, 'id'>;

/** Maior valor que cabe na coluna numeric(12, 2). */
export const MAX_AMOUNT = 9_999_999_999.99;

export type ValidationResult =
  | { ok: true; value: NewTransaction }
  | { ok: false; errors: Partial<Record<keyof NewTransaction | 'body', string>> };

/**
 * Confere o corpo de um POST ou PUT. As regras são as do formulário,
 * mais os limites das colunas do banco. Campos extras, como `id`, são ignorados.
 */
export function validateTransaction(body: unknown): ValidationResult {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, errors: { body: 'O corpo precisa ser um objeto JSON.' } };
  }

  const input = body as Record<string, unknown>;
  const errors: Extract<ValidationResult, { ok: false }>['errors'] = {};

  const description = trimmed(input['description']);
  if (description.length < 3 || description.length > 100) {
    errors.description = 'A descrição precisa ter entre 3 e 100 caracteres.';
  }

  // O banco guarda duas casas decimais, então o valor é arredondado antes de conferir.
  const amount =
    typeof input['amount'] === 'number' ? Math.round(input['amount'] * 100) / 100 : Number.NaN;
  if (!(amount > 0 && amount <= MAX_AMOUNT)) {
    errors.amount = 'O valor precisa ser um número maior que zero.';
  }

  const type = input['type'];
  if (type !== 'income' && type !== 'expense') {
    errors.type = 'O tipo precisa ser income ou expense.';
  }

  const category = trimmed(input['category']);
  if (category.length < 1 || category.length > 50) {
    errors.category = 'A categoria precisa ter entre 1 e 50 caracteres.';
  }

  const date = input['date'];
  if (!isValidDate(date)) {
    errors.date = 'A data precisa existir e estar no formato AAAA-MM-DD.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      description,
      amount,
      type: type as TransactionType,
      category,
      date: date as string,
    },
  };
}

function trimmed(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Aceita só datas que existem no calendário, como 2026-02-28 e não 2026-02-30. */
function isValidDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const year = Number(value.slice(0, 4));
  const parsed = new Date(`${value}T00:00:00Z`);
  // Mês 13 vira uma data inválida; dia 30 de fevereiro vira 2 de março, e o texto muda.
  return (
    year >= 1900 &&
    year <= 2100 &&
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().startsWith(value)
  );
}
