import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '@core/services/auth/auth';
import { ClientesService } from '@core/services/cliente/ClientesService';
import { AppNavComponent } from './app-nav.component';

describe('AppNavComponent', () => {
  let fixture: ComponentFixture<AppNavComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppNavComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: BreakpointObserver, useValue: { observe: () => of({ matches: false }) } },
        { provide: AuthService, useValue: {
          isLoggedIn: () => false,
          isAdmin: () => false,
          clearClientePublico: vi.fn(),
        } },
        { provide: ClientesService, useValue: { obtenerPerfil: vi.fn() } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AppNavComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('creates the standalone navigation component', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });
});
