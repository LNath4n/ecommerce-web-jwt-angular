import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, catchError, of, switchMap, tap, throwError } from 'rxjs';
import { AuthService } from '@core/services/auth/auth';
import { FavoritesStore } from '../contract/FavoritesStore';
import { ApiFavoritesStore } from './ApiFavoritesStore';
import { LocalFavoritesStore } from './LocalFavoritesStore';

@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private auth = inject(AuthService);
  private local = inject(LocalFavoritesStore);
  private api = inject(ApiFavoritesStore);

  private readonly _ids = signal(new Set<number>());
  readonly ids = this._ids.asReadonly();
  readonly ready = signal(false);

  private get store(): FavoritesStore {
    return this.auth.isLoggedIn() ? this.api : this.local;
  }

  constructor() {
    toObservable(this.auth.isLoggedIn).pipe(
      switchMap(logged => logged ? this.mergeAndLoad() : this.local.load()),
      takeUntilDestroyed(),
    ).subscribe(ids => {
      this._ids.set(new Set(ids));
      this.ready.set(true);
    });
  }

  toggle(id: number) {
    const wasFavorite = this._ids().has(id);
    if (!wasFavorite) {
      this.add(id).subscribe({ error: () => undefined });
      return;
    }

    this.set(id, !wasFavorite);                       // pinta el corazón de inmediato
    this.store.remove(id).subscribe({ error: () => this.set(id, true) });
  }

  add(id: number): Observable<unknown> {
    if (this._ids().has(id)) return of(null);

    this.set(id, true);
    return this.store.add(id).pipe(
      catchError(error => {
        this.set(id, false);
        return throwError(() => error);
      }),
    );
  }

  private mergeAndLoad() {
    return this.local.load().pipe(
      switchMap(ids => ids.length
        ? this.api.addBatch(ids.slice(-100)).pipe(tap(() => this.local.clear()))
        : of(null)),
      catchError(() => of(null)),                     // si falla, los locales se quedan
      switchMap(() => this.api.load()),
      catchError(() => of([] as number[])),
    );
  }

  private set(id: number, favorite: boolean) {
    this._ids.update(current => {
      const next = new Set(current);
      favorite ? next.add(id) : next.delete(id);
      return next;
    });
  }
}
