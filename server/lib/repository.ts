import type { NewTransaction, Transaction } from './transaction.js';

/**
 * O acesso aos dados que o handler usa. Em produção é o Postgres do Neon;
 * nos testes, uma lista em memória.
 */
export interface TransactionRepository {
  list(): Promise<Transaction[]>;
  get(id: number): Promise<Transaction | undefined>;
  count(): Promise<number>;
  create(data: NewTransaction): Promise<Transaction>;
  /** Devolve undefined quando o id não existe. */
  update(transaction: Transaction): Promise<Transaction | undefined>;
  /** Devolve false quando o id não existe. */
  remove(id: number): Promise<boolean>;
}
