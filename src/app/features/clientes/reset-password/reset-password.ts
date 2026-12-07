import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ClientesService } from '@core/services/cliente/ClientesService';
import { AuthService } from '@core/services/auth/auth';
import { ErrorMensajesService } from '@core/services/errores/ErrorMensajesService';
import { LanguageSwitcher } from '../../../shared/language-switcher/language-switcher';

@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, TranslatePipe, LanguageSwitcher],
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.css',
})
export class ResetPassword implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly clientesService = inject(ClientesService);
  private readonly authService = inject(AuthService);
  private readonly errores = inject(ErrorMensajesService);

  readonly formulario = new FormGroup({
    newPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8), Validators.maxLength(72)],
    }),
    closeSessions: new FormControl(false, { nonNullable: true }),
  });

  readonly token = signal<string | null>(null);
  readonly exito = signal(false);
  readonly cargando = signal(false);
  readonly mensajeError = signal<string | null>(null);

  ngOnInit() {
    this.token.set(this.route.snapshot.queryParamMap.get('token'));
  }

  restablecer() {
    const token = this.token();
    if (this.cargando() || !token) return;
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.cargando.set(true);
    this.mensajeError.set(null);
    const { newPassword, closeSessions } = this.formulario.getRawValue();

    this.clientesService.resetPassword({
      token,
      newPassword,
      closeSessions,
    }).subscribe({
      next: () => {
        this.cargando.set(false);
        if (closeSessions) this.authService.clearToken();
        this.exito.set(true);
      },
      error: error => {
        this.cargando.set(false);
        this.mensajeError.set(
          this.errores.tieneStatus(error, 400)
            ? 'RESET_PASSWORD.INVALID_TOKEN'
            : this.errores.resolver(error, { porDefecto: 'RESET_PASSWORD.ERROR' })
        );
      },
    });
  }

  irALogin() {
    this.router.navigate(['/login']);
  }

  irARecuperacion() {
    this.router.navigate(['/forgot-password']);
  }
}
