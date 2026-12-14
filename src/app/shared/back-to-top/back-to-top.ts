import { AfterViewInit, Component, ElementRef, inject, OnDestroy, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LucideArrowUp } from '@lucide/angular';

@Component({
  selector: 'app-back-to-top',
  imports: [LucideArrowUp, TranslatePipe],
  templateUrl: './back-to-top.html',
  styleUrl: './back-to-top.css',
})
export class BackToTop implements AfterViewInit, OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>);
  private scrollContainer: HTMLElement | null = null;
  private scrollWindow: Window | null = null;
  readonly visible = signal(false);

  private readonly updateVisibility = (): void => {
    const scrollTop = this.scrollContainer?.scrollTop ?? this.scrollWindow?.scrollY ?? 0;
    this.visible.set(scrollTop > 600);
  };

  ngAfterViewInit(): void {
    this.scrollContainer = this.host.nativeElement.closest('mat-sidenav-content') as HTMLElement | null;
    if (this.scrollContainer) {
      this.scrollContainer.addEventListener('scroll', this.updateVisibility, { passive: true });
    } else {
      this.scrollWindow = this.host.nativeElement.ownerDocument.defaultView;
      this.scrollWindow?.addEventListener('scroll', this.updateVisibility, { passive: true });
    }
    this.updateVisibility();
  }

  ngOnDestroy(): void {
    this.scrollContainer?.removeEventListener('scroll', this.updateVisibility);
    this.scrollWindow?.removeEventListener('scroll', this.updateVisibility);
  }

  scrollToTop(): void {
    const reducedMotion = this.host.nativeElement.ownerDocument.defaultView
      ?.matchMedia('(prefers-reduced-motion: reduce)').matches ?? false;
    const behavior: ScrollBehavior = reducedMotion ? 'auto' : 'smooth';

    if (this.scrollContainer) {
      this.scrollContainer.scrollTo({ top: 0, behavior });
      return;
    }

    this.scrollWindow?.scrollTo({ top: 0, behavior });
  }
}