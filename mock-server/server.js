const express = require('express');
const cors = require('cors');

const app = express();
const PORT = 4000;

app.use(cors());
app.use(express.json());

const TAMANHO_PADRAO = 8;
const JANELA_MS = 15000;

const catalogo = [
  ['Pagamentos', '/pagamentos', ['pagamento', 'producao'], 'Gateway para processamento de pagamentos'],
  ['Cadastro', '/cadastro', ['cadastro', 'hml'], 'Gateway de cadastro de clientes'],
  ['Relatorios', '/relatorios', ['relatorio', 'hml'], 'Gateway de relatórios gerenciais'],
  ['Checkout', '/checkout', ['checkout', 'producao'], 'Orquestra o fluxo de compra'],
  ['Antifraude', '/antifraude', ['antifraude', 'producao'], 'Análise de risco em tempo real'],
  ['Notificacoes', '/notificacoes', ['notificacao', 'hml'], 'Envio de e-mail, SMS e push'],
  ['Autenticacao', '/auth', ['auth', 'producao'], 'Emissão e validação de tokens'],
  ['Catalogo', '/catalogo', ['catalogo', 'hml'], 'Consulta de produtos e preços'],
  ['Estoque', '/estoque', ['estoque', 'producao'], 'Reserva e baixa de estoque'],
  ['Frete', '/frete', ['logistica', 'hml'], 'Cotação e rastreio de entregas'],
  ['CRM', '/crm', ['crm', 'producao'], 'Integração com o CRM corporativo'],
  ['BI', '/bi', ['analytics', 'producao'], 'Consultas analíticas e dashboards'],
  ['Webhooks', '/webhooks', ['integracao', 'hml'], 'Entrega de eventos para parceiros'],
  ['Parceiros', '/parceiros', ['parceiro', 'producao'], 'API pública para parceiros'],
  ['Mobile', '/mobile', ['mobile', 'producao'], 'Agregação para aplicativos móveis'],
  ['Assinaturas', '/assinaturas', ['assinatura', 'hml'], 'Cobrança recorrente'],
  ['Suporte', '/suporte', ['suporte', 'dev'], 'Ferramentas internas de atendimento'],
  ['Analytics', '/analytics', ['analytics', 'hml'], 'Coleta de eventos de produto'],
];

const gateways = catalogo.map(([nome, contexto, tags, descricao], indice) => {
  const id = indice + 1;
  const ativo = id !== 7 && id !== 14;
  return {
    id,
    nome: `Gateway ${nome}`,
    enderecoIp: `192.168.1.${10 + id}`,
    ativo,
    contextPath: contexto,
    gitlabId: 100 + id,
    tags,
    porta: String(8080 + id),
    tentativasRetentativa: (id % 5) + 1,
    host: `gw-${contexto.replace('/', '')}.internal`,
    descricao,
    urlMetricas: id % 3 === 0 ? '' : `http://metrics-${id}:9090`,
    urlExterna: id % 4 === 0 ? '' : `https://${contexto.replace('/', '')}.empresa.com`,
    urlInterna: `http://${contexto.replace('/', '')}.internal:${8080 + id}`,
    rateLimit: 200 + id * 50,
    backendIds: [id * 10 + 1],
    backends: [
      {
        id: id * 10 + 1,
        descricao: `Backend ${nome}`,
        status: 'UP',
        baseUrl: `https://${contexto.replace('/', '')}-api.empresa.com`,
      },
    ],
  };
});

let backends = [
  {
    id: 1,
    nome: 'Backend Pagamentos',
    descricao: 'Processa pagamentos',
    versao: '1.0.0',
    gitlabId: 201,
    status: 'UP',
    ultimoStatus: 'UP',
    ambiente: 'PRD',
    responsavel: 'equipe.pagamentos',
    baseUrl: 'https://pag-api.empresa.com',
    urlRepo: 'https://gitlab.empresa.com/pagamentos',
    urlDocumentacao: 'https://docs.empresa.com/pagamentos',
    urlLogs: 'https://logs.empresa.com/pagamentos',
    urlHealthCheck: 'https://pag-api.empresa.com/health',
    apiNumero: 'API-001',
    stack: ['Java', 'Spring Boot'],
    techTags: ['pagamento', 'cartao'],
    detalhesErro: '',
    dataUltimaVerificacao: '2026-10-17T10:00:00Z',
    gatewayId: 1,
  },
  {
    id: 2,
    nome: 'Backend Cadastro',
    descricao: 'Cadastro de clientes',
    versao: '2.1.0',
    gitlabId: 202,
    status: 'UP',
    ultimoStatus: 'UP',
    ambiente: 'HML',
    responsavel: 'equipe.cadastro',
    baseUrl: 'https://cad-api.empresa.com',
    urlRepo: 'https://gitlab.empresa.com/cadastro',
    urlDocumentacao: 'https://docs.empresa.com/cadastro',
    urlLogs: 'https://logs.empresa.com/cadastro',
    urlHealthCheck: 'https://cad-api.empresa.com/health',
    apiNumero: 'API-002',
    stack: ['Node.js', 'Express'],
    techTags: ['cadastro', 'cliente'],
    detalhesErro: '',
    dataUltimaVerificacao: '2026-10-17T10:00:00Z',
    gatewayId: 1,
  },
  {
    id: 3,
    nome: 'Backend Clientes',
    descricao: 'Gerencia dados de clientes',
    versao: '3.0.0',
    gitlabId: 203,
    status: 'DOWN',
    ultimoStatus: 'DOWN',
    ambiente: 'DEV',
    responsavel: 'equipe.clientes',
    baseUrl: 'https://clientes-api.empresa.com',
    urlRepo: 'https://gitlab.empresa.com/clientes',
    urlDocumentacao: 'https://docs.empresa.com/clientes',
    urlLogs: 'https://logs.empresa.com/clientes',
    urlHealthCheck: 'https://clientes-api.empresa.com/health',
    apiNumero: 'API-003',
    stack: ['Python', 'Django'],
    techTags: ['cliente', 'crud'],
    detalhesErro: 'Servidor fora do ar',
    dataUltimaVerificacao: '2026-10-17T09:30:00Z',
    gatewayId: 2,
  },
];

