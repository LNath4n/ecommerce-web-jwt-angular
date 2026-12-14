import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ClientesService } from '@core/services/cliente/ClientesService';
import { AlertaService } from '@core/services/modals/ModalsService';
import { ErrorMensajesService } from '@core/services/errores/ErrorMensajesService';
import { Router } from '@angular/router';

type CampoRegistro = 'email' | 'password';
type ErroresForm = Partial<Record<CampoRegistro, string>>;

const patronEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const validarEmail: ValidatorFn = control => {
  const email = typeof control.value === 'string' ? control.value.trim() : '';
  if (!email) return { required: true };
  return patronEmail.test(email)
    ? null
    : { pattern: { requiredPattern: patronEmail.source, actualValue: control.value } };
};

@Component({
  selector: 'app-Register',
  imports: [ReactiveFormsModule, TranslatePipe],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class Register {

  private clientesService = inject(ClientesService);
  private alerta = inject(AlertaService);
  private router = inject(Router);
  private translate = inject(TranslateService);
  // Ojo: "errores" ya es el signal de errores del formulario
  private mensajesError = inject(ErrorMensajesService);

  readonly formulario = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [validarEmail],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8), Validators.maxLength(72)],
    }),
  });

  errores = signal<ErroresForm>({});
  cargando = signal(false);
  mostrarContrasena = signal(false);

  alternarVisibilidadContrasena() {
    this.mostrarContrasena.update(visible => !visible);
  }

  limpiarError(campo: CampoRegistro) {
    this.errores.update(e => ({ ...e, [campo]: undefined }));
  }

  registro() {
    if (this.cargando()) return;
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.cargando.set(true);
    const { email, password } = this.formulario.getRawValue();

    this.clientesService.create({ email: email.trim(), password })
      .subscribe({
        next: () => {
          this.cargando.set(false);
          this.alerta.exito(
            this.translate.instant('REGISTER_PAGE.SUCCESS_MESSAGE'),
            this.translate.instant('REGISTER_PAGE.SUCCESS_TITLE'), 8000
          );
          this.router.navigate(['/login']);
        },
        error: (error: HttpErrorResponse) => {
          this.cargando.set(false);

          // 409: el correo ya existe -> error debajo del campo
          if (error.status === 409) {
            this.errores.set({ email: 'REGISTER_PAGE.EMAIL_ALREADY_REGISTERED' });
            return;
          }

          // 400: validación del backend -> errores debajo de cada campo
          if (error.status === 400) {
            const e = error.error?.errors;
            const nuevos: ErroresForm = {};
            if (e?.email) nuevos.email = 'REGISTER_PAGE.ERRORS.EMAIL_INVALID';
            if (e?.password) nuevos.password = 'REGISTER_PAGE.ERRORS.PASSWORD_INVALID';

            if (nuevos.email || nuevos.password) {
              this.errores.set(nuevos);
              return;
            }
          }

          // Todo lo demás (sin conexión, 5xx, otros 400...) -> alerta explícita
          this.alerta.error(
            this.mensajesError.resolver(error, { porDefecto: 'REGISTER_PAGE.ERROR' })
          );
        }
      });
  }

  irLogin() {
    this.router.navigate(['/login']);
  }

  regresar() {
    this.router.navigate(['/']);
  }
}