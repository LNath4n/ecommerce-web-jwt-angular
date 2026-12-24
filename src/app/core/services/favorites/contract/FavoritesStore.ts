
import { Observable } from 'rxjs';

export interface FavoritesStore {
  load(): Observable<number[]>;
  add(id: number): Observable<unknown>;
  remove(id: number): Observable<unknown>;
}
