import { AfterViewInit, Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { debounceTime, distinctUntilChanged, Subject, Subscription } from 'rxjs';
import { LucideHeart, LucidePackage, LucideSearch,LucideCheck } from '@lucide/angular';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ProductosService } from '@core/services/producto/ProductosService';
import { FavoritesService } from '@core/services/favorites/implementatios/FavoritesService';
import { CarritosService } from '@core/services/carrito/CarritosService';
import { AuthService } from '@core/services/auth/auth';
import { ProductOrder, PublicProductResponse } from '@core/models/producto/productoModels';
import { AlertaService } from '@core/services/modals/ModalsService';
import {PageHero} from '../../layout/page-hero/page-hero';
import{SlicePipe, DecimalPipe} from '@angular/common';
import { BackToTop } from '@shared/back-to-top/back-to-top';
@Component({
  selector: 'app-todos-los-productos',
  imports: [CommonModule, FormsModule, LucideSearch, LucidePackage, LucideHeart, TranslatePipe,LucideCheck, PageHero, SlicePipe, DecimalPipe, BackToTop],
  templateUrl: './todos-los-productos.html',
  styleUrl: './todos-los-productos.css',
})
export class TodosLosProductos implements OnInit, AfterViewInit, OnDestroy {

  private productosService = inject(ProductosService);
  readonly favorites = inject(FavoritesService);
  private router = inject(Router);
  private authService = inject(AuthService);
  private carritosService = inject(CarritosService);
  private alerta = inject(AlertaService);
  private translate = inject(TranslateService);

  isLoggedIn = this.authService.isLoggedIn;
  nombreUsuario = this.authService.nombre;

  private readonly tamanoPagina = 24;   // múltiplo de 2, 3 y 4: filas completas en cualquier ancho
  productos = signal<PublicProductResponse[]>([]);
  animarEntrada = signal(true);
  CarritoIdSuccess = signal<number | null>(null);
  reemplazandoResultados = signal(false);
  cargando = signal(false);
  errorCarga = signal<string | null>(null);
  paginaActual = 0;
  hayMasPaginas = true;

  textoBusqueda = '';              // lo que el usuario está escribiendo
  ordenSeleccionado: ProductOrder = '';
  private busquedaActiva = '';     // lo que realmente se buscó (para las páginas siguientes)
  private peticion?: Subscription;
  private readonly cambiosBusqueda = new Subject<string>();
  private readonly lucideCheck = LucideCheck;
  private suscripcionBusqueda?: Subscription;
  private animacionInicialTimer?: ReturnType<typeof setTimeout>;
  private reemplazarProductosAlCargar = false;

  // IDs de productos cuya imagen no existe (se muestra el ícono de paquete)
  private imagenesFallidas = signal<Set<number>>(new Set());

  private scrollListener!: () => void;
  private sidenavContent!: Element;

  ngOnInit() {
    this.suscripcionBusqueda = this.cambiosBusqueda.pipe(
      debounceTime(350),
      distinctUntilChanged()
    ).subscribe(termino => {
      if (termino !== this.busquedaActiva) {
        this.ejecutarBusqueda(termino);
      }
    });
  }

  ngAfterViewInit() {
    this.cargarMas(); // Carga inicial

    const el = document.querySelector('mat-sidenav-content');
    if (!el) return;

    this.sidenavContent = el;
    this.scrollListener = () => this.checkScroll();
    this.sidenavContent.addEventListener('scroll', this.scrollListener);
  }

  ngOnDestroy() {
    this.peticion?.unsubscribe();
    this.suscripcionBusqueda?.unsubscribe();
    this.detenerAnimacionEntrada();
    this.sidenavContent?.removeEventListener('scroll', this.scrollListener);
  }

  private checkScroll() {
    const el = this.sidenavContent;
    const distanciaAlFondo = el.scrollHeight - el.scrollTop - el.clientHeight;

    // Cuando estemos a menos de 300px del fondo, cargamos
    if (distanciaAlFondo < 300) {
      this.cargarMas();
    }
  }

