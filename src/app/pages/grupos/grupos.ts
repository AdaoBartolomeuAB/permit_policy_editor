import { Component, computed, inject, signal } from '@angular/core';
import { SlicePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Grupo, Permissao } from '../../core/models';
import { NotificacaoService } from '../../core/notificacao.service';

@Component({
  selector: 'app-grupos',
  imports: [FormsModule, SlicePipe],
  templateUrl: './grupos.html',
})
export class Grupos {
  private readonly api = inject(ApiService);
  private readonly notif = inject(NotificacaoService);

  readonly grupos = signal<Grupo[]>([]);
  readonly permissoes = signal<Permissao[]>([]);
  readonly carregando = signal(true);
  readonly formAberto = signal(false);
  readonly emEdicao = signal<Grupo | null>(null);

  form = { nome: '', descricao: '' };
  readonly selecionadas = signal(new Set<string>());
  readonly todasSelecionadas = computed(
    () => this.permissoes().length > 0 && this.permissoes().every((p) => this.selecionadas().has(p.id)),
  );

  constructor() {
    this.carregar();
  }

  carregar() {
    this.carregando.set(true);
    forkJoin({ grupos: this.api.listarGrupos(), permissoes: this.api.listarPermissoes() }).subscribe({
      next: ({ grupos, permissoes }) => {
        this.grupos.set([...grupos].sort((a, b) => a.nome.localeCompare(b.nome)));
        this.permissoes.set([...permissoes].sort((a, b) => a.nome.localeCompare(b.nome)));
        this.carregando.set(false);
      },
      error: (e) => {
        this.carregando.set(false);
        this.notif.erro(e, 'Erro ao carregar grupos');
      },
    });
  }

  novo() {
    this.emEdicao.set(null);
    this.form = { nome: '', descricao: '' };
    this.selecionadas.set(new Set());
    this.formAberto.set(true);
  }

  editar(g: Grupo) {
    this.emEdicao.set(g);
    this.form = { nome: g.nome, descricao: g.descricao ?? '' };
    this.selecionadas.set(new Set((g.permissoes ?? []).map((p) => p.id)));
    this.formAberto.set(true);
  }

  alternarPermissao(id: string) {
    this.selecionadas.update((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  alternarTodas() {
    this.selecionadas.set(this.todasSelecionadas() ? new Set() : new Set(this.permissoes().map((p) => p.id)));
  }

  guardar() {
    const dto = {
      nome: this.form.nome.trim(),
      descricao: this.form.descricao.trim() || undefined,
      permissoesIds: [...this.selecionadas()],
    };
    if (!dto.nome) return;
    const g = this.emEdicao();

    (g ? this.api.atualizarGrupo(g.id, dto) : this.api.registarGrupo(dto)).subscribe({
      next: () => {
        this.notif.sucesso(g ? 'Grupo atualizado' : 'Grupo criado');
        this.formAberto.set(false);
        this.carregar();
      },
      error: (e) => this.notif.erro(e, 'Erro ao guardar grupo'),
    });
  }

  eliminar(g: Grupo) {
    if (!confirm(`Eliminar o grupo "${g.nome}"?`)) return;
    this.api.eliminarGrupo(g.id).subscribe({
      next: () => {
        this.notif.sucesso('Grupo eliminado');
        this.carregar();
      },
      error: (e) => this.notif.erro(e, 'Erro ao eliminar grupo'),
    });
  }
}
