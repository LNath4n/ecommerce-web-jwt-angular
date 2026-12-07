import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { throwError } from 'rxjs';
import { vi } from 'vitest';

import { Login } from './login';
import { ClientesService } from '@core/services/cliente/ClientesService';
import { AuthService } from '@core/services/auth/auth';
import { AlertaService } from '@core/services/modals/ModalsService';
import { ErrorMensajesService } from '@core/services/errores/ErrorMensajesService';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;

  const clientesServiceMock = { login: vi.fn() };
  const authServiceMock = { setToken: vi.fn() };
  const alertaMock = { exito: vi.fn(), error: vi.fn() };
  const routerMock = { navigate: vi.fn() };
  const erroresMock = {
    tieneStatus: vi.fn((error: unknown, ...status: number[]) =>
      error instanceof HttpErrorResponse && status.includes(error.status)),
    resolver: vi.fn(() => 'login error'),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        { provide: ClientesService, useValue: clientesServiceMock },
        { provide: AuthService, useValue: authServiceMock },
        { provide: AlertaService, useValue: alertaMock },
        { provide: ErrorMensajesService, useValue: erroresMock },
        { provide: Router, useValue: routerMock },
        provideTranslateService(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('only offers verification resend for EMAIL_NOT_VERIFIED', () => {
    clientesServiceMock.login.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 403,
      error: { code: 'EMAIL_NOT_VERIFIED' },
    })));
    component.formulario.setValue({ email: 'user@example.com', password: 'password' });

    component.login();

    expect(component.correoNoVerificado()).toBe(true);
    expect(alertaMock.error).not.toHaveBeenCalled();
  });

  it('shows a disabled-account message for ACCOUNT_DISABLED', () => {
    clientesServiceMock.login.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 403,
      error: 'ACCOUNT_DISABLED',
    })));
    component.formulario.setValue({ email: 'user@example.com', password: 'password' });

    component.login();

    expect(component.correoNoVerificado()).toBe(false);
    expect(alertaMock.error).toHaveBeenCalledOnce();
  });
});