  cargarMas() {
    if (this.cargando() || !this.hayMasPaginas) return;

    this.cargando.set(true);
    this.peticion = this.productosService
      .buscar({ q: this.busquedaActiva, orden: this.ordenSeleccionado }, this.paginaActual, this.tamanoPagina)
      .subscribe({
        next: (page) => {
          if (this.reemplazarProductosAlCargar) {
            this.productos.set(page.content);
            this.reemplazarProductosAlCargar = false;
          } else {
            this.productos.update(actual => [...actual, ...page.content]);
          }
          this.reemplazandoResultados.set(false);
          this.programarFinAnimacionInicial();
          this.hayMasPaginas = this.paginaActual < page.totalPages - 1;
          this.paginaActual++;
          this.cargando.set(false);
          this.errorCarga.set(null);
        },
        error: () => {
          this.cargando.set(false);
          this.reemplazandoResultados.set(false);
          this.errorCarga.set(this.translate.instant('PRODUCTS_PAGE.LOAD_ERROR'));
        }
      });
  }

  buscar() {
    this.detenerAnimacionEntrada();
    this.cambiosBusqueda.next(this.textoBusqueda);
    this.ejecutarBusqueda(this.textoBusqueda);
  }

  cambiarOrden(orden: ProductOrder) {
    this.detenerAnimacionEntrada();
    this.ordenSeleccionado = orden;
    this.ejecutarBusqueda(this.textoBusqueda);
  }

  programarBusqueda(termino: string) {
    this.detenerAnimacionEntrada();
    this.cambiosBusqueda.next(termino);
  }

  private ejecutarBusqueda(termino: string) {
    this.detenerAnimacionEntrada();
    this.peticion?.unsubscribe();           // descarta una respuesta vieja que siga en camino
    this.busquedaActiva = termino;
    this.reemplazarProductosAlCargar = true;
    this.reemplazandoResultados.set(true);
    this.paginaActual = 0;
    this.hayMasPaginas = true;
    this.errorCarga.set(null);
    this.cargando.set(false);
    this.cargarMas();
  }

  private programarFinAnimacionInicial() {
    if (!this.animarEntrada() || this.animacionInicialTimer) return;
    this.animacionInicialTimer = setTimeout(() => this.detenerAnimacionEntrada(), 1400);
  }

  private detenerAnimacionEntrada() {
    if (this.animacionInicialTimer) {
      clearTimeout(this.animacionInicialTimer);
      this.animacionInicialTimer = undefined;
    }
    this.animarEntrada.set(false);
  }

  limpiarBusqueda() {
    this.textoBusqueda = '';
    this.buscar();
  }

  reintentarCarga() {
    this.errorCarga.set(null);
    this.cargarMas();
  }


  imagenFallida(id: number): boolean {
    return this.imagenesFallidas().has(id);
  }

  marcarImagenFallida(id: number) {
    this.imagenesFallidas.update(s => new Set(s).add(id));
  }

  verDetalle(slug: string) {
    this.router.navigate(['/productos', slug]);
  }

  agregarAlCarrito(idProducto: number) {
    if (!this.authService.getToken()) {
      this.alerta.advertencia(this.translate.instant('PRODUCT_DETAIL.LOGIN_REQUIRED'));
      return;
    }

    this.carritosService.agregar({ productId: idProducto, quantity: 1 })
      .subscribe({
        next: () => {
          this.alerta.exito(this.translate.instant('PRODUCT_DETAIL.ADDED_TO_CART'));
          this.marcarExitoCarrito(idProducto);
        },
        error: error => this.alerta.error(
          this.carritosService.obtenerMensajeError(error)
            ?? this.translate.instant('PRODUCT_DETAIL.ADD_TO_CART_ERROR')
        )
      });
  }

  private marcarExitoCarrito(id: number) {
  this.CarritoIdSuccess.set(id);
  setTimeout(() => this.CarritoIdSuccess.set(null), 1800);
}
}
