import { Component, inject, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { BehaviorSubject, catchError, map, of, switchMap } from 'rxjs';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LucideTrash2, LucidePackage, LucideHeart } from '@lucide/angular';
import { CarritosService } from '@core/services/carrito/CarritosService';
import { FavoritesService } from '@core/services/favorites/implementatios/FavoritesService';
import { EMPTY, Subject, Subscription, concatMap, debounceTime } from 'rxjs';
import { tap } from 'rxjs';
import { AlertaService } from '@core/services/modals/ModalsService';
import { ErrorMensajesService, OpcionesError } from '@core/services/errores/ErrorMensajesService';
import { reglasStock } from '@core/services/errores/reglas-error';
import { CartResponse } from '@core/models/carrito/carritoModels';
import { PageHero } from '../../layout/page-hero/page-hero';
type ItemCarrito = CartResponse['items'][number];

@Component({
  selector: 'app-ver-carrito',
  imports: [CommonModule, LucideTrash2, LucidePackage, LucideHeart, TranslatePipe, PageHero],
  templateUrl: './ver-carrito.html',
  styleUrl: './ver-carrito.css',
})
export class VerCarrito implements OnDestroy {
  private carritoService = inject(CarritosService);
  private favorites = inject(FavoritesService);
  private alerta = inject(AlertaService);
  private router = inject(Router);
  private translate = inject(TranslateService);
  private errores = inject(ErrorMensajesService);

  // IDs de productos cuya imagen no cargó (se muestra el ícono de paquete)
  private imagenesFallidas = signal<Set<number>>(new Set());

  // Un temporizador por producto para el debounce de la cantidad
  private temporizadores = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly debounceMs = 400;
  private readonly debounceBotonesMs = 300;
  private readonly cambiosCantidad$ = new Map<number, Subject<{ item: ItemCarrito; cantidad: number; input?: HTMLInputElement }>>();
  private readonly suscripcionesCantidad = new Map<number, Subscription>();
  private readonly cantidadesObjetivo = new Map<number, number>();
  private readonly cantidadesConfirmadas = new Map<number, number>();
  readonly totalesAnimando = signal<Set<number>>(new Set());
  readonly subtotalAnimando = signal(false);
  private totalesAnteriores = new Map<number, number>();
  private subtotalAnterior: number | null = null;
  private temporizadorAnimacion?: ReturnType<typeof setTimeout>;

