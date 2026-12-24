import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '@environments/environment';
import { FavoritesStore } from '../contract/FavoritesStore';

@Injectable({ providedIn: 'root' })
export class ApiFavoritesStore implements FavoritesStore {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/favorites`;

  load() { return this.http.get<number[]>(`${this.url}/ids`); }
  add(id: number) { return this.http.put(`${this.url}/${id}`, null); }
  remove(id: number) { return this.http.delete(`${this.url}/${id}`); }
  addBatch(productIds: number[]) { return this.http.post(`${this.url}/batch`, { productIds }); }
}
