/** Envelope comum devolvido por todos os endpoints da API. */
export interface DetalheDoRetorno<T> {
  data: T;
  retorno?: { timestamp?: string; status?: number; mensagem?: string };
  paginator?: Paginator;
}

export interface Paginator {
  numeroPagina: number;
  totalElementos: number;
  totalPages: number;
  temAnterior: boolean;
  temProximo: boolean;
  primeiro: boolean;
  ultimo: boolean;
}

/** Permissão = ação (create, read, update, delete, aprovar...). */
export interface Permissao {
  id: string;
  nome: string;
  referencia: string;
  descricao?: string;
  dataCriacao?: string;
  dataUltimaAtualizacao?: string;
}

export interface Recurso {
  id: string;
  nome: string;
  referencia: string;
  uri: string;
  descricao?: string;
  permissoes: Permissao[];
  dataCriacao?: string;
  dataUltimaAtualizacao?: string;
}

export interface Grupo {
  id: string;
  nome: string;
  descricao?: string;
  referencia?: string;
  permissoes?: Permissao[];
  dataCriacao?: string;
  dataUltimaAtualizacao?: string;
}

export interface Politica {
  id: string;
  grupo: Pick<Grupo, 'id' | 'nome'>;
  recurso: Pick<Recurso, 'id' | 'nome'>;
  permissao: Pick<Permissao, 'id' | 'nome'>;
}

export interface PoliticaRegistoDTO {
  grupoId: string;
  recursoId: string;
  permissaoId: string;
}

export interface GrupoRegistoDTO {
  nome: string;
  descricao?: string;
  permissoesIds?: string[];
}

export interface PermissaoRegistoDTO {
  nome: string;
  referencia: string;
  descricao?: string;
}

export interface RecursoRegistoDTO {
  nome: string;
  referencia: string;
  uri: string;
  descricao?: string;
  permissoesIds: string[];
}

/** Chave única de uma célula da matriz: grupo + recurso + permissão. */
export const chaveCelula = (grupoId: string, recursoId: string, permissaoId: string) =>
  `${grupoId}|${recursoId}|${permissaoId}`;
