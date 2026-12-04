const express = require('express');
const cors = require('cors');
const fs = require('fs');
const https = require('https');

const app = express();
const PORT = 4000;

app.use(cors());
app.use(express.json());

const TAMANHO_PADRAO = 8;
const JANELA_MS = 15000;
const MODO_K8S = process.env.K8S_MODE === 'true';
const NAMESPACE = process.env.K8S_NAMESPACE || 'apicenter';
const TOKEN_K8S = '/var/run/secrets/kubernetes.io/serviceaccount/token';
const CA_K8S = '/var/run/secrets/kubernetes.io/serviceaccount/ca.crt';

const exposicaoK8s = {
  1: { slug: 'gw-pagamentos', nodePort: 30081 },
  2: { slug: 'gw-cadastro', nodePort: 30082 },
  3: { slug: 'gw-relatorios', nodePort: 30083 },
  4: { slug: 'gw-checkout', nodePort: 30084 },
  5: { slug: 'gw-antifraude', nodePort: 30085 },
  6: { slug: 'gw-notificacoes', nodePort: 30086 },
};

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
    slug: exposicaoK8s[id]?.slug ?? `gw-${contexto.replace('/', '')}`,
    nodePort: exposicaoK8s[id]?.nodePort ?? null,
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
    nodePort: null,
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

function requisicaoK8s(caminho) {
  return new Promise((resolve, reject) => {
    const opcoes = {
      host: 'kubernetes.default.svc',
      path: caminho,
      method: 'GET',
      headers: { Authorization: `Bearer ${fs.readFileSync(TOKEN_K8S, 'utf8').trim()}` },
      ca: fs.readFileSync(CA_K8S),
      timeout: 3000,
    };
    const req = https.request(opcoes, (res) => {
      let corpo = '';
      res.on('data', (parte) => (corpo += parte));
      res.on('end', () => {
        if (res.statusCode >= 400) {
          reject(new Error(`kubernetes respondeu ${res.statusCode}`));
          return;
        }
        try {
          resolve(JSON.parse(corpo));
        } catch {
          reject(new Error('resposta invalida do kubernetes'));
        }
      });
    });
    req.on('timeout', () => req.destroy(new Error('timeout ao consultar o kubernetes')));
    req.on('error', reject);
    req.end();
  });
}

let cacheK8s = { em: 0, atualizadoEm: '', porId: new Map(), erro: null };

async function consultarK8s() {
  if (Date.now() - cacheK8s.em < 3000) {
    return cacheK8s;
  }

  try {
    if (!fs.existsSync(TOKEN_K8S) || !fs.existsSync(CA_K8S)) {
      throw new Error('service account do kubernetes indisponivel');
    }

    const seletor = encodeURIComponent('app=apicenter-gateway');
    const [deployments, pods] = await Promise.all([
      requisicaoK8s(`/apis/apps/v1/namespaces/${NAMESPACE}/deployments?labelSelector=${seletor}`),
      requisicaoK8s(`/api/v1/namespaces/${NAMESPACE}/pods?labelSelector=${seletor}`),
    ]);

    const podsPorGateway = new Map();
    (pods.items ?? []).forEach((pod) => {
      const id = Number(pod.metadata?.labels?.['apicenter.io/gateway-id']);
      if (!Number.isFinite(id)) return;
      const containers = pod.status?.containerStatuses ?? [];
      const lista = podsPorGateway.get(id) ?? [];
      lista.push({
        nome: pod.metadata.name,
        fase: pod.status?.phase ?? 'Unknown',
        pronto: containers.length > 0 && containers.every((container) => container.ready),
        reinicios: containers.reduce((total, container) => total + (container.restartCount ?? 0), 0),
      });
      podsPorGateway.set(id, lista);
    });

    const porId = new Map();
    (deployments.items ?? []).forEach((deployment) => {
      const id = Number(deployment.metadata?.labels?.['apicenter.io/gateway-id']);
      if (!Number.isFinite(id)) return;
      const podsDoGateway = podsPorGateway.get(id) ?? [];
      porId.set(id, {
        desired: deployment.spec?.replicas ?? 0,
        ready: deployment.status?.readyReplicas ?? 0,
        available: deployment.status?.availableReplicas ?? 0,
        restarts: podsDoGateway.reduce((total, pod) => total + pod.reinicios, 0),
        pods: podsDoGateway,
        nodePort:
          Number(deployment.metadata?.annotations?.['apicenter.io/node-port']) ||
          exposicaoK8s[id]?.nodePort ||
          null,
      });
    });

    cacheK8s = { em: Date.now(), atualizadoEm: new Date().toISOString(), porId, erro: null };
    return cacheK8s;
  } catch (erro) {
    cacheK8s = {
      em: Date.now(),
      atualizadoEm: new Date().toISOString(),
      porId: new Map(),
      erro: erro.message,
    };
    return cacheK8s;
  }
}

