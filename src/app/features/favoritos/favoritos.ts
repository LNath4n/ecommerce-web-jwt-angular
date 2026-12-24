import { CurrencyPipe, DecimalPipe, SlicePipe } from '@angular/common';
import { Component, effect, inject, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LucideHeart, LucidePackage } from '@lucide/angular';
import { EMPTY, catchError, expand, forkJoin, map, of, reduce } from 'rxjs';
import { PublicProductResponse } from '@core/models/producto/productoModels';
import { FavoritesService } from '@core/services/favorites/implementatios/FavoritesService';
import { ApiFavoritesStore, FavoriteResponse } from '@core/services/favorites/implementatios/ApiFavoritesStore';
import { ProductosService } from '@core/services/producto/ProductosService';
import { AuthService } from '@core/services/auth/auth';
import { PageHero } from '../layout/page-hero/page-hero';

type FavoriteProductCard = Pick<PublicProductResponse,
  'id' | 'slug' | 'sku' | 'name' | 'description' | 'platform' | 'salePrice' | 'imageUrl'>;

@Component({
  selector: 'app-favoritos',
  imports: [PageHero, TranslatePipe, CurrencyPipe, DecimalPipe, SlicePipe, RouterLink, LucideHeart, LucidePackage],
  templateUrl: './favoritos.html',
  styleUrl: './favoritos.css',
})
export class Favoritos {
  private readonly favorites = inject(FavoritesService);
  private readonly favoritesApi = inject(ApiFavoritesStore);
  private readonly productsService = inject(ProductosService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  readonly sesionActiva = this.authService.isLoggedIn;

  readonly productos = signal<FavoriteProductCard[]>([]);
  readonly cargando = signal(true);
  readonly imagenesFallidas = signal(new Set<number>());
  readonly productosSaliendo = signal(new Set<number>());
  private omitirSiguienteRecarga = false;

  private readonly sincronizarFavoritos = effect(onCleanup => {
    if (!this.favorites.ready()) {
      this.cargando.set(true);
      return;
    }

    const ids = [...this.favorites.ids()];
    if (this.omitirSiguienteRecarga) {
      this.omitirSiguienteRecarga = false;
      return;
    }
    const loggedIn = this.authService.isLoggedIn();
    if (!loggedIn && ids.length === 0) {
      this.productos.set([]);
      this.cargando.set(false);
      return;
    }

    if (untracked(() => this.productos().length) === 0) this.cargando.set(true);
    const productos$ = loggedIn
      ? this.cargarPaginaFavoritos()
      : forkJoin(ids.map(id => this.productsService.getById(id).pipe(
          catchError(() => of(null)),
        ))).pipe(map(productos => productos.filter(
          (producto): producto is PublicProductResponse => producto !== null,
        )));

    const subscription = productos$.subscribe({
      next: productos => {
        this.productos.set(productos);
        this.cargando.set(false);
      },
      error: () => {
        this.productos.set([]);
        this.cargando.set(false);
      },
    });

    onCleanup(() => subscription.unsubscribe());
  });

  private cargarPaginaFavoritos() {
    const pageSize = 50;
    return this.favoritesApi.getPage(0, pageSize).pipe(
      expand(pagina => pagina.number + 1 < pagina.totalPages
        ? this.favoritesApi.getPage(pagina.number + 1, pageSize)
        : EMPTY),
      reduce((favoritos, pagina) => favoritos.concat(pagina.content), [] as FavoriteResponse[]),
      map(favoritos => favoritos.map(favorito => ({
        id: favorito.productId,
        slug: favorito.slug,
        sku: favorito.sku,
        name: favorito.name,
        description: favorito.description,
        platform: favorito.platform,
        salePrice: favorito.salePrice,
        imageUrl: favorito.imageUrl,
      }))),
    );
  }

  quitarFavorito(productId: number) {
    if (this.productosSaliendo().has(productId)) return;

    this.productosSaliendo.update(ids => new Set(ids).add(productId));
    setTimeout(() => {
      this.omitirSiguienteRecarga = true;
      this.favorites.toggle(productId);
      this.productos.update(productos => productos.filter(producto => producto.id !== productId));
      this.productosSaliendo.update(ids => {
        const next = new Set(ids);
        next.delete(productId);
        return next;
      });
    }, 240);
  }

  verDetalle(slug: string) {
    void this.router.navigate(['/products', slug]);
  }

  imagenFallida(productId: number) {
    return this.imagenesFallidas().has(productId);
  }

  marcarImagenFallida(productId: number) {
    this.imagenesFallidas.update(ids => new Set(ids).add(productId));
  }
}
