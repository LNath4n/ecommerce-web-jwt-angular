import { inject, Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { filter } from 'rxjs';

type PageTitle = { type: 'translation'; value: string } | { type: 'text'; value: string };

@Injectable({ providedIn: 'root' })
export class PageTitleService {
  private readonly title = inject(Title);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private currentTitle: PageTitle = { type: 'translation', value: 'PAGE_TITLES.PRODUCTS' };

  constructor() {
    this.router.events.pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => this.updateFromRoute());
    this.translate.onLangChange.subscribe(() => this.refreshTitle());
  }

  setTranslationKey(key: string) {
    this.currentTitle = { type: 'translation', value: key };
    this.refreshTitle();
  }

  setText(value: string) {
    this.currentTitle = { type: 'text', value };
    this.refreshTitle();
  }

  private updateFromRoute() {
    let route: ActivatedRouteSnapshot = this.router.routerState.snapshot.root;
    while (route.firstChild) {
      route = route.firstChild;
    }

    this.setTranslationKey(route.data['title'] ?? 'PAGE_TITLES.PRODUCTS');
  }

  private refreshTitle() {
    this.title.setTitle(
      this.currentTitle.type === 'translation'
        ? this.translate.instant(this.currentTitle.value)
        : this.currentTitle.value
    );
  }
}
