import { describe, expect, it } from 'vitest';
import { createNeonRepository, type Row } from './neon-repository.js';

/** Guarda cada chamada e devolve as linhas pedidas, no lugar do driver do Neon. */
function fakeQuery(rows: Row[]) {
  const calls: { text: string; params: unknown[] | undefined }[] = [];
  const query = async (text: string, params?: unknown[]) => {
    calls.push({ text, params });
    return rows;
  };
  return { calls, query };
}

const aluguel = {
  description: 'Aluguel',
  amount: 1500,
  type: 'expense' as const,
  category: 'Casa',
  date: '2026-12-15',
};

describe('createNeonRepository', () => {
  it('manda os valores do create como parâmetros, sem montar SQL com os dados', async () => {
    const { calls, query } = fakeQuery([{ id: 3, ...aluguel }]);

    const created = await createNeonRepository(query).create(aluguel);

    expect(created).toEqual({ id: 3, ...aluguel });
    expect(calls[0]?.text).toContain('VALUES ($1, $2, $3, $4, $5)');
    expect(calls[0]?.text).not.toContain('Aluguel');
    expect(calls[0]?.params).toEqual(['Aluguel', 1500, 'expense', 'Casa', '2026-12-15']);
  });

  it('usa o id como primeiro parâmetro do update e devolve undefined quando ele não existe', async () => {
    const { calls, query } = fakeQuery([]);

    const updated = await createNeonRepository(query).update({ id: 7, ...aluguel });

    expect(updated).toBeUndefined();
    expect(calls[0]?.text).toContain('WHERE id = $1');
    expect(calls[0]?.params).toEqual([7, 'Aluguel', 1500, 'expense', 'Casa', '2026-12-15']);
  });

  it('diz se o remove apagou alguma linha', async () => {
    expect(await createNeonRepository(fakeQuery([{ id: 2 }]).query).remove(2)).toBe(true);
    expect(await createNeonRepository(fakeQuery([]).query).remove(2)).toBe(false);
  });

  it('lê o total do count como número', async () => {
    expect(await createNeonRepository(fakeQuery([{ total: 3 }]).query).count()).toBe(3);
  });
});
