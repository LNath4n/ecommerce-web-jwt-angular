import { Injectable } from '@angular/core';
import { defer, of } from 'rxjs';
import { FavoritesStore } from '../contract/FavoritesStore';

@Injectable({ providedIn: 'root' })
export class LocalFavoritesStore implements FavoritesStore {
  private readonly key = 'favorites';

  load() { return defer(() => of(this.read())); }
  add(id: number) { return defer(() => of(this.save([...this.read().filter(x => x !== id), id]))); }
  remove(id: number) { return defer(() => of(this.save(this.read().filter(x => x !== id)))); }
  clear() { localStorage.removeItem(this.key); }

  private read(): number[] {
    try {
      const ids = JSON.parse(localStorage.getItem(this.key) ?? '[]');
      return Array.isArray(ids) ? ids.filter(Number.isInteger) : [];
    } catch {
      return [];
    }
  }

  private save(ids: number[]) {
    localStorage.setItem(this.key, JSON.stringify(ids));
  }
}
