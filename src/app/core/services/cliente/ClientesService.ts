import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { environment } from '@environments/environment';
import {
  AuthResponse,
  CustomerCreatedResponse,
  CustomerLoginRequest,
  ForgotPasswordRequest,
  PublicCustomerResponse,
  ResendVerificationRequest,
  ResetPasswordRequest,
  UpdateCustomerRequest,
  VerifyEmailRequest,
} from '@core/models/cliente/clienteModels';

@Injectable({ providedIn: 'root' })
export class ClientesService {
  private url = `${environment.apiUrl}/auth`;
  private clientesUrl = `${environment.apiUrl}/customer`;
  private readonly translate = inject(TranslateService);

  constructor(private http: HttpClient) {}

  login(dto: CustomerLoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.url}/login`, dto);
  }

  // 201 -> { email }. Ya no devuelve token: hay que verificar el correo antes de loguearse
  create(dto: CustomerLoginRequest): Observable<CustomerCreatedResponse> {
    return this.http.post<CustomerCreatedResponse>(this.url, dto, {
      headers: this.languageHeaders(),
    });
  }

  // 204 sin body
  verifyEmail(token: string): Observable<void> {
    const body: VerifyEmailRequest = { token };
    return this.http.post<void>(`${this.url}/verify-email`, body);
  }

  // 202 sin body (siempre responde igual, exista o no el correo)
  resendVerification(email: string): Observable<void> {
    const body: ResendVerificationRequest = { email };
    return this.http.post<void>(`${this.url}/resend-verification`, body, {
      headers: this.languageHeaders(),
    });
  }

  forgotPassword(email: string): Observable<void> {
    const body: ForgotPasswordRequest = { email };
    return this.http.post<void>(`${this.url}/forgot-password`, body, {
      headers: this.languageHeaders(),
    });
  }

  resetPassword(request: ResetPasswordRequest): Observable<void> {
    return this.http.post<void>(`${this.url}/reset-password`, request);
  }

  obtenerPerfil(): Observable<PublicCustomerResponse> {
    return this.http.get<PublicCustomerResponse>(this.clientesUrl);
  }

  editarPerfil(request: UpdateCustomerRequest): Observable<PublicCustomerResponse> {
    return this.http.put<PublicCustomerResponse>(this.clientesUrl, request);
  }

  desactivarCuenta(): Observable<string> {
    return this.http.delete(this.clientesUrl, { responseType: 'text' });
  }

  subirFoto(file: File): Observable<PublicCustomerResponse> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<PublicCustomerResponse>(`${this.clientesUrl}/photo`, formData);
  }

  quitarFoto(): Observable<PublicCustomerResponse> {
    return this.http.delete<PublicCustomerResponse>(`${this.clientesUrl}/photo`);
  }

  private languageHeaders(): HttpHeaders {
    return new HttpHeaders({
      'Accept-Language': this.translate.getCurrentLang() ?? 'en',
    });
  }
}