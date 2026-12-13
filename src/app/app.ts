import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { RouterLink } from '@angular/router';
import { AppNavComponent } from './features/layout/app-nav/app-nav.component';
import { AlertaModal } from './features/layout/Modal/alerta-modal';
import { PageTitleService } from './core/services/page-title/page-title.service';
@Component({
  selector: 'app-root',
  imports: [RouterOutlet,RouterLink,AppNavComponent,AlertaModal],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  constructor() {
    inject(PageTitleService);
  }
}
