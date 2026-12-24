import type { TransactionRepository } from './repository.js';
import { validateTransaction } from './transaction.js';

export interface HandlerOptions {
  repository: TransactionRepository;
  /** Origens que podem chamar a API pelo navegador. Lista vazia libera qualquer origem. */
  allowedOrigins?: readonly string[];
  /** Quantas transações o banco aceita, para a demonstração não crescer sem limite. */
  maxTransactions?: number;
}

export const DEFAULT_MAX_TRANSACTIONS = 100;
export const MAX_BODY_BYTES = 10_000;

/** Maior valor de uma coluna integer do Postgres. */
const MAX_ID = 2_147_483_647;

/**
 * Os mesmos endereços do json-server: /transactions e /transactions/:id.
 * Na Vercel, o rewrite do vercel.json entrega /api/transactions?id=:id, então os dois formatos valem.
 */
const PATH = /^\/(?:api\/)?transactions(?:\/([^/]+))?\/?$/;

type Target = { kind: 'collection' } | { kind: 'item'; id: number | undefined };

/** Lê a variável ALLOWED_ORIGINS, com as origens separadas por vírgula. */
export function parseOrigins(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function createHandler(options: HandlerOptions): (request: Request) => Promise<Response> {
  const { repository, allowedOrigins = [], maxTransactions = DEFAULT_MAX_TRANSACTIONS } = options;

  async function route(request: Request): Promise<Response> {
    const target = parseTarget(new URL(request.url));
    if (!target) {
      return json(404, { error: 'Endereço não encontrado.' });
    }

    const methods = target.kind === 'collection' ? 'GET, POST' : 'GET, PUT, DELETE';

    // Pré-requisição do CORS: o navegador pergunta antes de mandar um POST, PUT ou DELETE.
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Methods': methods,
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '86400',
        },
      });
    }

    if (target.kind === 'collection') {
      switch (request.method) {
        case 'GET':
          return json(200, await repository.list());
        case 'POST':
          return create(request);
        default:
          return methodNotAllowed(methods);
      }
    }

    const { id } = target;
    if (id === undefined) {
      return notFound();
    }

    switch (request.method) {
      case 'GET': {
        const transaction = await repository.get(id);
        return transaction ? json(200, transaction) : notFound();
      }
      case 'PUT':
        return update(request, id);
      case 'DELETE':
        return (await repository.remove(id)) ? new Response(null, { status: 204 }) : notFound();
      default:
        return methodNotAllowed(methods);
    }
  }

  async function create(request: Request): Promise<Response> {
    const body = await readJson(request);
    if (!body.ok) {
      return body.response;
    }

    const result = validateTransaction(body.value);
    if (!result.ok) {
      return json(400, { errors: result.errors });
    }

    if ((await repository.count()) >= maxTransactions) {
      return json(409, {
        error: `A demonstração guarda no máximo ${maxTransactions} transações. Exclua alguma para criar outra.`,
      });
    }

    return json(201, await repository.create(result.value));
  }

  async function update(request: Request, id: number): Promise<Response> {
    const body = await readJson(request);
    if (!body.ok) {
      return body.response;
    }

    const result = validateTransaction(body.value);
    if (!result.ok) {
      return json(400, { errors: result.errors });
    }

    // O id vem do endereço; um id diferente no corpo é ignorado.
    const updated = await repository.update({ ...result.value, id });
    return updated ? json(200, updated) : notFound();
  }

  return async (request) => {
    let response: Response;
    try {
      response = await route(request);
    } catch (error) {
      // O detalhe vai para o log da Vercel; quem chamou recebe só uma mensagem genérica.
      console.error(error);
      response = json(500, { error: 'Erro interno. Tente de novo mais tarde.' });
    }
    applyCommonHeaders(response.headers, request, allowedOrigins);
    return response;
  };
}

function parseTarget(url: URL): Target | undefined {
  const match = PATH.exec(url.pathname);
  if (!match) {
    return undefined;
  }
  const rawId = match[1] ?? url.searchParams.get('id');
  if (rawId === null || rawId === '') {
    return { kind: 'collection' };
  }
  return { kind: 'item', id: parseId(rawId) };
}

/** Só inteiros positivos que cabem na coluna; o resto vira 404, como um id que não existe. */
function parseId(raw: string): number | undefined {
  if (!/^[1-9]\d{0,9}$/.test(raw)) {
    return undefined;
  }
  const id = Number(raw);
  return id <= MAX_ID ? id : undefined;
}

type BodyResult = { ok: true; value: unknown } | { ok: false; response: Response };

async function readJson(request: Request): Promise<BodyResult> {
  const tooLarge = (): BodyResult => ({
    ok: false,
    response: json(413, { error: `O corpo pode ter no máximo ${MAX_BODY_BYTES} bytes.` }),
  });

  if (Number(request.headers.get('Content-Length') ?? 0) > MAX_BODY_BYTES) {
    return tooLarge();
  }

  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
    return tooLarge();
  }

  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, response: json(400, { error: 'O corpo precisa ser um JSON válido.' }) };
  }
}

function applyCommonHeaders(
  headers: Headers,
  request: Request,
  allowedOrigins: readonly string[],
): void {
  // Os dados mudam a cada escrita, então nenhuma resposta deve ficar em cache.
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');

  if (allowedOrigins.length === 0) {
    headers.set('Access-Control-Allow-Origin', '*');
    return;
  }

  headers.append('Vary', 'Origin');
  const origin = request.headers.get('Origin');
  if (origin && allowedOrigins.includes(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
  }
}

function json(status: number, body: unknown): Response {
  return Response.json(body, { status });
}

function notFound(): Response {
  return json(404, { error: 'Transação não encontrada.' });
}

function methodNotAllowed(methods: string): Response {
  return new Response(JSON.stringify({ error: 'Método não permitido.' }), {
    status: 405,
    headers: { Allow: `${methods}, OPTIONS`, 'Content-Type': 'application/json' },
  });
}
