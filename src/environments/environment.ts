export const environment = {
  /** Base da API. Em desenvolvimento o proxy (proxy.conf.json) encaminha /api para http://localhost:9988. */
  apiUrl: '/api/v1',
  /** true = usa dados em memória (sem backend). */
  useMock: false,
  /** Tamanho de página usado nos endpoints paginados (grupos, políticas). */
  pageSize: 100,
};
