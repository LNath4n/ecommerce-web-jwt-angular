import { Component, DestroyRef, effect, ElementRef, inject, signal } from '@angular/core';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { AsyncPipe } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LANGUAGE_STORAGE_KEY, type AppLanguage } from '@core/i18n/language';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { Observable } from 'rxjs';
import { map, shareReplay } from 'rxjs/operators';
import { AuthService } from '@core/services/auth/auth';
import { ClientesService } from '@core/services/cliente/ClientesService';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
} from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideLogIn } from '@lucide/angular';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { LucideStore, LucideStar, LucideX, LucideHeart } from '@lucide/angular';
import {
  LucideUser,
  LucideShoppingCart,
  LucideLogOut,
  LucideLayoutDashboard,
  LucideSettings,
  LucidePackage
} from '@lucide/angular';

@Component({
  selector: 'app-app-nav',
  templateUrl: './app-nav.component.html',
  styleUrls: ['./app-nav.component.css', '../../../../styles/bootstrap.min.css', '../../../../styles/style.css'],
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LucideLayoutDashboard, LucideSettings,
    MatToolbarModule,
    MatButtonModule, LucideUser, LucideShoppingCart, LucideLogOut, LucidePackage, LucideHeart,
    MatSidenavModule,
    MatListModule, LucideStore, LucideStar, LucideX,
    MatIconModule,
    AsyncPipe,
    TranslatePipe,
  ],
})
export class AppNavComponent {

  private readonly host = inject(ElementRef<HTMLElement>);

  readonly LucideUser = LucideUser;
  readonly LucideShoppingCart = LucideShoppingCart;
  readonly LucideLogOut = LucideLogOut;
  readonly LucideLogIn = LucideLogIn;
  settingsOpen = false;
  readonly currentYear = new Date().getFullYear();

  scrollToTop(event: Event) {
    event.preventDefault();
    this.host.nativeElement
      .querySelector('mat-sidenav-content')
      ?.scrollTo({ top: 0, behavior: 'smooth' });
  }
  private settingsPointerType: string | null = null;

  readonly translate = inject(TranslateService);
  private breakpointObserver = inject(BreakpointObserver);
  private authService = inject(AuthService);
  private clientesService = inject(ClientesService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  readonly isNavigating = signal(false);
  readonly navigationComplete = signal(false);
  readonly progressLeaving = signal(false);
  private navigationStartedAt = 0;
  private hideProgressTimeout?: ReturnType<typeof setTimeout>;
  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.hideProgressTimeout) clearTimeout(this.hideProgressTimeout);
    });
    this.router.events
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(event => {
        if (event instanceof NavigationStart) {
          if (this.hideProgressTimeout) clearTimeout(this.hideProgressTimeout);
          this.navigationStartedAt = Date.now();
          this.navigationComplete.set(false);
          this.progressLeaving.set(false);
          this.isNavigating.set(true);
        } else if (
          event instanceof NavigationEnd ||
          event instanceof NavigationCancel ||
          event instanceof NavigationError
        ) {
          this.navigationComplete.set(true);
          const visibleFor = Date.now() - this.navigationStartedAt;
          // Keep quick navigations visible long enough to notice the completed bar.
          const remaining = Math.max(350, 600 - visibleFor);
          this.hideProgressTimeout = setTimeout(() => {
            this.progressLeaving.set(true);
            this.hideProgressTimeout = setTimeout(() => {
              this.isNavigating.set(false);
              this.progressLeaving.set(false);
            }, 240);
          }, remaining);
        }
      });
  }
  isLoggedIn = this.authService.isLoggedIn;
  isAdmin = this.authService.isAdmin;

  private readonly sincronizarPerfil = effect(onCleanup => {
    if (!this.isLoggedIn()) {
      this.authService.clearClientePublico();
      return;
    }

    const subscription = this.clientesService.obtenerPerfil().subscribe({
      next: perfil => this.authService.setClientePublico(perfil),
      error: error => console.error('Could not load the authenticated customer profile.', error),
    });
    onCleanup(() => subscription.unsubscribe());
  });

  isHandset$: Observable<boolean> = this.breakpointObserver.observe(Breakpoints.Handset).pipe(
    map((result) => result.matches),
    shareReplay(),
  );

  logout() {
    this.authService.clearToken();
    this.router.navigate(['/login']);
  }

  onSettingsPointerEnter(event: PointerEvent) {
    if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
      this.settingsOpen = true;
    }
  }

  onSettingsPointerLeave(event: PointerEvent) {
    if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
      this.settingsOpen = false;
    }
  }

  rememberSettingsPointer(event: PointerEvent) {
    this.settingsPointerType = event.pointerType;
  }

  toggleSettings(event: MouseEvent) {
    const pointerType = this.settingsPointerType;
    this.settingsPointerType = null;
    if (event.detail > 0 && (pointerType === 'mouse' || pointerType === 'pen')) return;
    this.settingsOpen = !this.settingsOpen;
  }

  closeSettingsIfFocusLeaves(event: FocusEvent) {
    const nextTarget = event.relatedTarget;
    if (nextTarget instanceof HTMLElement && event.currentTarget instanceof HTMLElement
      && event.currentTarget.contains(nextTarget)) {
      return;
    }
    this.settingsOpen = false;
  }

  changeLanguage(language: AppLanguage) {
    this.translate.use(language).subscribe({
      next: () => {
        try {
          localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
        } catch (error) {
          console.error('Could not save the selected language.', error);
        }
      },
      error: (error: unknown) => console.error(`Could not load the ${language} translations.`, error)
    });
    this.settingsOpen = false;
  }
}
