import { inject, Injectable, Injector, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

export type TipoAlerta = 'exito' | 'error' | 'advertencia';

export interface Alerta {
  id: number;
  tipo: TipoAlerta;
  titulo: string;
  texto: string;
}

export interface Confirmacion {
  titulo: string;
  texto: string;
  textoAceptar: string;
}

@Injectable({ providedIn: 'root' })
export class AlertaService {
  private injector = inject(Injector);

  private get translate(): TranslateService {
    return this.injector.get(TranslateService);
  }

  readonly alertas = signal<Alerta[]>([]);
  readonly alertasCerrando = signal<Set<number>>(new Set());
  readonly confirmacion = signal<Confirmacion | null>(null);
  private contador = 0;
  private resolverConfirmacion: ((confirmada: boolean) => void) | null = null;
  private readonly duracionSalidaMs = 300;
  private readonly duracionPorDefectoMs = 4000;

  private mostrar(tipo: TipoAlerta, titulo: string, texto: string, duracionMs?: number) {
    const id = ++this.contador;
    this.alertas.update(actual => [...actual, { id, tipo, titulo, texto }]);
    setTimeout(() => this.cerrar(id), duracionMs ?? this.duracionPorDefectoMs);
  }

  exito(texto: string, titulo?: string, duracionMs?: number) {
    this.mostrar('exito', titulo ?? this.translate.instant('ALERTS.SUCCESS_TITLE'), texto, duracionMs);
  }

  error(texto: string, titulo?: string, duracionMs?: number) {
    this.mostrar('error', titulo ?? this.translate.instant('ALERTS.ERROR_TITLE'), texto, duracionMs);
  }

  advertencia(texto: string, titulo?: string, duracionMs?: number) {
    this.mostrar('advertencia', titulo ?? this.translate.instant('ALERTS.WARNING_TITLE'), texto, duracionMs);
  }

  advertenciaPersistente(texto: string, titulo?: string): number {
    const id = ++this.contador;
    this.alertas.update(actual => [...actual, {
      id,
      tipo: 'advertencia',
      titulo: titulo ?? this.translate.instant('ALERTS.WARNING_TITLE'),
      texto,
    }]);
    return id;
  }

  actualizar(id: number, texto: string) {
    this.alertas.update(actual => actual.map(alerta => alerta.id === id ? { ...alerta, texto } : alerta));
  }

  solicitarConfirmacion(
    titulo: string,
    texto: string,
    textoAceptar?: string
  ): Promise<boolean> {
    this.resolverConfirmacion?.(false);
    this.confirmacion.set({
      titulo,
      texto,
      textoAceptar: textoAceptar ?? this.translate.instant('ALERTS.CONFIRM')
    });

    return new Promise(resolve => {
      this.resolverConfirmacion = resolve;
    });
  }

  responderConfirmacion(confirmada: boolean) {
    const resolver = this.resolverConfirmacion;
    this.resolverConfirmacion = null;
    this.confirmacion.set(null);
    resolver?.(confirmada);
  }

  cerrar(id: number) {
    if (this.alertasCerrando().has(id)) return;

    this.alertasCerrando.update(actual => new Set(actual).add(id));
    setTimeout(() => {
      this.alertas.update(actual => actual.filter(a => a.id !== id));
      this.alertasCerrando.update(actual => {
        const nuevas = new Set(actual);
        nuevas.delete(id);
        return nuevas;
      });
    }, this.duracionSalidaMs);
  }
}
