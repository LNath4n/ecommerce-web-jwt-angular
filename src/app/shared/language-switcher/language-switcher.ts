import { Component, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LANGUAGE_STORAGE_KEY, type AppLanguage } from '@core/i18n/language';

@Component({
  selector: 'app-language-switcher',
  templateUrl: './language-switcher.html',
  styleUrl: './language-switcher.css',
})
export class LanguageSwitcher {
  readonly translate = inject(TranslateService);

  changeLanguage(language: AppLanguage) {
    this.translate.use(language).subscribe({
      next: () => {
        try {
          localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
        } catch (error) {
          console.error('Could not save the selected language.', error);
        }
      },
      error: (error: unknown) => console.error(`Could not load the ${language} translations.`, error),
    });
  }
}
