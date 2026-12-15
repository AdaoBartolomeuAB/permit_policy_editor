import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Permissao } from '../../core/models';
import { NotificacaoService } from '../../core/notificacao.service';

@Component({
  selector: 'app-permissoes',
  imports: [FormsModule],
  templateUrl: './permissoes.html',
})
export class Permissoes {
  private readonly api = inject(ApiService);
  private readonly notif = inject(NotificacaoService);

  readonly permissoes = signal<Permissao[]>([]);
  readonly carregando = signal(true);
  readonly formAberto = signal(false);
  readonly emEdicao = signal<Permissao | null>(null);

  form = { nome: '', referencia: '', descricao: '' };

  constructor() {
    this.carregar();
  }

  carregar() {
    this.carregando.set(true);
    this.api.listarPermissoes().subscribe({
      next: (p) => {
        this.permissoes.set([...p].sort((a, b) => a.nome.localeCompare(b.nome)));
        this.carregando.set(false);
      },
      error: (e) => {
        this.carregando.set(false);
        this.notif.erro(e, 'Erro ao carregar permissões');
      },
    });
  }

  /** Sugere a referência a partir do nome (ex.: "aprovar pedido" -> "APROVAR_PEDIDO"). */
  sugerirReferencia() {
    if (this.emEdicao()) return;
    this.form.referencia = this.form.nome
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .toUpperCase();
  }

  novo() {
    this.emEdicao.set(null);
    this.form = { nome: '', referencia: '', descricao: '' };
    this.formAberto.set(true);
  }

  editar(p: Permissao) {
    this.emEdicao.set(p);
    this.form = { nome: p.nome, referencia: p.referencia, descricao: p.descricao ?? '' };
    this.formAberto.set(true);
  }

  guardar() {
    const dto = {
      nome: this.form.nome.trim(),
      referencia: this.form.referencia.trim(),
      descricao: this.form.descricao.trim() || undefined,
    };
    if (!dto.nome || !dto.referencia) return;
    const p = this.emEdicao();
    (p ? this.api.atualizarPermissao(p.id, dto) : this.api.registarPermissao(dto)).subscribe({
      next: () => {
        this.notif.sucesso(p ? 'Permissão atualizada' : 'Permissão criada');
        this.formAberto.set(false);
        this.carregar();
      },
      error: (e) => this.notif.erro(e, 'Erro ao guardar permissão'),
    });
  }

  eliminar(p: Permissao) {
    if (!confirm(`Eliminar a permissão "${p.nome}"?`)) return;
    this.api.eliminarPermissao(p.id).subscribe({
      next: () => {
        this.notif.sucesso('Permissão eliminada');
        this.carregar();
      },
      error: (e) => this.notif.erro(e, 'Erro ao eliminar permissão'),
    });
  }
}
