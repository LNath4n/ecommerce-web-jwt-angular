import { CurrencyPipe } from '@angular/common';
import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { CartItemResponse, CartResponse } from '@core/models/carrito/carritoModels';
import {
  CheckoutResponse,
  CheckoutConfirmResponse,
  CheckoutService,
} from '@core/services/checkout/checkout.service';
import { CarritosService } from '@core/services/carrito/CarritosService';
import { FavoritesService } from '@core/services/favorites/implementatios/FavoritesService';
import { ErrorMensajesService, OpcionesError } from '@core/services/errores/ErrorMensajesService';
import { reglasStock } from '@core/services/errores/reglas-error';
import { PayPalButtonComponent } from '../paypal-button/paypal-button';
import {PageHero} from '../layout/page-hero/page-hero';
import { LucideInfo } from '@lucide/angular';
import { AlertaService } from '@core/services/modals/ModalsService';

@Component({
  selector: 'app-checkout',
  imports: [CurrencyPipe, RouterLink, TranslatePipe, PayPalButtonComponent, PageHero,LucideInfo],
  templateUrl: './checkout.html',
  styleUrl: './checkout.css',
})
export class Checkout implements OnInit, OnDestroy {
  private readonly carritosService = inject(CarritosService);
  private readonly favorites = inject(FavoritesService);
  private readonly checkoutService = inject(CheckoutService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);
  private readonly errores = inject(ErrorMensajesService);
  private readonly alertas = inject(AlertaService);
 private readonly lucideInfo = LucideInfo;
  readonly carrito = signal<CartResponse | null>(null);
  readonly cargando = signal(true);
  readonly errorCarga = signal<string | null>(null);
  readonly mensajePago = signal<string | null>(null);
  readonly pago = signal<CheckoutConfirmResponse | null>(null);
  private pendingOrder: CheckoutResponse | null = null;
  private expiryTimeouts: ReturnType<typeof setTimeout>[] = [];
  private countdownInterval: ReturnType<typeof setInterval> | null = null;
  private countdownAlertId: number | null = null;

  ngOnInit() {
    this.cargarCarrito();
  }

  ngOnDestroy() {
    this.limpiarAvisosExpiracion();
    if (!this.pendingOrder) return;

    const orderId = this.pendingOrder.orderId;
    this.pendingOrder = null;
    this.checkoutService.cancelarOrden(orderId).subscribe({
      error: error => console.error('No se pudo cancelar la orden al salir del checkout.'),
    });
  }

  ordenCreada(order: CheckoutResponse) {
    this.pendingOrder = order;
    this.programarAvisosExpiracion(order.expiresAt);
  }

  cargarCarrito() {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.carritosService.obtenerCarrito().subscribe({
      next: carrito => {
        this.carrito.set(carrito);
        this.cargando.set(false);
      },
      error: error => {
        this.cargando.set(false);
        // 404 = el cliente aún no tiene carrito: se trata como carrito vacío
        if (this.errores.tieneStatus(error, 404)) {
          this.carrito.set(null);
          return;
        }
        this.errorCarga.set(this.errores.resolver(error, this.opcionesError('CHECKOUT.LOAD_ERROR')));
      },
    });
  }

  pagoExitoso(response: CheckoutConfirmResponse) {
    this.limpiarAvisosExpiracion();
    this.pendingOrder = null;
    this.pago.set(response);
    this.mensajePago.set(null);
    void this.router.navigate(['/mis-compras', response.orderId]);
  }

  pagoAprobado() {
    // PayPal todavía está confirmando el pago; la reserva sigue vigente mientras tanto.
  }

  pagoCancelado() {
    this.limpiarAvisosExpiracion();
    this.pendingOrder = null;
    this.mensajePago.set(this.translate.instant('CHECKOUT.CANCELLED'));
  }

  pagoConError(error: unknown) {
    const productoAgotado = this.productoSinStock(error);
    if (productoAgotado) {
      this.mensajePago.set(null);
      void this.ofrecerGuardarFavorito(productoAgotado);
      return;
    }

    const mensaje = this.errores.resolver(error, this.opcionesError('CHECKOUT.PAYMENT_ERROR'));
    this.mensajePago.set(null);
    this.alertas.error(mensaje);
  }

