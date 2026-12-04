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

  protected readonly gatewaysVisiveis = computed(() => {
    const tag = this.tagSelecionada();

    if (!this.somenteComTag() || !tag) {
      return this.gateways();
    }

    const alvo = normalizar(tag.name);
    return this.gateways().filter((gateway) =>
      (gateway.tags ?? []).some((nome) => normalizar(nome) === alvo),
    );
  });

  protected readonly totalGateways = computed(() => this.gateways().length);

  private readonly onTagSelected = (evento: Event): void => {
    const detalhe = (evento as CustomEvent<TagDetail>).detail;

    if (!detalhe?.name) {
      return;
    }

    this.tagSelecionada.set(detalhe);
    this.mensagem.set(null);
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
  }

  ngOnDestroy(): void {
    window.removeEventListener(TAG_SELECTED_EVENT, this.onTagSelected);
  }

  protected carregar(): void {
    this.carregando.set(true);
    this.erro.set(null);

    this.gatewayService.listar().subscribe({
      next: (gateways) => {
        this.gateways.set(gateways);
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
      return;
    }

    const tag = this.tagsDisponiveis().find((item) => item.id === idSelecionado);

    if (!tag) {
      return;
    }

    this.tagSelecionada.set(tag);
    this.mensagem.set(null);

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
  }

  protected statusLabel(ativo: boolean): string {
    return ativo ? 'Ativo' : 'Inativo';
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
