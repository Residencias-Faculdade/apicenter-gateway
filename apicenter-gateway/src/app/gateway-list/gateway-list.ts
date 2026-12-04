import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
  computed,
  signal,
} from '@angular/core';

import { GatewayResponseDTO } from '../models/gateway.model';
import { GatewayService } from '../services/gateway.service';
import { TagOption, TagsService } from '../services/tags.service';

type TagDetail = {
  id: string;
  name: string;
  description?: string;
  type?: string;
};

type GatewayTagApplied = {
  gatewayId: number;
  gatewayName: string;
  tagName: string;
};

const TAG_SELECTED_EVENT = 'apicenter:tag-selected';
const GATEWAY_APPLIED_EVENT = 'apicenter:gateway-tag-applied';
const SELECTED_TAG_STORAGE_KEY = 'apicenter:selectedTag';
const GATEWAY_FILTER_KEY = 'apicenter:draft:gateway-filter';

@Component({
  selector: 'gateway-list',
  templateUrl: './gateway-list.html',
  styleUrl: './gateway-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.ShadowDom,
})
export class GatewayList implements OnInit, OnDestroy {
  protected readonly gateways = signal<GatewayResponseDTO[]>([]);
  protected readonly tagsDisponiveis = signal<TagOption[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly erroTags = signal<string | null>(null);
  protected readonly tagSelecionada = signal<TagDetail | null>(null);
  protected readonly mensagem = signal<string | null>(null);
  protected readonly somenteComTag = signal(false);
  protected readonly pagina = signal(0);
  protected readonly totalPaginas = signal(0);
  protected readonly totalElementos = signal(0);
  protected readonly atualizadoEm = signal<string | null>(null);
  protected readonly pingPorGateway = signal<Record<number, { estado: string; mensagem: string }>>({});

  private readonly tamanhoPagina = 8;
  private timerAtualizacao: ReturnType<typeof setInterval> | null = null;

  protected readonly gatewaysVisiveis = computed(() => this.gateways());

  protected readonly totalGateways = computed(() => this.totalElementos());

  private readonly onTagSelected = (evento: Event): void => {
    const detalhe = (evento as CustomEvent<TagDetail>).detail;

    if (!detalhe?.name) {
      return;
    }

    this.tagSelecionada.set(detalhe);
    this.mensagem.set(null);
    this.pagina.set(0);
    this.carregar(true);
  };

  constructor(
    private readonly gatewayService: GatewayService,
    private readonly tagsService: TagsService,
  ) {
    window.addEventListener(TAG_SELECTED_EVENT, this.onTagSelected);
    this.restaurarTagSelecionada();
    try {
      this.somenteComTag.set(localStorage.getItem(GATEWAY_FILTER_KEY) === 'true');
    } catch {
      void 0;
    }
  }

  ngOnInit(): void {
    this.carregar();
    this.carregarTags();
    this.timerAtualizacao = setInterval(() => this.carregar(true), 8000);
  }

  ngOnDestroy(): void {
    window.removeEventListener(TAG_SELECTED_EVENT, this.onTagSelected);
    if (this.timerAtualizacao !== null) {
      clearInterval(this.timerAtualizacao);
      this.timerAtualizacao = null;
    }
  }

  protected carregar(silencioso = false): void {
    if (!silencioso) {
      this.carregando.set(true);
    }
    this.erro.set(null);

    const tag = this.somenteComTag() ? this.tagSelecionada()?.name : undefined;

    this.gatewayService.listar(this.pagina(), this.tamanhoPagina, tag).subscribe({
      next: (pagina) => {
        if (pagina.number > 0 && pagina.empty) {
          this.pagina.set(pagina.number - 1);
          this.carregar(silencioso);
          return;
        }
        this.gateways.set(pagina.content);
        this.pagina.set(pagina.number);
        this.totalPaginas.set(pagina.totalPages);
        this.totalElementos.set(pagina.totalElements);
        this.atualizadoEm.set(
          new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        );
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set('Erro ao carregar gateways. Verifique se a API (localhost:4000) está rodando.');
        this.carregando.set(false);
      },
    });
  }

  protected carregarTags(): void {
    this.erroTags.set(null);

    this.tagsService.listar().subscribe({
      next: (tags) => {
        this.tagsDisponiveis.set(tags);

        const selecionada = this.tagSelecionada();
        if (selecionada) {
          const atualizada = tags.find((tag) => tag.id === selecionada.id);
          if (atualizada) {
            this.tagSelecionada.set(atualizada);
          }
        }
      },
      error: () => {
        this.erroTags.set('Não foi possível carregar a lista de tags (localhost:1083).');
      },
    });
  }

  protected selecionarTag(idSelecionado: string): void {
    if (!idSelecionado) {
      this.tagSelecionada.set(null);
      this.limparStorage();
      this.pagina.set(0);
      this.carregar(true);
      return;
    }

    const tag = this.tagsDisponiveis().find((item) => item.id === idSelecionado);

    if (!tag) {
      return;
    }

    this.tagSelecionada.set(tag);
    this.mensagem.set(null);
    this.pagina.set(0);
    this.carregar(true);

    try {
      localStorage.setItem(SELECTED_TAG_STORAGE_KEY, JSON.stringify(tag));
    } catch {
      this.tagSelecionada.set(tag);
    }
  }

  protected vincularTag(gateway: GatewayResponseDTO): void {
    const tag = this.tagSelecionada();

    if (!tag) {
      this.mensagem.set('Selecione uma tag para vincular a este gateway.');
      return;
    }

    const tagsAtuais = gateway.tags ?? [];

    if (tagsAtuais.some((nome) => normalizar(nome) === normalizar(tag.name))) {
      this.mensagem.set(`O gateway "${gateway.nome}" já possui a tag "${tag.name}".`);
      return;
    }

    const tags = [...tagsAtuais, tag.name];

    this.gatewayService.atualizar(gateway.id, { tags }).subscribe({
      next: (atualizado) => {
        this.gateways.update((lista) =>
          lista.map((item) =>
            item.id === gateway.id ? { ...item, tags: atualizado.tags ?? tags } : item,
          ),
        );
        this.mensagem.set(`Tag "${tag.name}" vinculada ao gateway "${gateway.nome}".`);
        this.notificarTags(gateway, tag);
      },
      error: () => {
        this.mensagem.set('Não foi possível vincular a tag. Verifique a API do gateway.');
      },
    });
  }

  protected removerTag(gateway: GatewayResponseDTO, tagName: string): void {
    const tags = (gateway.tags ?? []).filter((nome) => nome !== tagName);

    this.gatewayService.atualizar(gateway.id, { tags }).subscribe({
      next: (atualizado) => {
        this.gateways.update((lista) =>
          lista.map((item) =>
            item.id === gateway.id ? { ...item, tags: atualizado.tags ?? tags } : item,
          ),
        );
        this.mensagem.set(`Tag "${tagName}" removida do gateway "${gateway.nome}".`);
      },
      error: () => {
        this.mensagem.set('Não foi possível remover a tag. Verifique a API do gateway.');
      },
    });
  }

  protected alternarFiltro(): void {
    this.somenteComTag.update((valor) => !valor);
    try {
      localStorage.setItem(GATEWAY_FILTER_KEY, String(this.somenteComTag()));
    } catch {
      void 0;
    }
    this.pagina.set(0);
    this.carregar(true);
  }

  protected irParaPagina(destino: number): void {
    const limite = Math.max(0, this.totalPaginas() - 1);
    const alvo = Math.min(Math.max(0, destino), limite);
    if (alvo === this.pagina()) {
      return;
    }
    this.pagina.set(alvo);
    this.carregar();
  }

  protected paginaAnterior(): void {
    this.irParaPagina(this.pagina() - 1);
  }

  protected proximaPagina(): void {
    this.irParaPagina(this.pagina() + 1);
  }

  protected statusLabel(gateway: GatewayResponseDTO): string {
    if (!gateway.ativo) {
      return 'Inativo';
    }
    return gateway.status ?? 'UNKNOWN';
  }

  protected pingDo(id: number): { estado: string; mensagem: string } | null {
    return this.pingPorGateway()[id] ?? null;
  }

  protected testarGateway(gateway: GatewayResponseDTO): void {
    if (!gateway.nodePort) {
      return;
    }

    this.pingPorGateway.update((atual) => ({
      ...atual,
      [gateway.id]: { estado: 'testando', mensagem: 'enviando requisição...' },
    }));

    const controlador = new AbortController();
    const limite = setTimeout(() => controlador.abort(), 4000);
    const inicio = performance.now();

    fetch(`http://localhost:${gateway.nodePort}/`, {
      cache: 'no-store',
      signal: controlador.signal,
    })
      .then(async (resposta) => {
        const corpo = (await resposta.text()).trim().slice(0, 80);
        const duracao = Math.round(performance.now() - inicio);
        this.pingPorGateway.update((atual) => ({
          ...atual,
          [gateway.id]: {
            estado: resposta.ok ? 'ok' : 'erro',
            mensagem: resposta.ok ? `${corpo} · ${duracao} ms` : `HTTP ${resposta.status}`,
          },
        }));
      })
      .catch(() => {
        this.pingPorGateway.update((atual) => ({
          ...atual,
          [gateway.id]: { estado: 'erro', mensagem: 'sem resposta pelo Service do Kubernetes' },
        }));
      })
      .finally(() => clearTimeout(limite));
  }

  protected tagsDo(gateway: GatewayResponseDTO): string[] {
    return gateway.tags ?? [];
  }

  private notificarTags(gateway: GatewayResponseDTO, tag: TagDetail): void {
    const detalhe: GatewayTagApplied = {
      gatewayId: gateway.id,
      gatewayName: gateway.nome,
      tagName: tag.name,
    };

    window.dispatchEvent(new CustomEvent(GATEWAY_APPLIED_EVENT, { detail: detalhe }));
  }

  private restaurarTagSelecionada(): void {
    try {
      const salva = localStorage.getItem(SELECTED_TAG_STORAGE_KEY);
      this.tagSelecionada.set(salva ? (JSON.parse(salva) as TagDetail) : null);
    } catch {
      this.tagSelecionada.set(null);
    }
  }

  private limparStorage(): void {
    try {
      localStorage.removeItem(SELECTED_TAG_STORAGE_KEY);
    } catch {
      return;
    }
  }
}

function normalizar(valor: string): string {
  return valor.trim().toLowerCase();
}
