import type { TransactionRepository } from './repository.js';
import type { Transaction } from './transaction.js';

/** Uma linha devolvida pelo banco. */
export type Row = Record<string, unknown>;

/**
 * O que o repositório precisa do driver: o `sql.query()` do @neondatabase/serverless,
 * que recebe o SQL com $1, $2... e os valores separados, sem montar texto com dados.
 */
export type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

/**
 * O Postgres devolve numeric como texto e date como objeto Date.
 * As conversões no SELECT já entregam o formato da API: número e AAAA-MM-DD.
 */
const COLUMNS =
  "id, description, amount::float8 AS amount, type, category, to_char(date, 'YYYY-MM-DD') AS date";

export function createNeonRepository(query: Query): TransactionRepository {
  return {
    async list() {
      return (await query(`SELECT ${COLUMNS} FROM transactions ORDER BY id`)) as unknown as Transaction[];
    },

    async get(id) {
      const [row] = await query(`SELECT ${COLUMNS} FROM transactions WHERE id = $1`, [id]);
      return row as Transaction | undefined;
    },

    async count() {
      const [row] = await query('SELECT count(*)::int AS total FROM transactions');
      return Number(row?.['total'] ?? 0);
    },

    async create({ description, amount, type, category, date }) {
      const [row] = await query(
        `INSERT INTO transactions (description, amount, type, category, date)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${COLUMNS}`,
        [description, amount, type, category, date],
      );
      return row as unknown as Transaction;
    },

    async update({ id, description, amount, type, category, date }) {
      const [row] = await query(
        `UPDATE transactions
         SET description = $2, amount = $3, type = $4, category = $5, date = $6
         WHERE id = $1
         RETURNING ${COLUMNS}`,
        [id, description, amount, type, category, date],
      );
      return row as Transaction | undefined;
    },

    async remove(id) {
      const rows = await query('DELETE FROM transactions WHERE id = $1 RETURNING id', [id]);
      return rows.length > 0;
    },
  };
}
