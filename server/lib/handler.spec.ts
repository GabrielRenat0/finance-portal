import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHandler, MAX_BODY_BYTES, parseOrigins, type HandlerOptions } from './handler.js';
import type { TransactionRepository } from './repository.js';
import type { Transaction } from './transaction.js';

const salario: Transaction = {
  id: 1,
  description: 'Salário',
  amount: 3000,
  type: 'income',
  category: 'Trabalho',
  date: '2026-12-05',
};

const mercado: Transaction = {
  id: 2,
  description: 'Mercado',
  amount: 420.5,
  type: 'expense',
  category: 'Alimentação',
  date: '2026-12-10',
};

/** Faz o papel do banco: uma lista em memória com ids sequenciais. */
function memoryRepository(initial: Transaction[]): TransactionRepository & { items: Transaction[] } {
  const items = initial.map((transaction) => ({ ...transaction }));
  let nextId = Math.max(0, ...items.map((transaction) => transaction.id)) + 1;

  return {
    items,
    async list() {
      return items.map((transaction) => ({ ...transaction }));
    },
    async get(id) {
      return items.find((transaction) => transaction.id === id);
    },
    async count() {
      return items.length;
    },
    async create(data) {
      const created = { id: nextId++, ...data };
      items.push(created);
      return created;
    },
    async update(transaction) {
      const index = items.findIndex((item) => item.id === transaction.id);
      if (index < 0) {
        return undefined;
      }
      items[index] = transaction;
      return transaction;
    },
    async remove(id) {
      const index = items.findIndex((item) => item.id === id);
      if (index < 0) {
        return false;
      }
      items.splice(index, 1);
      return true;
    },
  };
}

function setup(options: Partial<HandlerOptions> = {}) {
  const repository = memoryRepository([salario, mercado]);
  const handler = createHandler({ repository, ...options });
  const call = (path: string, init?: RequestInit) =>
    handler(new Request(`https://api.test${path}`, init));
  const send = (method: string, path: string, body: unknown) =>
    call(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  return { repository, call, send };
}

const valid = {
  description: 'Aluguel',
  amount: 1500,
  type: 'expense',
  category: 'Casa',
  date: '2026-12-15',
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /transactions', () => {
  it('lista as transações, com CORS liberado e sem cache', async () => {
    const { call } = setup();

    const response = await call('/transactions');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([salario, mercado]);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });
});

describe('GET /transactions/:id', () => {
  it('devolve a transação do id', async () => {
    const { call } = setup();

    const response = await call('/transactions/2');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(mercado);
  });

  it('aceita o endereço que o rewrite da Vercel entrega', async () => {
    const { call } = setup();

    const response = await call('/api/transactions?id=2');

    expect(await response.json()).toEqual(mercado);
  });

  it.each(['/transactions/99', '/transactions/abc', '/transactions/0', '/transactions/1.5', '/transactions/99999999999'])(
    'responde 404 para %s',
    async (path) => {
      const { call } = setup();

      const response = await call(path);

      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: 'Transação não encontrada.' });
    },
  );

  it('não consulta o banco com um id maior que o limite da coluna integer', async () => {
    const { repository, call } = setup();
    const get = vi.spyOn(repository, 'get');

    const atLimit = await call('/transactions/2147483647');
    const aboveLimit = await call('/transactions/2147483648');

    expect(atLimit.status).toBe(404);
    expect(aboveLimit.status).toBe(404);
    expect(get).toHaveBeenCalledOnce();
    expect(get).toHaveBeenCalledWith(2147483647);
  });
});

describe('POST /transactions', () => {
  it('cria com um id novo, sem espaços nas pontas e com o valor em duas casas', async () => {
    const { repository, send } = setup();

    const response = await send('POST', '/transactions', {
      ...valid,
      id: 50,
      description: '  Aluguel  ',
      category: ' Casa ',
      amount: 10.556,
      extra: 'ignorado',
    });

    const expected = { ...valid, id: 3, amount: 10.56 };
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual(expected);
    expect(repository.items).toEqual([salario, mercado, expected]);
  });

  it('recusa dados inválidos e diz o problema de cada campo', async () => {
    const { repository, send } = setup();

    const response = await send('POST', '/transactions', {
      description: 'ab',
      amount: 0,
      type: 'other',
      category: '   ',
      date: '2026-02-30',
    });

    expect(response.status).toBe(400);
    const body = (await response.json()) as { errors: Record<string, string> };
    expect(Object.keys(body.errors).sort()).toEqual(['amount', 'category', 'date', 'description', 'type']);
    expect(repository.items).toHaveLength(2);
  });

  it('recusa um corpo que não é JSON', async () => {
    const { send } = setup();

    const response = await send('POST', '/transactions', '{ description: ');

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'O corpo precisa ser um JSON válido.' });
  });

  it('recusa um corpo maior que o limite', async () => {
    const { repository, send } = setup();

    const response = await send('POST', '/transactions', {
      ...valid,
      description: 'x'.repeat(MAX_BODY_BYTES),
    });

    expect(response.status).toBe(413);
    expect(repository.items).toHaveLength(2);
  });

  it('não cria além do limite de transações', async () => {
    const { repository, send } = setup({ maxTransactions: 2 });

    const response = await send('POST', '/transactions', valid);

    expect(response.status).toBe(409);
    expect(repository.items).toHaveLength(2);
  });
});

