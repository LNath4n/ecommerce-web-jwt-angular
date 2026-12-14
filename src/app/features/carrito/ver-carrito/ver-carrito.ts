import { Component, inject, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { BehaviorSubject, catchError, map, of, switchMap } from 'rxjs';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LucideTrash2, LucidePackage } from '@lucide/angular';
import { CarritosService } from '@core/services/carrito/CarritosService';
import { AlertaService } from '@core/services/modals/ModalsService';
import { ErrorMensajesService, OpcionesError } from '@core/services/errores/ErrorMensajesService';
import { reglasStock } from '@core/services/errores/reglas-error';
import { CartResponse } from '@core/models/carrito/carritoModels';
import { PageHero } from '../../layout/page-hero/page-hero';
type ItemCarrito = CartResponse['items'][number];

@Component({
  selector: 'app-ver-carrito',
  imports: [CommonModule, LucideTrash2, LucidePackage, TranslatePipe, PageHero],
  templateUrl: './ver-carrito.html',
  styleUrl: './ver-carrito.css',
})
export class VerCarrito implements OnDestroy {
  private carritoService = inject(CarritosService);
  private alerta = inject(AlertaService);
  private router = inject(Router);
  private translate = inject(TranslateService);
  private errores = inject(ErrorMensajesService);

  // IDs de productos cuya imagen no cargó (se muestra el ícono de paquete)
  private imagenesFallidas = signal<Set<number>>(new Set());

  // Un temporizador por producto para el debounce de la cantidad
  private temporizadores = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly debounceMs = 700;

  // Cada .next() vuelve a pedir el carrito sin vaciar la pantalla mientras llega
  private recargar$ = new BehaviorSubject<void>(undefined);
  private ordenProductos: number[] = [];
  errorCarga = signal<string | null>(null);
  carrito$ = this.recargar$.pipe(
    switchMap(() => {
      this.errorCarga.set(null);
      return this.carritoService.obtenerCarrito().pipe(
        map(carrito => this.conservarOrden(carrito)),
        catchError(error => {
          // 404 = el cliente aún no tiene carrito: se trata como carrito vacío
          if (this.errores.tieneStatus(error, 404)) {
            this.ordenProductos = [];
            return of(null);
          }

          this.errorCarga.set(this.errores.resolver(error, this.opcionesError('CART.LOAD_ERROR')));
          return of(null);
        })
      );
    })
  );

  ngOnDestroy() {
    this.temporizadores.forEach(clearTimeout);
    this.temporizadores.clear();
  }

  private conservarOrden(carrito: CartResponse): CartResponse {
    const posiciones = new Map<number, number>();
    this.ordenProductos.forEach((productId, index) => posiciones.set(productId, index));

    const items = [...carrito.items].sort((a, b) => {
      const posicionA = posiciones.get(a.productId);
      const posicionB = posiciones.get(b.productId);
      if (posicionA === undefined) return posicionB === undefined ? 0 : 1;
      if (posicionB === undefined) return -1;
      return posicionA - posicionB;
    });

    this.ordenProductos = items.map(item => item.productId);
    return { ...carrito, items };
  }

  imagenFallida(productoId: number): boolean {
    return this.imagenesFallidas().has(productoId);
  }

  marcarImagenFallida(productoId: number) {
    this.imagenesFallidas.update(s => new Set(s).add(productoId));
  }

  cambiarCantidad(item: ItemCarrito, delta: number) {
    const nueva = item.quantity + delta;
    if (nueva < 1) return;
    this.actualizarCantidad(item, nueva);
  }

  // Se dispara en cada tecla; solo "agenda" la validación
  programarEdicion(item: ItemCarrito, event: Event) {
    const input = event.target as HTMLInputElement;

    clearTimeout(this.temporizadores.get(item.productId));
    this.temporizadores.set(
      item.productId,
      setTimeout(() => {
        this.temporizadores.delete(item.productId);
        this.editarCantidad(item, input);
      }, this.debounceMs)
    );
  }

  private async editarCantidad(item: ItemCarrito, input: HTMLInputElement) {
    const texto = input.value.trim();

    // Solo enteros no negativos: rechaza strings, negativos, decimales y vacío
    if (!/^\d+$/.test(texto)) {
      input.value = String(item.quantity);
      return;
    }

    const nueva = Number(texto);

    if (nueva === 0) {
      const confirmada = await this.solicitarConfirmacionEliminar(item);

      if (confirmada) {
        this.eliminar(item.productId);
      } else {
        input.value = String(item.quantity);
      }
      return;
    }

    if (nueva === item.quantity) {
      input.value = String(item.quantity); // normaliza "007" -> "7"
      return;
    }

    this.actualizarCantidad(item, nueva, input);
  }

  private actualizarCantidad(item: ItemCarrito, cantidad: number, input?: HTMLInputElement) {
    const request = { productId: item.productId, quantity: cantidad };

    this.carritoService.actualizar(request).subscribe({
      next: () => this.recargar$.next(),
      error: error => {
        // Si falla (ej. sin stock), regresamos el input a la cantidad anterior
        if (input) input.value = String(item.quantity);

        this.alerta.error(this.errores.resolver(error, this.opcionesError('CART.UPDATE_QUANTITY_ERROR')));
        if (this.errores.tieneStatus(error, 404)) {
          this.recargar$.next();
        }
      }
    });
  }

  async confirmarEliminar(item: ItemCarrito) {
    if (await this.solicitarConfirmacionEliminar(item)) {
      this.eliminar(item.productId);
    }
  }

  private solicitarConfirmacionEliminar(item: ItemCarrito): Promise<boolean> {
    return this.alerta.solicitarConfirmacion(
      this.translate.instant('CART.REMOVE_CONFIRM_TITLE'),
      this.translate.instant('CART.REMOVE_CONFIRM_TEXT', { name: item.name }),
      this.translate.instant('CART.REMOVE')
    );
  }

  eliminar(productId: number) {
    this.carritoService.eliminar(productId).subscribe({
      next: () => {
        this.alerta.exito(this.translate.instant('CART.REMOVE_SUCCESS'));
        this.recargar$.next();
      },
      error: error => {
        this.alerta.error(this.errores.resolver(error, this.opcionesError('CART.REMOVE_ERROR')));
        if (this.errores.tieneStatus(error, 404)) {
          this.recargar$.next();
        }
      }
    });
  }

  reintentarCarga() {
    this.recargar$.next();
  }

  seguirComprando() {
    this.router.navigate(['/productos']);
  }

  irACheckout() {
    this.router.navigate(['/checkout']);
  }

  private opcionesError(porDefecto: string): OpcionesError {
    return {
      porDefecto,
      prefijoCampos: 'CART.ERRORS.FIELD_',
      reglas: [
        ...reglasStock(),
        // "Product not found with ID: 2"
        { status: 404, contiene: 'Product not found', clave: 'CART.ERRORS.PRODUCT_NOT_FOUND' },
        // "Product with ID 2 is not in the cart"
        { status: 404, contiene: 'not in the cart', clave: 'CART.ERRORS.PRODUCT_NOT_IN_CART' },
        // "Cart not found: 42" / "No cart found for customer 42"
        { status: 404, contiene: 'Cart not found', clave: 'CART.ERRORS.CART_NOT_FOUND' },
        { status: 404, contiene: 'No cart found', clave: 'CART.ERRORS.CART_NOT_FOUND' },
      ],
    };
  }
}