import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Permissao, Recurso } from '../../core/models';
import { NotificacaoService } from '../../core/notificacao.service';

@Component({
  selector: 'app-recursos',
  imports: [FormsModule],
  templateUrl: './recursos.html',
})
export class Recursos {
  private readonly api = inject(ApiService);
  private readonly notif = inject(NotificacaoService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly recursos = signal<Recurso[]>([]);
  readonly permissoes = signal<Permissao[]>([]);
  readonly carregando = signal(true);
  readonly formAberto = signal(false);
  readonly emEdicao = signal<Recurso | null>(null);

  form = { nome: '', referencia: '', uri: '', descricao: '' };
  readonly selecionadas = signal(new Set<string>());

  constructor() {
    this.carregar();
  }

  carregar() {
    this.carregando.set(true);
    forkJoin({ recursos: this.api.listarRecursos(), permissoes: this.api.listarPermissoes() }).subscribe({
      next: ({ recursos, permissoes }) => {
        this.recursos.set([...recursos].sort((a, b) => a.nome.localeCompare(b.nome)));
        this.permissoes.set([...permissoes].sort((a, b) => a.nome.localeCompare(b.nome)));
        this.carregando.set(false);

        // Vindo do menu "Editar recurso" do Policy Editor: /recursos?editar=<id>
        const editarId = this.route.snapshot.queryParamMap.get('editar');
        if (editarId) {
          const r = this.recursos().find((x) => x.id === editarId);
          if (r) this.editar(r);
          this.router.navigate([], { queryParams: {}, replaceUrl: true });
        }
      },
      error: (e) => {
        this.carregando.set(false);
        this.notif.erro(e, 'Erro ao carregar recursos');
      },
    });
  }

  novo() {
    this.emEdicao.set(null);
    this.form = { nome: '', referencia: '', uri: '', descricao: '' };
    this.selecionadas.set(new Set());
    this.formAberto.set(true);
  }

  editar(r: Recurso) {
    this.emEdicao.set(r);
    this.form = { nome: r.nome, referencia: r.referencia, uri: r.uri, descricao: r.descricao ?? '' };
    this.selecionadas.set(new Set(r.permissoes.map((p) => p.id)));
    this.formAberto.set(true);
  }

  sugerirCampos() {
    if (this.emEdicao()) return;
    const slug = this.form.nome
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-');
    this.form.referencia = slug.replace(/-/g, '_').toUpperCase();
    this.form.uri = slug ? `/${slug}s` : '';
  }

  alternarPermissao(id: string) {
    this.selecionadas.update((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  valido() {
    return !!(this.form.nome.trim() && this.form.referencia.trim() && this.form.uri.trim() && this.selecionadas().size > 0);
  }

  guardar() {
    if (!this.valido()) return;
    const dto = {
      nome: this.form.nome.trim(),
      referencia: this.form.referencia.trim(),
      uri: this.form.uri.trim(),
      descricao: this.form.descricao.trim() || undefined,
      permissoesIds: [...this.selecionadas()],
    };
    const r = this.emEdicao();
    (r ? this.api.atualizarRecurso(r.id, dto) : this.api.registarRecurso(dto)).subscribe({
      next: () => {
        this.notif.sucesso(r ? 'Recurso atualizado' : 'Recurso criado');
        this.formAberto.set(false);
        this.carregar();
      },
      error: (e) => this.notif.erro(e, 'Erro ao guardar recurso'),
    });
  }

  eliminar(r: Recurso) {
    if (!confirm(`Eliminar o recurso "${r.nome}"?`)) return;
    this.api.eliminarRecurso(r.id).subscribe({
      next: () => {
        this.notif.sucesso('Recurso eliminado');
        this.carregar();
      },
      error: (e) => this.notif.erro(e, 'Erro ao eliminar recurso'),
    });
  }
}