  private productoSinStock(error: unknown): CartItemResponse | null {
    if (!this.errores.tieneStatus(error, 400)) return null;

    const mensaje = this.carritosService.obtenerMensajeError(error) ?? '';
    if (!/(?:only\s+0\b.*(?:in stock|available)|stock\D*0(?:\D|$))/i.test(mensaje)) return null;

    const nombreBackend = mensaje.match(/Cannot (?:add|have) \d+ units? of (.+?);\s*only 0 (?:are|is) in stock/i)?.[1]
      .trim()
      .replace(/^["'“”]+|["'“”]+$/g, '');
    const items = this.carrito()?.items ?? [];
    if (nombreBackend) {
      const nombreNormalizado = nombreBackend.toLocaleLowerCase();
      const coincidencia = items.find(item => item.name.trim().toLocaleLowerCase() === nombreNormalizado);
      if (coincidencia) return coincidencia;
    }

    return items.length === 1 ? items[0] : null;
  }

  private async ofrecerGuardarFavorito(item: CartItemResponse) {
    const confirmada = await this.alertas.solicitarConfirmacion(
      this.translate.instant('CHECKOUT.OUT_OF_STOCK_TITLE'),
      this.translate.instant('CHECKOUT.OUT_OF_STOCK_FAVORITE_MESSAGE', { product: item.name }),
      this.translate.instant('CHECKOUT.OUT_OF_STOCK_FAVORITE_ACTION'),
    );
    if (!confirmada) return;

    if (this.favorites.ids().has(item.productId)) {
      this.alertas.exito(this.translate.instant('FAVORITES.ALREADY'));
      return;
    }

    this.favorites.add(item.productId).subscribe({
      next: () => this.alertas.exito(this.translate.instant('FAVORITES.ADDED')),
      error: () => this.alertas.error(this.translate.instant('FAVORITES.ADD_ERROR')),
    });
  }

  private programarAvisosExpiracion(expiresAt: string) {
    this.limpiarAvisosExpiracion();
    const expiry = new Date(expiresAt).getTime();
    if (!Number.isFinite(expiry)) return;
    const segundosRestantes = Math.ceil((expiry - Date.now()) / 1000);
    if (segundosRestantes > 60) {
      const minutosRestantes = Math.ceil(segundosRestantes / 60);
      this.alertas.advertencia(
        this.translate.instant('CHECKOUT.EXPIRY_WARNING', { minutes: minutosRestantes }),
        undefined,
        10_000,
      );
    }

    for (const minutos of [10, 5, 3]) {
      const delay = expiry - minutos * 60_000 - Date.now();
      if (delay <= 0) continue;
      this.expiryTimeouts.push(setTimeout(() => {
        if (!this.pendingOrder) return;
        this.alertas.advertencia(this.translate.instant('CHECKOUT.EXPIRY_WARNING', { minutes: minutos }), undefined, 10_000);
      }, delay));
    }

    const countdownDelay = expiry - 60_000 - Date.now();
    if (countdownDelay <= 0) {
      this.iniciarCuentaRegresiva(expiry);
    } else {
      this.expiryTimeouts.push(setTimeout(() => this.iniciarCuentaRegresiva(expiry), countdownDelay));
    }
  }

  private iniciarCuentaRegresiva(expiry: number) {
    if (!this.pendingOrder) return;
    const actualizar = () => {
      const segundos = Math.max(0, Math.ceil((expiry - Date.now()) / 1000));
      const minutos = Math.floor(segundos / 60);
      const restante = `${minutos}:${String(segundos % 60).padStart(2, '0')}`;
      const texto = this.translate.instant('CHECKOUT.EXPIRY_COUNTDOWN', { time: restante });
      if (this.countdownAlertId === null) {
        this.countdownAlertId = this.alertas.advertenciaPersistente(texto);
      } else {
        this.alertas.actualizar(this.countdownAlertId, texto);
      }
      if (segundos === 0) {
        this.limpiarAvisosExpiracion();
        this.pendingOrder = null;
        void this.router.navigate(['/carrito']);
      }
    };
    actualizar();
    this.countdownInterval = setInterval(actualizar, 1000);
  }

  private limpiarAvisosExpiracion() {
    this.expiryTimeouts.forEach(timeout => clearTimeout(timeout));
    this.expiryTimeouts = [];
    if (this.countdownInterval !== null) clearInterval(this.countdownInterval);
    this.countdownInterval = null;
    if (this.countdownAlertId !== null) this.alertas.cerrar(this.countdownAlertId);
    this.countdownAlertId = null;
  }

  private opcionesError(porDefecto: string): OpcionesError {
    return {
      porDefecto,
      prefijoCampos: 'CHECKOUT.ERRORS.FIELD_',
      reglas: [
        // 400: "The cart is empty"
        { status: 400, contiene: 'cart is empty', clave: 'CHECKOUT.ERRORS.EMPTY_CART' },
        // 400: "Cannot have 3 units of X; only 2 are in stock"
        ...reglasStock('CHECKOUT.ERRORS.STOCK_EXCEEDED'),

        // 404: carrito, producto u orden
        { status: 404, contiene: 'No cart found', clave: 'CHECKOUT.ERRORS.CART_NOT_FOUND' },
        { status: 404, contiene: 'Cart not found', clave: 'CHECKOUT.ERRORS.CART_NOT_FOUND' },
        { status: 404, contiene: 'Product not found', clave: 'CHECKOUT.ERRORS.PRODUCT_UNAVAILABLE' },
        { status: 404, contiene: 'Order not found', clave: 'CHECKOUT.ERRORS.ORDER_NOT_FOUND' },

        // 409: estados del pago
        // "Order 42 cannot be paid because its status is CANCELLED"
        { status: 409, contiene: 'cannot be paid', clave: 'CHECKOUT.ERRORS.ORDER_NOT_PAYABLE' },
        // "The reservation for order 42 has expired"
        { status: 409, patron: /reservation.*expired/, clave: 'CHECKOUT.ERRORS.RESERVATION_EXPIRED' },
        // "The payment was not completed"
        { status: 409, contiene: 'not completed', clave: 'CHECKOUT.ERRORS.PAYMENT_NOT_COMPLETED' },
        // "Payment for order 42 is still being processed"
        { status: 409, contiene: 'still being processed', clave: 'CHECKOUT.ERRORS.PAYMENT_PROCESSING' },

        // 5xx: pide revisar "Mis compras" antes de reintentar (evita dobles cobros)
        { status: [500, 502, 503, 504], clave: 'CHECKOUT.ERRORS.SERVER_PAYMENT' },
      ],
    };
  }
}
