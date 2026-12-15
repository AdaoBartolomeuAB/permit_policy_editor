import { HttpEvent, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Grupo, Permissao, Politica, PoliticaRegistoDTO, Recurso } from './models';

/**
 * Backend em memória que imita os endpoints de grupos, permissões, recursos e políticas.
 * Só é ativado com environment.useMock = true (npm run start:mock).
 */
const uuid = () => crypto.randomUUID();
const agora = () => new Date().toISOString();

const perm = (nome: string): Permissao => ({
  id: uuid(),
  nome,
  referencia: nome.toUpperCase(),
  dataCriacao: agora(),
});
const P = {
  create: perm('create'),
  read: perm('read'),
  update: perm('update'),
  delete: perm('delete'),
  aprovar: perm('aprovar'),
};
const permissoes: Permissao[] = Object.values(P);

const crud = [P.create, P.read, P.update, P.delete];
const recursos: Recurso[] = [
  {
    id: uuid(),
    nome: 'Documento',
    referencia: 'DOCUMENTO',
    uri: '/documentos',
    permissoes: [P.aprovar, ...crud],
  },
  { id: uuid(), nome: 'Grupo', referencia: 'GRUPO', uri: '/grupos', permissoes: [...crud] },
  {
    id: uuid(),
    nome: 'Objectivo',
    referencia: 'OBJECTIVO',
    uri: '/objectivos',
    permissoes: [...crud],
  },
  {
    id: uuid(),
    nome: 'Pagamento',
    referencia: 'PAGAMENTO',
    uri: '/pagamentos',
    permissoes: [P.aprovar, P.read, P.create],
  },
];

const grupo = (nome: string, descricao: string): Grupo => ({
  id: uuid(),
  nome,
  descricao,
  referencia: nome.toUpperCase(),
  dataCriacao: agora(),
});
const grupos: Grupo[] = [
  { ...grupo('admin', 'Acesso total'), permissoes: [...permissoes] },
  { ...grupo('aprovador', 'Aprova documentos e pagamentos'), permissoes: [P.aprovar, P.read] },
  { ...grupo('editor', 'Cria e edita conteúdos'), permissoes: [P.create, P.read, P.update] },
  { ...grupo('viewer', 'Só leitura'), permissoes: [P.read] },
];

const politicas: Politica[] = [];
const addPol = (g: Grupo, r: Recurso, p: Permissao) =>
  politicas.push({
    id: uuid(),
    grupo: { id: g.id, nome: g.nome },
    recurso: { id: r.id, nome: r.nome },
    permissao: { id: p.id, nome: p.nome },
  });

// admin: tudo
recursos.forEach((r) => r.permissoes.forEach((p) => addPol(grupos[0], r, p)));
// aprovador
addPol(grupos[1], recursos[0], P.aprovar);
addPol(grupos[1], recursos[0], P.read);
addPol(grupos[1], recursos[3], P.aprovar);
addPol(grupos[1], recursos[3], P.read);
// editor
[P.create, P.read, P.update].forEach((p) => addPol(grupos[2], recursos[0], p));
// viewer
recursos.forEach((r) => addPol(grupos[3], r, P.read));

const ok = <T>(data: T, mensagem = 'Sucesso', paginator?: object): Observable<HttpEvent<unknown>> =>
  of(
    new HttpResponse({
      status: 200,
      body: { data, retorno: { status: 200, mensagem, timestamp: agora() }, paginator },
    }),
  ).pipe(delay(200));

const erro = (status: number, mensagem: string) =>
  throwError(() => new HttpErrorResponse({ status, error: { retorno: { status, mensagem } } }));

const paginar = <T>(req: HttpRequest<unknown>, lista: T[]) => {
  const page = Number(req.params.get('page') ?? 0);
  const size = Number(req.params.get('size') ?? 20);
  const totalPages = Math.max(1, Math.ceil(lista.length / size));
  return ok(lista.slice(page * size, (page + 1) * size), 'Sucesso', {
    numeroPagina: page,
    totalElementos: lista.length,
    totalPages,
    temAnterior: page > 0,
    temProximo: page + 1 < totalPages,
    primeiro: page === 0,
    ultimo: page + 1 >= totalPages,
  });
};

