import { Component, ElementRef, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LucideArrowUp } from '@lucide/angular';

@Component({
  selector: 'app-back-to-top',
  imports: [LucideArrowUp, TranslatePipe],
  templateUrl: './back-to-top.html',
  styleUrl: './back-to-top.css',
})
export class BackToTop {
  
}
