# ApicenterGateway

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 21.2.27.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
# API Center - Gateway

Micro frontend Angular (`<apicenter-gateway-list>`) que lista gateways e vincula tags
selecionadas no micro frontend **Tags CRUD** (`apicenter-tags`).

## Execução

```bash
npm install
npm run build          # gera dist/apicenter-gateway/browser/main.js (estável, via scripts/postbuild.mjs)
npm start              # dev server standalone
```

Dentro da stack completa (`MicroFrontend/docker-compose.yml`):
`gateway-ui` (nginx, host `:4205`) + `gateway-api` (mock-server Express, host `:4000`).

## Contrato de comunicação com o mfe-tags

Comunicação desacoplada via `window` (eventos `CustomEvent`) + `localStorage`,
sem import cruzado entre os bundles:

| Direção | Evento | Chave localStorage |
|---|---|---|
| Tags -> Gateway | `apicenter:tag-selected` | `apicenter:selectedTag` |
| Gateway -> Tags | `apicenter:gateway-tag-applied` | — |
| Tags -> Members | `apicenter:tag-selected` | `apicenter:selectedTag` |
| Members -> Tags | `apicenter:member-tag-applied` | — |

Payload `apicenter:tag-selected`: `{ id, name, description, type }`
Payload `apicenter:gateway-tag-applied`: `{ gatewayId, gatewayName, tagName }`

Ao abrir o Gateway, a tag selecionada é restaurada do `localStorage`; o botão
**Vincular tag** faz `PATCH` no mock-server (`/v1/gateways/:id`) e dispara o evento
de retorno, que o Tags CRUD exibe em um banner de confirmação.

## Standalone x Web Component

`src/main.ts` decide em runtime: se `<apicenter-gateway-list>` já existe no documento
(ou `?element` na URL), registra apenas o Custom Element; caso contrário faz
`bootstrapApplication(App)` com as rotas normais.
