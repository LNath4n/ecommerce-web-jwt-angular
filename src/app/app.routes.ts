import { Routes } from '@angular/router';
import { authGuard } from '@core/guard/auth.guard';
import { adminGuard } from '@core/guard/admin.guard';
import { cambiosSinGuardarGuard } from '@core/guard/cambios-sin-guardar-guard';
import { clearSessionGuard } from '@core/guard/clear-session.guard';

export const routes: Routes = [
  // Alias en español → redirigen a inglés 
  { path: 'registro', redirectTo: 'register', pathMatch: 'full' },
  { path: 'productos', redirectTo: 'products', pathMatch: 'full' },
  { path: 'productos/destacados', redirectTo: 'products/featured', pathMatch: 'full' },
  { path: 'productos/:slug', redirectTo: 'products/:slug', pathMatch: 'full' },
  { path: 'carrito', redirectTo: 'cart', pathMatch: 'full' },
  { path: 'mis-compras', redirectTo: 'my-orders', pathMatch: 'full' },
  { path: 'mis-compras/:id', redirectTo: 'my-orders/:id', pathMatch: 'full' },
  { path: 'perfil', redirectTo: 'profile', pathMatch: 'full' },
  { path: 'admin/productos', redirectTo: 'admin/products', pathMatch: 'full' },
  { path: 'admin/codigos', redirectTo: 'admin/codes', pathMatch: 'full' },

  // Auth 
  {
    path: 'login',
    canActivate: [clearSessionGuard],
    loadComponent: () => import('./features/clientes/login/login')
      .then(m => m.Login)
  },
  {
    path: 'register',
    canActivate: [clearSessionGuard],
    loadComponent: () => import('./features/clientes/register/register')
      .then(m => m.Register)
  },
  {
    path: 'verify-email',
    loadComponent: () => import('./features/clientes/verificar-correo/verificar-correo')
      .then(m => m.VerificarCorreo)
  },
  {
    path: 'forgot-password',
    loadComponent: () => import('./features/clientes/forgot-password/forgot-password')
      .then(m => m.ForgotPassword)
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./features/clientes/reset-password/reset-password')
      .then(m => m.ResetPassword)
  },

  // App con layout 
  {
    path: '',
    loadComponent: () => import('./features/layout/app-nav/app-nav.component')
      .then(m => m.AppNavComponent),
    children: [
      { path: '', redirectTo: 'products', pathMatch: 'full' },
      {
        path: 'products',
        loadComponent: () => import('./features/productos/todos-los-productos/todos-los-productos')
          .then(m => m.TodosLosProductos)
      },
      {
        path: 'products/featured',
        loadComponent: () => import('./features/productos/productos-destacados/productos-destacados')
          .then(m => m.ProductosDestacados)
      },
      {
        path: 'products/:slug',
        loadComponent: () => import('./features/productos/un-producto/un-producto')
          .then(m => m.UnProducto)
      },
      {
        path: 'cart',
        canActivate: [authGuard],
        loadComponent: () => import('./features/carrito/ver-carrito/ver-carrito')
          .then(m => m.VerCarrito)
      },
      {
        path: 'checkout',
        canActivate: [authGuard],
        loadComponent: () => import('./features/checkout/checkout')
          .then(m => m.Checkout)
      },
      {
        path: 'my-orders/:id',
        canActivate: [authGuard],
        loadComponent: () => import('./features/ordenes/mis-compras/mis-compras')
          .then(m => m.MisCompras)
      },
      {
        path: 'my-orders',
        canActivate: [authGuard],
        loadComponent: () => import('./features/ordenes/mis-compras/mis-compras')
          .then(m => m.MisCompras)
      },
      {
        path: 'profile',
        canActivate: [authGuard],
        loadComponent: () => import('./features/clientes/verperfil/verperfil')
          .then(m => m.Verperfil)
      },
      {
        path: 'admin/products',
        canActivate: [adminGuard],
        canDeactivate: [cambiosSinGuardarGuard],
        loadComponent: () => import('./features/admin/productos/administrar-productos/administrar-productos')
          .then(m => m.AdministrarProductos)
      },
      {
        path: 'admin/codes',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/admin/productos/administrar-codigos/administrar-codigos')
          .then(m => m.AdministrarCodigos)
      },
    ]
  },
  {
    path: '**',
    redirectTo: 'products'
  }
];