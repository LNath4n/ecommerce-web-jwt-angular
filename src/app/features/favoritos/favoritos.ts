import { CurrencyPipe, DecimalPipe, SlicePipe } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LucideHeart, LucidePackage } from '@lucide/angular';
import { catchError, forkJoin, of } from 'rxjs';
import { PublicProductResponse } from '@core/models/producto/productoModels';
import { FavoritesService } from '@core/services/favorites/implementatios/FavoritesService';
import { ProductosService } from '@core/services/producto/ProductosService';
import { PageHero } from '../layout/page-hero/page-hero';

@Component({
  selector: 'app-favoritos',
  imports: [PageHero, TranslatePipe, CurrencyPipe, DecimalPipe, SlicePipe, RouterLink, LucideHeart, LucidePackage],
  templateUrl: './favoritos.html',
  styleUrl: './favoritos.css',
})
export class Favoritos {
  private readonly favorites = inject(FavoritesService);
  private readonly productsService = inject(ProductosService);
  private readonly router = inject(Router);

  readonly productos = signal<PublicProductResponse[]>([]);
  readonly cargando = signal(true);
  readonly imagenesFallidas = signal(new Set<number>());

  private readonly sincronizarFavoritos = effect(onCleanup => {
    if (!this.favorites.ready()) {
      this.cargando.set(true);
      return;
    }

    const ids = [...this.favorites.ids()];
    if (ids.length === 0) {
      this.productos.set([]);
      this.cargando.set(false);
      return;
    }

    this.cargando.set(true);
    const subscription = forkJoin(ids.map(id =>
      this.productsService.getById(id).pipe(catchError(() => of(null)))
    )).subscribe(resultados => {
      this.productos.set(resultados.filter(
        (producto): producto is PublicProductResponse => producto !== null,
      ));
      this.cargando.set(false);
    });

    onCleanup(() => subscription.unsubscribe());
  });

  quitarFavorito(productId: number) {
    this.favorites.toggle(productId);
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
