export type GatewayStatus = 'UP' | 'DOWN' | 'DEGRADED' | 'INATIVO' | 'UNKNOWN';

export interface GatewayResponseDTO{

    id: number;
    nome: string;
    enderecoIp: string;
    ativo: boolean;
    contextPath: string;
    gitlabId: number;
    tags: string[];
    porta: string;
    tentativasRetentativa: number;
    host: string;
    descricao: string;
    urlMetricas:string;
    urlInterna: string;
    urlExterna: string;
    rateLimit: number;
    backendIds: number[];
    backends: GatewayBackendResponseDTO[];
    status?: GatewayStatus;
    latenciaMs?: number;
    disponibilidade?: number;
    ultimoErro?: string | null;
    verificadoEm?: string;
    nodePort?: number | null;
    desiredReplicas?: number;
    readyReplicas?: number;
    pods?: GatewayPodDTO[];

}

export interface GatewayPodDTO{

    nome: string;
    fase: string;
    pronto: boolean;
    reinicios: number;

}

export interface GatewayPaginaResponseDTO{

    totalElements: number;
    totalPages: number;
    size: number;
    content: GatewayResponseDTO[];
    number: number;
    first: boolean;
    last: boolean;
    empty: boolean;

}

export interface GatewayBackendResponseDTO{

    id: number;
    descricao: string;
    status: 'UP' | 'DOWN' | 'DEGRADED' | 'UNKNOWN';
    baseUrl: string;

}

export interface GatewayCreateDTO{

    nome: string;
    enderecoIp: string;
    ativo: boolean;
    contextPath: string;
    gitlabId: number;
    tags: string[]; 
    porta: string;
    tentativasRetentativa: number;
    host: string;
    descricao: string;
    urlMetricas:string;
    urlInterna: string;
    urlExterna: string;
    rateLimit: number;
}

export interface GatewayUpdateDTO{

    nome?: string;
    enderecoIp?: string;
    ativo?: boolean;
    contextPath?: string;
    gitlabId?: number;
    tags?: string[];
    porta?: string;
    tentativasRetentativa?: number;
    host?: string;
    descricao?: string;
    urlMetricas?: string;
    urlInterna?: string;
    urlExterna?: string;
    rateLimit?: number;

}