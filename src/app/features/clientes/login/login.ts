import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ClientesService } from '@core/services/cliente/ClientesService';
import { AuthService } from '@core/services/auth/auth';
import { AlertaService } from '@core/services/modals/ModalsService';
import { ErrorMensajesService, OpcionesError } from '@core/services/errores/ErrorMensajesService';
import { ActivatedRoute, Router } from '@angular/router';

type CampoLogin = 'email' | 'password';
type CodigoErrorLogin = 'EMAIL_NOT_VERIFIED' | 'ACCOUNT_DISABLED';

const esCodigoErrorLogin = (value: unknown): value is CodigoErrorLogin =>
  value === 'EMAIL_NOT_VERIFIED' || value === 'ACCOUNT_DISABLED';

const patronEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const validarEmail: ValidatorFn = control => {
  const email = typeof control.value === 'string' ? control.value.trim() : '';
  if (!email) return { required: true };
  return patronEmail.test(email) ? null : { pattern: true };
};

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, TranslatePipe],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {

  private clientesService = inject(ClientesService);
  private authService = inject(AuthService);
  private alerta = inject(AlertaService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private translate = inject(TranslateService);
  private errores = inject(ErrorMensajesService);

  readonly formulario = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [validarEmail] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  correoNoVerificado = signal(false);
  reenviando = signal(false);
  cargando = signal(false);
  mostrarContrasena = signal(false);

  private readonly opcionesError: OpcionesError = {
    porDefecto: 'LOGIN_PAGE.ERROR',
    prefijoCampos: 'LOGIN_PAGE.ERRORS.FIELD_',
    reglas: [
      { status: 401, clave: 'LOGIN_PAGE.INVALID_CREDENTIALS' },
    ],
  };

  /** true si el campo es inválido y el usuario ya lo tocó (o intentó enviar) */
  invalido(campo: CampoLogin): boolean {
    const c = this.formulario.controls[campo];
    return c.invalid && (c.touched || c.dirty);
  }

  /** clave de traducción del error actual del campo */
  mensajeError(campo: CampoLogin): string {
    const errs = this.formulario.controls[campo].errors;
    if (errs?.['required']) return `LOGIN_PAGE.ERRORS.${campo.toUpperCase()}_REQUIRED`;
    if (errs?.['pattern']) return 'LOGIN_PAGE.ERRORS.EMAIL_INVALID';
    return '';
  }

  alternarVisibilidadContrasena() {
    this.mostrarContrasena.update(visible => !visible);
  }

  login() {
    if (this.cargando()) return;
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.cargando.set(true);
    this.correoNoVerificado.set(false);
    const { email, password } = this.formulario.getRawValue();

    this.clientesService.login({ email: email.trim(), password })
      .subscribe({
        next: (res) => {
          this.cargando.set(false);
          this.correoNoVerificado.set(false);
          this.authService.setToken(res.token);
          this.alerta.exito(
            this.translate.instant('LOGIN_PAGE.SUCCESS_MESSAGE'),
            this.translate.instant('LOGIN_PAGE.SUCCESS_TITLE')
          );
          this.navegarDespuesDelLogin();
        },
        error: error => {
          this.cargando.set(false);
          this.correoNoVerificado.set(false);
          if (this.errores.tieneStatus(error, 403)) {
            const codigo = this.codigoErrorLogin(error);
            if (codigo === 'EMAIL_NOT_VERIFIED') {
              this.correoNoVerificado.set(true);
              return;
            }
            if (codigo === 'ACCOUNT_DISABLED') {
              this.alerta.error(this.translate.instant('LOGIN_PAGE.ACCOUNT_DISABLED'));
              return;
            }
          }
          this.alerta.error(this.errores.resolver(error, this.opcionesError));
        }
      });
  }

  private codigoErrorLogin(error: unknown): CodigoErrorLogin | null {
    if (!(error instanceof HttpErrorResponse)) return null;

    const body: unknown = error.error;
    if (typeof body === 'string') return esCodigoErrorLogin(body) ? body : null;
    if (!body || typeof body !== 'object') return null;

    const payload = body as Record<string, unknown>;
    const codigo = [
      payload['code'],
      payload['errorCode'],
      payload['message'],
      payload['error'],
    ].find(esCodigoErrorLogin);

    return codigo ?? null;
  }

  private navegarDespuesDelLogin() {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    if (returnUrl?.startsWith('/') && !returnUrl.startsWith('//')) {
      const target = this.router.parseUrl(returnUrl);
      const targetPath = target.root.children['primary']?.segments
        .map(segment => segment.path)
        .join('/');

      if (targetPath !== 'login' && targetPath !== 'register') {
        void this.router.navigateByUrl(target);
        return;
      }
    }

    this.irProductos();
  }

  reenviarVerificacion() {
    if (this.reenviando()) return;

    const emailCtrl = this.formulario.controls.email;
    if (emailCtrl.invalid) {
      emailCtrl.markAsTouched();
      return;
    }

    this.reenviando.set(true);
    this.clientesService.resendVerification(emailCtrl.value.trim()).subscribe({
      next: () => {
        this.reenviando.set(false);
        this.alerta.exito(this.translate.instant('LOGIN_PAGE.RESEND_SUCCESS'));
      },
      error: error => {
        this.reenviando.set(false);
        this.alerta.error(this.errores.resolver(error, this.opcionesError));
      }
    });
  }

  irProductos() { this.router.navigate(['/productos']); }
  irRegistro()  { this.router.navigate(['/registro']); }
  irRecuperarContrasena() { this.router.navigate(['/forgot-password']); }
  regresar()    { this.router.navigate(['/']); }
}