import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Grupo, Politica, PoliticaRegistoDTO, Recurso, chaveCelula } from '../../core/models';
import { NotificacaoService } from '../../core/notificacao.service';

type EstadoLinha = 'todas' | 'algumas' | 'nenhuma';

@Component({
  selector: 'app-policy-editor',
  imports: [FormsModule, RouterLink],
  templateUrl: './policy-editor.html',
})
export class PolicyEditor {
  private readonly api = inject(ApiService);
  private readonly notif = inject(NotificacaoService);
  private readonly router = inject(Router);

  /** Menu de contexto do recurso (posição fixa no ecrã). */
  readonly menu = signal<{ recurso: Recurso; x: number; y: number } | null>(null);

  readonly carregando = signal(true);
  readonly aGuardar = signal(false);
  readonly erroCarregamento = signal<string | null>(null);

  readonly grupos = signal<Grupo[]>([]);
  readonly recursos = signal<Recurso[]>([]);

  /** Estado vindo da API: chave da célula -> id da política. */
  private readonly originais = signal(new Map<string, string>());
  /** Estado de trabalho (o que está marcado no ecrã). */
  readonly marcadas = signal(new Set<string>());

  readonly filtro = signal('');
  readonly fechados = signal(new Set<string>());
  readonly ultimaAtualizacao = signal<Date | null>(null);

  readonly novoGrupoAberto = signal(false);
  novoGrupoNome = '';

  readonly recursosFiltrados = computed(() => {
    const f = this.filtro().trim().toLowerCase();
    if (!f) return this.recursos();
    return this.recursos()
      .map((r) => {
        if (r.nome.toLowerCase().includes(f)) return r;
        const permissoes = r.permissoes.filter((p) => p.nome.toLowerCase().includes(f));
        return permissoes.length ? { ...r, permissoes } : null;
      })
      .filter((r): r is Recurso => r !== null);
  });

  readonly aAdicionar = computed<PoliticaRegistoDTO[]>(() => {
    const orig = this.originais();
    return [...this.marcadas()]
      .filter((k) => !orig.has(k))
      .map((k) => {
        const [grupoId, recursoId, permissaoId] = k.split('|');
        return { grupoId, recursoId, permissaoId };
      });
  });

  readonly aRemover = computed<string[]>(() => {
    const marc = this.marcadas();
    return [...this.originais()].filter(([k]) => !marc.has(k)).map(([, id]) => id);
  });

  readonly totalAlteracoes = computed(() => this.aAdicionar().length + this.aRemover().length);

  constructor() {
    this.carregar();
  }

  carregar() {
    this.carregando.set(true);
    this.erroCarregamento.set(null);
    forkJoin({
      grupos: this.api.listarGrupos(),
      recursos: this.api.listarRecursos(),
      politicas: this.api.listarPoliticas(),
    }).subscribe({
      next: ({ grupos, recursos, politicas }) => {
        this.grupos.set([...grupos].sort((a, b) => a.nome.localeCompare(b.nome)));
        this.recursos.set(
          [...recursos]
            .sort((a, b) => a.nome.localeCompare(b.nome))
            .map((r) => ({ ...r, permissoes: [...(r.permissoes ?? [])].sort((a, b) => a.nome.localeCompare(b.nome)) })),
        );
        this.aplicarPoliticas(politicas);
        this.ultimaAtualizacao.set(new Date());
        this.carregando.set(false);
      },
      error: (e) => {
        this.carregando.set(false);
        this.erroCarregamento.set('Não foi possível carregar os dados da API.');
        this.notif.erro(e, 'Erro ao carregar políticas');
      },
    });
  }

  private aplicarPoliticas(politicas: Politica[]) {
    const mapa = new Map<string, string>();
    politicas.forEach((p) => mapa.set(chaveCelula(p.grupo.id, p.recurso.id, p.permissao.id), p.id));
    this.originais.set(mapa);
    this.marcadas.set(new Set(mapa.keys()));
  }

  // ---------- Células ----------
  marcada(g: Grupo, r: Recurso, permissaoId: string) {
    return this.marcadas().has(chaveCelula(g.id, r.id, permissaoId));
  }

  alterada(g: Grupo, r: Recurso, permissaoId: string) {
    const k = chaveCelula(g.id, r.id, permissaoId);
    return this.marcadas().has(k) !== this.originais().has(k);
  }

  alternar(g: Grupo, r: Recurso, permissaoId: string) {
    const k = chaveCelula(g.id, r.id, permissaoId);
    this.marcadas.update((s) => {
      const n = new Set(s);
      n.has(k) ? n.delete(k) : n.add(k);
      return n;
    });
  }

  // ---------- Linha do recurso (checkbox tri-estado) ----------
  estadoRecurso(g: Grupo, r: Recurso): EstadoLinha {
    if (!r.permissoes.length) return 'nenhuma';
    const n = r.permissoes.filter((p) => this.marcada(g, r, p.id)).length;
    return n === 0 ? 'nenhuma' : n === r.permissoes.length ? 'todas' : 'algumas';
  }