function gatewayDoK8s(gateway, info, atualizadoEm) {
  if (!info) {
    return null;
  }

  const desired = info.desired;
  const ready = info.ready;
  const status = desired === 0 ? 'INATIVO' : ready === 0 ? 'DOWN' : ready >= desired ? 'UP' : 'DEGRADED';

  return {
    ...gateway,
    ativo: desired > 0,
    nodePort: info.nodePort,
    desiredReplicas: desired,
    readyReplicas: ready,
    pods: info.pods,
    status,
    latenciaMs: Math.round(18 + info.restarts * 25 + Math.max(0, desired - ready) * 90),
    disponibilidade: desired > 0 ? Number(((ready / desired) * 100).toFixed(2)) : 0,
    ultimoErro:
      status === 'DOWN'
        ? 'nenhum pod pronto para receber trafego'
        : status === 'DEGRADED'
          ? `${desired - ready} replica(s) indisponivel(is)`
          : null,
    verificadoEm: atualizadoEm,
    backends: (gateway.backends ?? []).map((backend) => ({
      ...backend,
      status: status === 'UP' ? 'UP' : status === 'INATIVO' ? 'UNKNOWN' : 'DOWN',
    })),
  };
}

async function listarGatewaysK8s() {
  const snap = await consultarK8s();
  if (snap.erro) {
    const erro = new Error(snap.erro);
    erro.statusHttp = 503;
    throw erro;
  }

  return gateways
    .map((gateway) => gatewayDoK8s(gateway, snap.porId.get(gateway.id), snap.atualizadoEm))
    .filter(Boolean);
}

app.get('/v1/gateways/status', async (req, res) => {
  if (MODO_K8S) {
    try {
      const lista = await listarGatewaysK8s();
      const snap = await consultarK8s();
      return res.json({
        atualizadoEm: snap.atualizadoEm,
        modo: 'kubernetes',
        namespace: NAMESPACE,
        total: lista.length,
        itens: lista.map((gateway) => ({
          id: gateway.id,
          nome: gateway.nome,
          ativo: gateway.ativo,
          status: gateway.status,
          latenciaMs: gateway.latenciaMs,
          readyReplicas: gateway.readyReplicas,
          desiredReplicas: gateway.desiredReplicas,
        })),
      });
    } catch (erro) {
      return res.status(erro.statusHttp || 500).json({ message: erro.message });
    }
  }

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
    modo: 'simulado',
    total: itens.length,
    itens,
  });
});

app.get('/v1/k8s/overview', async (req, res) => {
  if (!MODO_K8S) {
    return res.json({ modo: 'simulado', namespace: NAMESPACE, erro: null, gateways: [] });
  }

  const snap = await consultarK8s();
  res.json({
    modo: 'kubernetes',
    namespace: NAMESPACE,
    atualizadoEm: snap.atualizadoEm,
    erro: snap.erro,
    gateways: [...snap.porId.entries()].map(([id, info]) => ({
      id,
      desiredReplicas: info.desired,
      readyReplicas: info.ready,
      restarts: info.restarts,
      pods: info.pods,
    })),
  });
});

app.get('/v1/gateways', async (req, res) => {
  const paginado = req.query.page !== undefined || req.query.size !== undefined;
  const tag = normalizar(req.query.tag);
  let enriquecidos;

  if (MODO_K8S) {
    try {
      enriquecidos = await listarGatewaysK8s();
    } catch (erro) {
      return res.status(erro.statusHttp || 500).json({ message: erro.message });
    }
  } else {
    enriquecidos = gateways.map(enriquecer);
  }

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

app.get('/v1/gateways/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);

  if (MODO_K8S) {
    try {
      const lista = await listarGatewaysK8s();
      const gateway = lista.find((item) => item.id === id);
      if (!gateway) {
        return res.status(404).json({ message: 'Gateway não encontrado' });
      }
      return res.json(gateway);
    } catch (erro) {
      return res.status(erro.statusHttp || 500).json({ message: erro.message });
    }
  }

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
  console.log(`Modo: ${MODO_K8S ? `kubernetes (namespace ${NAMESPACE})` : 'simulado em memoria'}`);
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
