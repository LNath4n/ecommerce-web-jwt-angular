import { Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PageHero } from '../layout/page-hero/page-hero';

@Component({
  selector: 'app-about',
  imports: [PageHero, TranslatePipe],
  templateUrl: './about.html',
  styleUrl: './about.css',
})
export class About {}
