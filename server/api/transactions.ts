import { neon } from '@neondatabase/serverless';
import { createHandler, parseOrigins } from '../lib/handler.js';
import { createNeonRepository } from '../lib/neon-repository.js';

// A connection string fica só nas variáveis de ambiente da Vercel, nunca no repositório.
const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) {
  throw new Error('Defina a variável de ambiente DATABASE_URL com a connection string do Neon.');
}

const sql = neon(databaseUrl);

/**
 * Uma função só atende /transactions e /transactions/:id, como a Vercel recomenda
 * para rotas relacionadas. O vercel.json desta pasta faz os rewrites.
 */
export default {
  fetch: createHandler({
    repository: createNeonRepository((text, params) => sql.query(text, params)),
    allowedOrigins: parseOrigins(process.env['ALLOWED_ORIGINS']),
  }),
};