let nextGatewayId = gateways.length + 1;
let nextBackendId = 4;

const ERROS = [
  'timeout ao conectar no backend',
  'circuit breaker aberto',
  'upstream respondeu 502',
  'pool de conexoes esgotado',
  'handshake TLS recusado',
];

function hash(valor) {
  let n = valor | 0;
  n = (n ^ 61) ^ (n >>> 16);
  n = n + (n << 3);
  n = n ^ (n >>> 4);
  n = Math.imul(n, 0x27d4eb2d);
  n = n ^ (n >>> 15);
  return (n >>> 0) / 4294967295;
}

function normalizar(valor) {
  return String(valor ?? '').trim().toLowerCase();
}

function estadoDoGateway(gateway, janela) {
  const estabilidade = 0.55 + (gateway.id % 5) * 0.09;
  const sorteio = hash(gateway.id * 7919 + janela * 104729);
  let status;

  if (!gateway.ativo) {
    status = 'INATIVO';
  } else if (sorteio < estabilidade) {
    status = 'UP';
  } else if (sorteio < estabilidade + 0.06) {
    status = 'DEGRADED';
  } else {
    status = 'DOWN';
  }

  const latenciaBase = status === 'UP' ? 25 : status === 'DEGRADED' ? 320 : 780;
  const latenciaMs = Math.round(latenciaBase + hash(gateway.id * 31 + janela) * 180);
  const disponibilidade = Number((99.99 - (1 - estabilidade) * 3).toFixed(2));

  return {
    status,
    latenciaMs,
    disponibilidade,
    ultimoErro:
      status === 'DOWN' || status === 'DEGRADED'
        ? ERROS[Math.floor(hash(gateway.id * 131 + janela) * ERROS.length)]
        : null,
  };
}

let cache = { janela: -1, atualizadoEm: '', estados: new Map() };

function snapshot() {
  const janela = Math.floor(Date.now() / JANELA_MS);

  if (cache.janela === janela) {
    return cache;
  }

  const estados = new Map();
  gateways.forEach((gateway) => estados.set(gateway.id, estadoDoGateway(gateway, janela)));
  cache = { janela, atualizadoEm: new Date().toISOString(), estados };
  return cache;
}

function statusDoBackend(statusGateway, statusAtual, indice) {
  if (statusGateway === 'INATIVO') return 'UNKNOWN';
  if (statusGateway === 'DOWN') return 'DOWN';
  if (statusGateway === 'DEGRADED') return indice === 0 ? 'DEGRADED' : 'UP';
  return statusAtual === 'DOWN' ? 'DOWN' : 'UP';
}

function enriquecer(gateway) {
  const atual = snapshot();
  const estado = atual.estados.get(gateway.id) ?? estadoDoGateway(gateway, atual.janela);

  return {
    ...gateway,
    ...estado,
    verificadoEm: atual.atualizadoEm,
    backends: (gateway.backends ?? []).map((backend, indice) => ({
      ...backend,
      status: statusDoBackend(estado.status, backend.status, indice),
    })),
  };
}

function paginaDaLista(lista, page, size) {
  const inicio = page * size;
  const content = lista.slice(inicio, inicio + size);

  return {
    totalElements: lista.length,
    totalPages: Math.ceil(lista.length / size),
    size,
    content,
    number: page,
    first: page === 0,
    last: inicio + size >= lista.length,
    empty: content.length === 0,
  };
}

