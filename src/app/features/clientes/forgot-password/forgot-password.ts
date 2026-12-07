import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ClientesService } from '@core/services/cliente/ClientesService';
import { ErrorMensajesService } from '@core/services/errores/ErrorMensajesService';
import { LanguageSwitcher } from '../../../shared/language-switcher/language-switcher';

type EstadoRecuperacion = 'formulario' | 'enviado';

const patronEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const validarEmail: ValidatorFn = control => {
  const email = typeof control.value === 'string' ? control.value.trim() : '';
  if (!email) return { required: true };
  return patronEmail.test(email) ? null : { pattern: true };
};

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, TranslatePipe, LanguageSwitcher],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.css',
})
export class ForgotPassword {
  private readonly clientesService = inject(ClientesService);
  private readonly errores = inject(ErrorMensajesService);
  private readonly router = inject(Router);

  readonly formulario = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [validarEmail, Validators.maxLength(254)],
    }),
  });

  readonly estado = signal<EstadoRecuperacion>('formulario');
  readonly cargando = signal(false);
  readonly mensajeError = signal<string | null>(null);

  enviar() {
    if (this.cargando()) return;
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.cargando.set(true);
    this.mensajeError.set(null);
    this.clientesService.forgotPassword(this.formulario.controls.email.value.trim()).subscribe({
      next: () => {
        this.cargando.set(false);
        this.estado.set('enviado');
      },
      error: error => {
        this.cargando.set(false);
        this.mensajeError.set(
          this.errores.resolver(error, { porDefecto: 'FORGOT_PASSWORD.ERROR' })
        );
      },
    });
  }

  irALogin() {
    this.router.navigate(['/login']);
  }
}