export const mockBackendInterceptor: HttpInterceptorFn = (req, next) => {
  if (!environment.useMock || !req.url.startsWith(environment.apiUrl)) return next(req);

  const path = req.url.substring(environment.apiUrl.length);
  const body = req.body as any;
  const [, colecao, id] = path.split('/');

  switch (`${req.method} ${colecao}${id ? '/:id' : ''}`) {
    // Grupos
    case 'GET grupos':
      return paginar(req, grupos);
    case 'POST grupos': {
      if (grupos.some((g) => g.nome.toLowerCase() === body.nome.toLowerCase()))
        return erro(409, 'Já existe um grupo com esse nome');
      grupos.push({
        ...grupo(body.nome, body.descricao),
        permissoes: permissoes.filter((p) => (body.permissoesIds ?? []).includes(p.id)),
      });
      return ok(body, 'Grupo registado com sucesso');
    }
    case 'PUT grupos/:id': {
      const g = grupos.find((x) => x.id === id);
      if (!g) return erro(404, 'Grupo não encontrado');
      Object.assign(g, {
        nome: body.nome,
        descricao: body.descricao,
        permissoes: permissoes.filter((p) => (body.permissoesIds ?? []).includes(p.id)),
        dataUltimaAtualizacao: agora(),
      });
      politicas.filter((p) => p.grupo.id === id).forEach((p) => (p.grupo.nome = body.nome));
      return ok(body, 'Grupo atualizado com sucesso');
    }
    case 'DELETE grupos/:id': {
      if (politicas.some((p) => p.grupo.id === id))
        return erro(409, 'O grupo tem políticas associadas');
      grupos.splice(
        grupos.findIndex((g) => g.id === id),
        1,
      );
      return ok(null, 'Grupo eliminado com sucesso');
    }

    // Permissões
    case 'GET permissoes/:id':
      return ok(permissoes.find((p) => p.id === id));
    case 'GET permissoes':
      return paginar(req, permissoes);
    case 'POST permissoes': {
      if (permissoes.some((p) => p.referencia === body.referencia))
        return erro(409, 'Já existe uma permissão com essa referência');
      permissoes.push({
        id: uuid(),
        nome: body.nome,
        referencia: body.referencia,
        descricao: body.descricao,
        dataCriacao: agora(),
      });
      return ok(body, 'Permissão registada com sucesso');
    }
    case 'PUT permissoes/:id': {
      const p = permissoes.find((x) => x.id === id);
      if (!p) return erro(404, 'Permissão não encontrada');
      Object.assign(p, { nome: body.nome, referencia: body.referencia, descricao: body.descricao });
      recursos.forEach((r) =>
        r.permissoes.filter((x) => x.id === id).forEach((x) => Object.assign(x, p)),
      );
      politicas.filter((x) => x.permissao.id === id).forEach((x) => (x.permissao.nome = body.nome));
      return ok(body, 'Permissão atualizada com sucesso');
    }
    case 'DELETE permissoes/:id': {
      if (recursos.some((r) => r.permissoes.some((p) => p.id === id)))
        return erro(409, 'A permissão está associada a recursos');
      permissoes.splice(
        permissoes.findIndex((p) => p.id === id),
        1,
      );
      return ok(null, 'Permissão eliminada com sucesso');
    }

    // Recursos
    case 'GET recursos':
      return paginar(req, recursos);
    case 'GET recursos/:id':
      return ok(recursos.find((r) => r.id === id));
    case 'POST recursos': {
      recursos.push({
        id: uuid(),
        nome: body.nome,
        referencia: body.referencia,
        uri: body.uri,
        descricao: body.descricao,
        permissoes: permissoes.filter((p) => body.permissoesIds.includes(p.id)),
        dataCriacao: agora(),
      });
      return ok(body, 'Recurso registado com sucesso');
    }
    case 'PUT recursos/:id': {
      const r = recursos.find((x) => x.id === id);
      if (!r) return erro(404, 'Recurso não encontrado');
      Object.assign(r, {
        nome: body.nome,
        referencia: body.referencia,
        uri: body.uri,
        descricao: body.descricao,
        permissoes: permissoes.filter((p) => body.permissoesIds.includes(p.id)),
      });
      // remove políticas de ações que o recurso deixou de ter
      for (let i = politicas.length - 1; i >= 0; i--) {
        const p = politicas[i];
        if (p.recurso.id === id && !body.permissoesIds.includes(p.permissao.id))
          politicas.splice(i, 1);
      }
      return ok(body, 'Recurso atualizado com sucesso');
    }
    case 'DELETE recursos/:id': {
      // Tal como no Permit.io, eliminar o recurso remove as políticas associadas
      for (let i = politicas.length - 1; i >= 0; i--)
        if (politicas[i].recurso.id === id) politicas.splice(i, 1);
      recursos.splice(
        recursos.findIndex((r) => r.id === id),
        1,
      );
      return ok(null, 'Recurso eliminado com sucesso');
    }

    // Políticas
    case 'GET politicas/:id': {
      if (id !== 'matriz') return ok(politicas.find((p) => p.id === id));
      return ok({
        grupos: grupos.map((g) => ({ id: g.id, nome: g.nome })),
        recursos: recursos.map((r) => ({
          id: r.id,
          nome: r.nome,
          uri: r.uri,
          acoes: r.permissoes.map((p) => ({
            permissaoId: p.id,
            nome: p.nome,
            gruposIds: politicas
              .filter((x) => x.recurso.id === r.id && x.permissao.id === p.id)
              .map((x) => x.grupo.id),
          })),
        })),
      });
    }
    case 'GET politicas':
      return paginar(req, politicas);
    case 'POST politicas': {
      (body as PoliticaRegistoDTO[]).forEach((dto) => {
        const g = grupos.find((x) => x.id === dto.grupoId)!;
        const r = recursos.find((x) => x.id === dto.recursoId)!;
        const p = permissoes.find((x) => x.id === dto.permissaoId)!;
        addPol(g, r, p);
      });
      return ok(body, 'Políticas registadas com sucesso');
    }
    case 'DELETE politicas': {
      const ids = new Set(body as string[]);
      for (let i = politicas.length - 1; i >= 0; i--)
        if (ids.has(politicas[i].id)) politicas.splice(i, 1);
      return ok(null, 'Políticas eliminadas com sucesso');
    }
  }
  return erro(404, `Mock: rota não implementada (${req.method} ${path})`);
};
