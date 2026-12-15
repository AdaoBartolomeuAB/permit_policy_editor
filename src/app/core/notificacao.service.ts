import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';

export interface Notificacao {
  id: number;
  tipo: 'sucesso' | 'erro';
  texto: string;
}

/** Toasts simples, sem dependências externas. */
@Injectable({ providedIn: 'root' })
export class NotificacaoService {
  private seq = 0;
  readonly itens = signal<Notificacao[]>([]);

  sucesso(texto: string) {
    this.mostrar('sucesso', texto);
  }

  erro(e: unknown, fallback = 'Ocorreu um erro') {
    let texto = fallback;
    if (e instanceof HttpErrorResponse) {
      texto =
        e.error?.retorno?.mensagem ??
        e.error?.data?.details ??
        (e.status === 0 ? 'Não foi possível contactar a API' : `${fallback} (${e.status})`);
    }
    this.mostrar('erro', texto);
  }

  fechar(id: number) {
    this.itens.update((l) => l.filter((n) => n.id !== id));
  }

  private mostrar(tipo: Notificacao['tipo'], texto: string) {
    const id = ++this.seq;
    this.itens.update((l) => [...l, { id, tipo, texto }]);
    setTimeout(() => this.fechar(id), 4000);
  }
}