  alternarRecurso(g: Grupo, r: Recurso) {
    const marcarTodas = this.estadoRecurso(g, r) !== 'todas';
    this.marcadas.update((s) => {
      const n = new Set(s);
      r.permissoes.forEach((p) => {
        const k = chaveCelula(g.id, r.id, p.id);
        marcarTodas ? n.add(k) : n.delete(k);
      });
      return n;
    });
  }

  alternarExpansao(r: Recurso) {
    this.fechados.update((s) => {
      const n = new Set(s);
      n.has(r.id) ? n.delete(r.id) : n.add(r.id);
      return n;
    });
  }

  expandirTodos(expandir: boolean) {
    this.fechados.set(expandir ? new Set() : new Set(this.recursos().map((r) => r.id)));
  }

  // ---------- Menu do recurso ----------
  abrirMenu(r: Recurso, ev: MouseEvent) {
    ev.stopPropagation();
    if (this.menu()?.recurso.id === r.id) {
      this.menu.set(null);
      return;
    }
    const alvo = (ev.currentTarget as HTMLElement).closest('td')!.getBoundingClientRect();
    this.menu.set({ recurso: r, x: alvo.left, y: alvo.bottom });
  }

  @HostListener('document:click')
  @HostListener('document:keydown.escape')
  fecharMenu() {
    this.menu.set(null);
  }

  /** O menu usa posição fixa; fecha-se ao redimensionar (e ao fazer scroll na grelha) para não ficar desalinhado. */
  @HostListener('window:resize')
  aoRedimensionar() {
    this.fecharMenu();
  }

  /** Desmarca todas as ações do recurso em todos os grupos. */
  limparPermissoes(r: Recurso) {
    this.definirRecursoParaTodos(r, false);
    this.fecharMenu();
  }

  /** Marca todas as ações do recurso em todos os grupos. */
  permitirTudo(r: Recurso) {
    this.definirRecursoParaTodos(r, true);
    this.fecharMenu();
  }

  private definirRecursoParaTodos(r: Recurso, marcar: boolean) {
    this.marcadas.update((s) => {
      const n = new Set(s);
      this.grupos().forEach((g) =>
        r.permissoes.forEach((p) => {
          const k = chaveCelula(g.id, r.id, p.id);
          marcar ? n.add(k) : n.delete(k);
        }),
      );
      return n;
    });
  }

  editarRecurso(r: Recurso) {
    this.fecharMenu();
    if (this.totalAlteracoes() > 0 && !confirm('Tens alterações por guardar que vais perder. Continuar?')) return;
    this.router.navigate(['/recursos'], { queryParams: { editar: r.id } });
  }

  eliminarRecurso(r: Recurso) {
    this.fecharMenu();
    if (!confirm(`Eliminar o recurso "${r.nome}"? As políticas associadas deixam de existir.`)) return;
    this.api.eliminarRecurso(r.id).subscribe({
      next: () => {
        this.notif.sucesso(`Recurso "${r.nome}" eliminado`);
        // Remove localmente, mantendo as outras alterações pendentes
        const doRecurso = (k: string) => k.split('|')[1] === r.id;
        this.recursos.update((l) => l.filter((x) => x.id !== r.id));
        this.originais.update((m) => new Map([...m].filter(([k]) => !doRecurso(k))));
        this.marcadas.update((s) => new Set([...s].filter((k) => !doRecurso(k))));
      },
      error: (e) => this.notif.erro(e, 'Erro ao eliminar recurso'),
    });
  }

  // ---------- Guardar / descartar ----------
  descartar() {
    this.marcadas.set(new Set(this.originais().keys()));
  }

  guardar() {
    const adicionar = this.aAdicionar();
    const remover = this.aRemover();
    if (!adicionar.length && !remover.length) return;

    this.aGuardar.set(true);
    forkJoin([
      adicionar.length ? this.api.registarPoliticas(adicionar) : of(null),
      remover.length ? this.api.eliminarPoliticas(remover) : of(null),
    ]).subscribe({
      next: () => {
        this.notif.sucesso(`${adicionar.length} adicionada(s), ${remover.length} removida(s)`);
        // Recarrega as políticas para obter os ids das novas
        this.api.listarPoliticas().subscribe({
          next: (p) => {
            this.aplicarPoliticas(p);
            this.ultimaAtualizacao.set(new Date());
            this.aGuardar.set(false);
          },
          error: (e) => {
            this.aGuardar.set(false);
            this.notif.erro(e, 'Erro ao recarregar políticas');
          },
        });
      },
      error: (e) => {
        this.aGuardar.set(false);
        this.notif.erro(e, 'Erro ao guardar políticas');
      },
    });
  }

  // ---------- Novo grupo (coluna "+") ----------
  criarGrupo() {
    const nome = this.novoGrupoNome.trim();
    if (!nome) return;
    this.api.registarGrupo({ nome }).subscribe({
      next: () => {
        this.notif.sucesso(`Grupo "${nome}" criado`);
        this.novoGrupoNome = '';
        this.novoGrupoAberto.set(false);
        this.api.listarGrupos().subscribe((g) => this.grupos.set([...g].sort((a, b) => a.nome.localeCompare(b.nome))));
      },
      error: (e) => this.notif.erro(e, 'Erro ao criar grupo'),
    });
  }
}