describe('PUT /transactions/:id', () => {
  it('atualiza usando o id do endereço, mesmo com outro id no corpo', async () => {
    const { repository, send } = setup();

    const response = await send('PUT', '/transactions/1', { ...salario, id: 2, amount: 3200 });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ...salario, amount: 3200 });
    expect(repository.items).toEqual([{ ...salario, amount: 3200 }, mercado]);
  });

  it('responde 404 quando o id não existe', async () => {
    const { send } = setup();

    const response = await send('PUT', '/transactions/99', valid);

    expect(response.status).toBe(404);
  });

  it('recusa dados inválidos sem mudar nada', async () => {
    const { repository, send } = setup();

    const response = await send('PUT', '/transactions/1', { ...salario, amount: -1 });

    expect(response.status).toBe(400);
    expect(repository.items).toEqual([salario, mercado]);
  });
});

describe('DELETE /transactions/:id', () => {
  it('exclui e responde 204, sem corpo', async () => {
    const { repository, call } = setup();

    const response = await call('/transactions/2', { method: 'DELETE' });

    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    expect(repository.items).toEqual([salario]);
  });

  it('responde 404 quando o id não existe', async () => {
    const { repository, call } = setup();

    const response = await call('/transactions/99', { method: 'DELETE' });

    expect(response.status).toBe(404);
    expect(repository.items).toHaveLength(2);
  });
});

describe('outros casos', () => {
  it('responde a pré-requisição do CORS', async () => {
    const { call } = setup();

    const response = await call('/transactions/1', { method: 'OPTIONS' });

    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(response.headers.get('Access-Control-Allow-Methods')).toBe('GET, PUT, DELETE');
    expect(response.headers.get('Access-Control-Allow-Headers')).toBe('Content-Type');
  });

  it('recusa métodos que o endereço não aceita', async () => {
    const { call, send } = setup();

    const item = await call('/transactions/1', { method: 'PATCH' });
    const collection = await send('PUT', '/transactions', valid);

    expect(item.status).toBe(405);
    expect(item.headers.get('Allow')).toBe('GET, PUT, DELETE, OPTIONS');
    expect(collection.status).toBe(405);
    expect(collection.headers.get('Allow')).toBe('GET, POST, OPTIONS');
  });

  it.each(['/', '/users', '/transactions/1/extra'])('responde 404 para %s', async (path) => {
    const { call } = setup();

    const response = await call(path);

    expect(response.status).toBe(404);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  it('não mostra o erro interno para quem chamou', async () => {
    const repository = memoryRepository([]);
    vi.spyOn(repository, 'list').mockRejectedValue(new Error('connection refused'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const handler = createHandler({ repository });

    const response = await handler(new Request('https://api.test/transactions'));

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'Erro interno. Tente de novo mais tarde.' });
    expect(log).toHaveBeenCalledOnce();
  });
});

describe('origens permitidas', () => {
  it('libera só as origens da lista', async () => {
    const { call } = setup({ allowedOrigins: ['https://shell.test'] });

    const allowed = await call('/transactions', { headers: { Origin: 'https://shell.test' } });
    const other = await call('/transactions', { headers: { Origin: 'https://outro.test' } });

    expect(allowed.headers.get('Access-Control-Allow-Origin')).toBe('https://shell.test');
    expect(allowed.headers.get('Vary')).toBe('Origin');
    expect(other.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('lê a lista separada por vírgulas', () => {
    expect(parseOrigins(' https://a.test , ,https://b.test ')).toEqual(['https://a.test', 'https://b.test']);
    expect(parseOrigins(undefined)).toEqual([]);
  });
});
