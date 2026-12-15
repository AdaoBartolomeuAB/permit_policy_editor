import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, map, reduce } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  DetalheDoRetorno,
  Grupo,
  GrupoRegistoDTO,
  MatrizPolitica,
  Permissao,
  PermissaoRegistoDTO,
  Politica,
  PoliticaRegistoDTO,
  Recurso,
  RecursoRegistoDTO,
} from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  // ---------- Grupos ----------
  listarGrupos(): Observable<Grupo[]> {
    return this.listarTodasAsPaginas<Grupo>(`${this.base}/grupos`);
  }
  registarGrupo(dto: GrupoRegistoDTO) {
    return this.http.post<DetalheDoRetorno<GrupoRegistoDTO>>(`${this.base}/grupos`, dto);
  }
  atualizarGrupo(id: string, dto: GrupoRegistoDTO) {
    return this.http.put<DetalheDoRetorno<GrupoRegistoDTO>>(`${this.base}/grupos/${id}`, dto);
  }
  eliminarGrupo(id: string) {
    return this.http.delete<DetalheDoRetorno<unknown>>(`${this.base}/grupos/${id}`);
  }

  // ---------- Permissões (ações) ----------
  listarPermissoes(): Observable<Permissao[]> {
    return this.listarTodasAsPaginas<Permissao>(`${this.base}/permissoes`);
  }
  registarPermissao(dto: PermissaoRegistoDTO) {
    return this.http.post<DetalheDoRetorno<PermissaoRegistoDTO>>(`${this.base}/permissoes`, dto);
  }
  atualizarPermissao(id: string, dto: PermissaoRegistoDTO) {
    return this.http.put<DetalheDoRetorno<PermissaoRegistoDTO>>(
      `${this.base}/permissoes/${id}`,
      dto,
    );
  }
  eliminarPermissao(id: string) {
    return this.http.delete<DetalheDoRetorno<unknown>>(`${this.base}/permissoes/${id}`);
  }

  // ---------- Recursos ----------
  listarRecursos(): Observable<Recurso[]> {
    return this.listarTodasAsPaginas<Recurso>(`${this.base}/recursos`);
  }
  registarRecurso(dto: RecursoRegistoDTO) {
    return this.http.post<DetalheDoRetorno<RecursoRegistoDTO>>(`${this.base}/recursos`, dto);
  }
  atualizarRecurso(id: string, dto: RecursoRegistoDTO) {
    return this.http.put<DetalheDoRetorno<RecursoRegistoDTO>>(`${this.base}/recursos/${id}`, dto);
  }
  eliminarRecurso(id: string) {
    return this.http.delete<DetalheDoRetorno<unknown>>(`${this.base}/recursos/${id}`);
  }

  // ---------- Políticas ----------
  /** Grelha completa numa só chamada: grupos, recursos com ações e os grupos de cada ação. */
  obterMatriz(): Observable<MatrizPolitica> {
    return this.http.get<DetalheDoRetorno<MatrizPolitica>>(`${this.base}/politicas/matriz`).pipe(
      map((r) => ({
        grupos: r.data?.grupos ?? [],
        recursos: (r.data?.recursos ?? []).map((rec) => ({
          ...rec,
          acoes: (rec.acoes ?? []).map((a) => ({ ...a, gruposIds: a.gruposIds ?? [] })),
        })),
      })),
    );
  }
  listarPoliticas(): Observable<Politica[]> {
    return this.listarTodasAsPaginas<Politica>(`${this.base}/politicas`);
  }
  registarPoliticas(dtos: PoliticaRegistoDTO[]) {
    return this.http.post<DetalheDoRetorno<PoliticaRegistoDTO[]>>(`${this.base}/politicas`, dtos);
  }
  eliminarPoliticas(ids: string[]) {
    return this.http.delete<DetalheDoRetorno<unknown>>(`${this.base}/politicas`, { body: ids });
  }

  /**
   * Os endpoints paginados (KeysetPageable) devolvem um "paginator".
   * Percorre as páginas enquanto temProximo for true e junta tudo numa lista.
   */
  private listarTodasAsPaginas<T>(url: string): Observable<T[]> {
    const pagina = (page: number) =>
      this.http
        .get<DetalheDoRetorno<T[]>>(url, {
          params: new HttpParams().set('page', page).set('size', environment.pageSize),
        })
        .pipe(map((r) => ({ page, itens: r.data ?? [], temProximo: !!r.paginator?.temProximo })));

    return pagina(0).pipe(
      expand((r) => (r.temProximo && r.itens.length > 0 ? pagina(r.page + 1) : EMPTY)),
      reduce((acc, r) => acc.concat(r.itens), [] as T[]),
    );
  }
}
