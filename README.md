# Políticas App (Angular)

Uma app pequena que reproduz o **Policy Editor do Permit.io** com o teu modelo:

| Permit.io        | Aqui            | Endpoint                         |
|------------------|-----------------|----------------------------------|
| Role (coluna)    | **Grupo**       | `/api/v1/grupos`                 |
| Resource (linha) | **Recurso**     | `/api/v1/recursos`               |
| Action           | **Permissão**   | `/api/v1/permissoes`             |
| Visto na grelha  | **Política**    | `/api/v1/politicas`              |

## Correr

```bash
npm install

# Sem backend (dados em memória)
npm run start:mock

# Com a tua API em http://localhost:9988 (o proxy.conf.json encaminha /api)
npm start
```

Abre http://localhost:4200.

## Funcionalidades

- **Policy Editor**: grelha com os grupos nas colunas e os recursos e as suas ações nas linhas.
  Carrega tudo numa só chamada: `GET /api/v1/politicas/matriz`.
  - O visto no recurso tem três estados (todas, algumas ou nenhuma das ações) e marca ou desmarca todas as ações de uma vez.
  - As alterações ficam pendentes, destacadas a amarelo, até carregares em **Guardar alterações**.
    Ao guardar, a app envia um `POST /politicas` com as novas e um `DELETE /politicas` (body = ids) com as removidas.
    Como a matriz não traz os ids das políticas, quando há remoções a app vai buscá-los a `GET /politicas`;
    no fim volta a pedir a matriz.
  - Inclui filtro, expandir/recolher e um botão **+** para criar grupos diretamente na grelha.
  - Ao clicar no nome de um recurso abre-se um menu com: **Limpar permissões** e **Permitir tudo**
    (em todos os grupos, ficando como alterações pendentes), **Editar recurso** (abre o formulário no
    separador Recursos) e **Eliminar recurso**.
- **Recursos**: CRUD, com a escolha das ações (`permissoesIds`, pelo menos uma).
- **Grupos**: CRUD, com a escolha das permissões do grupo (`permissoesIds`).
- **Permissões**: CRUD das ações.

## Estrutura

```
src/app/
  core/
    models.ts                  # Interfaces alinhadas com o OpenAPI
    api.service.ts             # Chamadas HTTP (percorre a paginação automaticamente)
    mock-backend.interceptor.ts# Backend falso para o modo mock
    notificacao.service.ts     # Toasts
  pages/
    policy-editor/             # A matriz
    recursos/  grupos/  permissoes/
src/environments/              # environment.ts (API real) e environment.mock.ts
```

## Notas

- **Paginação**: todas as listagens (`/grupos`, `/recursos`, `/permissoes`, `/politicas`) são chamadas com `?page=0&size=100` e o serviço segue
  `paginator.temProximo`. Se o teu `KeysetPageable` usar outros nomes de parâmetros, ajusta-os em
  `api.service.ts` (`listarTodasAsPaginas`).
- **Autenticação**: se a API exigir JWT, adiciona um interceptor em `app.config.ts` que envie o header `Authorization`.
- **CORS**: em desenvolvimento o proxy evita problemas de CORS. Em produção, serve a app no mesmo domínio da API
  ou configura o CORS no Spring.
