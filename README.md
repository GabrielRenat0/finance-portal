# Finance Portal

[![CI](https://github.com/GabrielRenat0/finance-portal/actions/workflows/ci.yml/badge.svg)](https://github.com/GabrielRenat0/finance-portal/actions/workflows/ci.yml)

Portal financeiro em Angular para cadastrar receitas e despesas e acompanhar o saldo. Ele é dividido em duas aplicações, um shell e um micro front-end de transações, ligadas em tempo de execução com Native Federation.

**Ver online:** <https://finance-portal-shell.vercel.app>. É uma demonstração pública e sem login: não cadastre dados reais.

## Funcionalidades

- Lista de transações com descrição, valor, tipo, categoria e data
- Resumo com receitas, despesas e saldo, que se atualiza sozinho
- Filtro por tipo e busca por descrição, sem diferenciar acentos nem maiúsculas
- Cadastro e edição com validação, e exclusão com confirmação
- Mensagens de carregamento, de erro e de lista vazia

## Arquitetura

```text
Navegador
   |
shell (porta 4200)            menu, layout e rotas principais
   |  carrega em tempo de execução
transactions (porta 4201)     telas de transações
   |  HTTP
API REST                      localmente: json-server (porta 3000)
                              em produção: função serverless na Vercel + Postgres no Neon
```

- **shell:** a aplicação principal (host). Não conhece as regras de transações.
- **transactions:** uma aplicação independente (remote), que expõe apenas as suas rotas.
- **Native Federation:** faz o shell carregar o remote e compartilhar com ele as bibliotecas do Angular.
- **API (`server/`):** uma função só atende `/transactions` e `/transactions/:id`, com os mesmos endereços do json-server. Ela valida os dados de novo no servidor, guarda no máximo 100 transações e usa consultas com parâmetros, sem montar SQL com o texto recebido.

O código da transactions fica separado em `data` (modelo e acesso à API), `pages` (telas ligadas a rotas) e `components` (partes visuais reutilizáveis).

Em um projeto deste tamanho, micro front-end não seria necessário: ele foi usado aqui para estudo. O custo aparece no desempenho em celular, como mostra a seção [Lighthouse](#lighthouse).

## Tecnologias

Angular 22 (componentes standalone, signals e formulários reativos), TypeScript, Native Federation, json-server, Vitest e ESLint. Em produção, Vercel Functions e Postgres no Neon.

## Como rodar

É preciso ter o Node.js 22.22.3 ou superior na linha 22, ou 24.15 ou superior na linha 24.

```bash
npm install
```

Depois, rode em três terminais, nesta ordem:

```bash
npm run api                  # API em http://localhost:3000
npm run start:transactions   # micro front-end em http://localhost:4201
npm run start:shell          # aplicação principal em http://localhost:4200
```

Abra <http://localhost:4200>. O que você cadastrar fica gravado no `db.json`; para voltar aos dados iniciais, use `git restore db.json`.

## Testes e qualidade

```bash
npx ng test transactions --watch=false
npx ng test shell --watch=false
npx ng lint

cd server && npm install && npm run typecheck && npm test   # API serverless
```

Os testes cobrem o serviço da API, o cálculo do saldo, o formulário (inclusive que um formulário inválido não chama a API), a lista com a API fora do ar e a exclusão com confirmação.

Os testes da API rodam sem banco, com um repositório em memória. Eles cobrem a validação de cada campo, os códigos de resposta (201, 204, 400, 404, 405, 409, 413 e 500), o CORS e o limite de transações. O CI roda tudo isso a cada push.

## Acessibilidade

- Todo campo tem `<label>`, e as mensagens de erro ficam ligadas ao campo com `aria-describedby`.
- Dá para usar tudo só com o teclado, com o foco sempre visível.
- Ao enviar o formulário com erro, o foco vai para o primeiro campo inválido.
- Depois de excluir, o foco vai para o título da página, e um aviso confirma a exclusão para o leitor de tela.
- O tipo da transação aparece escrito ("Receita" ou "Despesa"), e não só pela cor.
- A página está marcada como português (`lang="pt-BR"`), e cada tela tem o seu título na aba.
- O layout funciona a partir de 360 px de largura.

## Lighthouse

Notas do build de produção na tela de transações, com o Lighthouse 13.9.1, em 24/12/2026. É a mediana de 3 execuções, com o build servido localmente e compressão gzip.

| Dispositivo | Desempenho | Acessibilidade | Boas práticas | SEO |
|---|---|---|---|---|
| Celular | 86 | 100 | 100 | 100 |
| Computador | 100 | 100 | 100 | 100 |

No celular, o Lighthouse simula um aparelho intermediário, com o processador 4 vezes mais lento. O desempenho perde pontos no tempo de bloqueio da página (de 280 a 580 ms entre as execuções). Boa parte dele vem do carregamento dos módulos pelo es-module-shims e pelo Native Federation, que buscam e processam no navegador cerca de 57 arquivos, entre eles as bibliotecas do Angular compartilhadas entre shell e remote.