  // Cada .next() vuelve a pedir el carrito sin vaciar la pantalla mientras llega
  private recargar$ = new BehaviorSubject<void>(undefined);
  private ordenProductos: number[] = [];
  errorCarga = signal<string | null>(null);
  carrito$ = this.recargar$.pipe(
    switchMap(() => {
      this.errorCarga.set(null);
      return this.carritoService.obtenerCarrito().pipe(
        map(carrito => this.conservarOrden(carrito)),
        tap(carrito => this.registrarCambioDeTotales(carrito)),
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
    if (this.temporizadorAnimacion) clearTimeout(this.temporizadorAnimacion);
    this.suscripcionesCantidad.forEach(suscripcion => suscripcion.unsubscribe());
    this.suscripcionesCantidad.clear();
    this.cambiosCantidad$.forEach(cambios => cambios.complete());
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

  private registrarCambioDeTotales(carrito: CartResponse) {
    const siguientesTotales = new Map<number, number>(
      carrito.items.map(item => [item.productId, item.quantity * item.salePrice] as const),
    );
    const productosCambiados = new Set<number>();

    siguientesTotales.forEach((total, productId) => {
      const anterior = this.totalesAnteriores.get(productId);
      if (anterior !== undefined && anterior !== total) productosCambiados.add(productId);
    });

    const subtotalCambio = this.subtotalAnterior !== null && this.subtotalAnterior !== carrito.subtotal;
    this.totalesAnteriores = siguientesTotales;
    this.subtotalAnterior = carrito.subtotal;

    if (productosCambiados.size === 0 && !subtotalCambio) return;

    this.totalesAnimando.set(productosCambiados);
    this.subtotalAnimando.set(subtotalCambio);
    if (this.temporizadorAnimacion) clearTimeout(this.temporizadorAnimacion);
    this.temporizadorAnimacion = setTimeout(() => {
      this.totalesAnimando.set(new Set());
      this.subtotalAnimando.set(false);
    }, 500);
  }

  imagenFallida(productoId: number): boolean {
    return this.imagenesFallidas().has(productoId);
  }

  marcarImagenFallida(productoId: number) {
    this.imagenesFallidas.update(s => new Set(s).add(productoId));
  }

  cambiarCantidad(item: ItemCarrito, delta: number) {
    const objetivo = this.cantidadesObjetivo.get(item.productId) ?? item.quantity;
    const nueva = Math.max(1, objetivo + delta);
    if (nueva === objetivo) return;

    this.cantidadesObjetivo.set(item.productId, nueva);
    this.encolarCantidad(item, nueva);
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

    const cantidadActual = this.cantidadesObjetivo.get(item.productId) ?? item.quantity;
    if (nueva === cantidadActual) {
      input.value = String(cantidadActual); // normaliza "007" -> "7"
      return;
    }

    this.actualizarCantidad(item, nueva, input);
  }

  private actualizarCantidad(item: ItemCarrito, cantidad: number, input?: HTMLInputElement) {
    this.cantidadesObjetivo.set(item.productId, cantidad);
    this.encolarCantidad(item, cantidad, input);
  }

  private encolarCantidad(item: ItemCarrito, cantidad: number, input?: HTMLInputElement) {
    const productId = item.productId;
    this.cantidadesConfirmadas.set(
      productId,
      this.cantidadesConfirmadas.get(productId) ?? item.quantity,
    );
    let cambios = this.cambiosCantidad$.get(productId);

    if (!cambios) {
      cambios = new Subject<{ item: ItemCarrito; cantidad: number; input?: HTMLInputElement }>();
      this.cambiosCantidad$.set(productId, cambios);

      const suscripcion = cambios.pipe(
        debounceTime(this.debounceBotonesMs),
        concatMap(cambio => this.carritoService.actualizar({
          productId: cambio.item.productId,
          quantity: cambio.cantidad,
        }).pipe(
          map(() => cambio),
          catchError(error => {
            if (this.cantidadesObjetivo.get(productId) === cambio.cantidad) {
              const confirmada = this.cantidadesConfirmadas.get(productId) ?? cambio.item.quantity;
              this.cantidadesObjetivo.set(productId, confirmada);
              if (cambio.input) cambio.input.value = String(confirmada);
            }

            if (this.esErrorSinStock(error)) {
              void this.confirmarMoverAFavoritos(cambio.item);
              return EMPTY;
            }

            this.alerta.error(this.errores.resolver(error, this.opcionesError('CART.UPDATE_QUANTITY_ERROR')));
            if (this.errores.tieneStatus(error, 404)) this.recargar$.next();
            return EMPTY;
          }),
        ))
      ).subscribe(cambio => {
        this.cantidadesConfirmadas.set(productId, cambio.cantidad);
        this.recargar$.next();
      });
      this.suscripcionesCantidad.set(productId, suscripcion);
    }

    cambios.next({ item, cantidad, input });
  }

  private esErrorSinStock(error: unknown): boolean {
    if (!this.errores.tieneStatus(error, 400)) return false;
    const mensaje = this.carritoService.obtenerMensajeError(error) ?? '';
    return /(?:only\s+0\b.*(?:in stock|available)|stock\D*0(?:\D|$))/i.test(mensaje);
  }

  async confirmarMoverAFavoritos(item: ItemCarrito) {
    const confirmada = await this.alerta.solicitarConfirmacion(
      this.translate.instant('CART.STOCK_ZERO_TITLE'),
      this.translate.instant('CART.STOCK_ZERO_FAVORITE_MESSAGE', { name: item.name }),
      this.translate.instant('CART.STOCK_ZERO_FAVORITE_ACTION'),
    );
    if (!confirmada) return;

    this.favorites.add(item.productId).subscribe({
      next: () => this.carritoService.eliminar(item.productId).subscribe({
        next: () => {
          this.alerta.exito(this.translate.instant('CART.MOVED_TO_FAVORITES'));
          this.recargar$.next();
        },
        error: error => {
          this.alerta.error(this.errores.resolver(error, this.opcionesError('CART.REMOVE_ERROR')));
          if (this.errores.tieneStatus(error, 404)) this.recargar$.next();
        },
      }),
      error: () => this.alerta.error(this.translate.instant('FAVORITES.ADD_ERROR')),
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
