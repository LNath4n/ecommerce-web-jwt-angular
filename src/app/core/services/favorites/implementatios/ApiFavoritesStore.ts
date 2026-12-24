import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '@environments/environment';
import { PageResponse } from '@core/models/producto/productoModels';
import { FavoritesStore } from '../contract/FavoritesStore';

export interface FavoriteResponse {
  productId: number;
  slug: string;
  name: string;
  description: string | null;
  sku: string;
  platform: string | null;
  salePrice: number;
  imageUrl: string | null;
  addedAt: string;
}

@Injectable({ providedIn: 'root' })
export class ApiFavoritesStore implements FavoritesStore {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/favorites`;

  load() { return this.http.get<number[]>(`${this.url}/ids`); }
  getPage(page = 0, size = 50) {
    return this.http.get<PageResponse<FavoriteResponse>>(this.url, {
      params: { page, size },
    });
  }
  add(id: number) { return this.http.put(`${this.url}/${id}`, null); }
  remove(id: number) { return this.http.delete(`${this.url}/${id}`); }
  addBatch(productIds: number[]) { return this.http.post(`${this.url}/batch`, { productIds }); }
}