app.get('/v1/gateways/status', (req, res) => {
  const atual = snapshot();
  const itens = gateways.map((gateway) => {
    const estado = atual.estados.get(gateway.id);
    return {
      id: gateway.id,
      nome: gateway.nome,
      ativo: gateway.ativo,
      status: estado.status,
      latenciaMs: estado.latenciaMs,
    };
  });

  res.json({
    atualizadoEm: atual.atualizadoEm,
    janelaSegundos: JANELA_MS / 1000,
    total: itens.length,
    itens,
  });
});

app.get('/v1/gateways', (req, res) => {
  const paginado = req.query.page !== undefined || req.query.size !== undefined;
  const tag = normalizar(req.query.tag);
  const enriquecidos = gateways.map(enriquecer);
  const lista = tag
    ? enriquecidos.filter((gateway) => (gateway.tags ?? []).some((item) => normalizar(item) === tag))
    : enriquecidos;

  if (!paginado) {
    return res.json(lista);
  }

  const page = Math.max(0, parseInt(req.query.page, 10) || 0);
  const size = Math.min(50, Math.max(1, parseInt(req.query.size, 10) || TAMANHO_PADRAO));
  res.json(paginaDaLista(lista, page, size));
});

app.get('/v1/gateways/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const gateway = gateways.find((item) => item.id === id);
  if (!gateway) {
    return res.status(404).json({ message: 'Gateway não encontrado' });
  }
  res.json(enriquecer(gateway));
});

app.post('/v1/gateways', (req, res) => {
  const novo = {
    id: nextGatewayId++,
    ativo: req.body.ativo !== false,
    ...req.body,
    backends: req.body.backendIds
      ? req.body.backendIds.map((id) => ({ id, descricao: '', status: 'UP', baseUrl: '' }))
      : [],
  };
  gateways.push(novo);
  cache = { janela: -1, atualizadoEm: '', estados: new Map() };
  res.status(201).json(enriquecer(novo));
});

app.put('/v1/gateways/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const index = gateways.findIndex((item) => item.id === id);
  if (index === -1) {
    return res.status(404).json({ message: 'Gateway não encontrado' });
  }
  gateways[index] = { ...gateways[index], ...req.body, id };
  cache = { janela: -1, atualizadoEm: '', estados: new Map() };
  res.json(enriquecer(gateways[index]));
});

app.delete('/v1/gateways/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const index = gateways.findIndex((item) => item.id === id);
  if (index === -1) {
    return res.status(404).json({ message: 'Gateway não encontrado' });
  }
  gateways.splice(index, 1);
  cache = { janela: -1, atualizadoEm: '', estados: new Map() };
  res.status(200).json({ message: 'Gateway deletado com sucesso' });
});

app.patch('/v1/gateways/:id/ativar', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const gateway = gateways.find((item) => item.id === id);
  if (!gateway) {
    return res.status(404).json({ message: 'Gateway não encontrado' });
  }
  gateway.ativo = true;
  cache = { janela: -1, atualizadoEm: '', estados: new Map() };
  res.json(enriquecer(gateway));
});

app.patch('/v1/gateways/:id/desativar', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const gateway = gateways.find((item) => item.id === id);
  if (!gateway) {
    return res.status(404).json({ message: 'Gateway não encontrado' });
  }
  gateway.ativo = false;
  cache = { janela: -1, atualizadoEm: '', estados: new Map() };
  res.json(enriquecer(gateway));
});

app.get('/v1/backends', (req, res) => {
  const page = Math.max(0, parseInt(req.query.page, 10) || 0);
  const size = Math.min(50, Math.max(1, parseInt(req.query.size, 10) || 10));
  res.json(paginaDaLista(backends, page, size));
});

app.get('/v1/backends/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const backend = backends.find((item) => item.id === id);
  if (!backend) {
    return res.status(404).json({ message: 'Backend não encontrado' });
  }
  res.json(backend);
});

app.post('/v1/backends', (req, res) => {
  const novo = {
    id: nextBackendId++,
    ...req.body,
    dataUltimaVerificacao: new Date().toISOString(),
  };
  backends.push(novo);
  res.status(201).json(novo);
});

app.get('/health', (req, res) => {
  res.json({ status: 'UP', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Mock server rodando em http://localhost:${PORT}`);
  console.log(`  GET    /v1/gateways?page=0&size=${TAMANHO_PADRAO}&tag=`);
  console.log(`  GET    /v1/gateways/status`);
  console.log(`  GET    /v1/gateways/:id`);
  console.log(`  POST   /v1/gateways`);
  console.log(`  PUT    /v1/gateways/:id`);
  console.log(`  DELETE /v1/gateways/:id`);
  console.log(`  PATCH  /v1/gateways/:id/ativar`);
  console.log(`  PATCH  /v1/gateways/:id/desativar`);
  console.log(`  GET    /v1/backends`);
  console.log(`  GET    /v1/backends/:id`);
  console.log(`  POST   /v1/backends`);
});
