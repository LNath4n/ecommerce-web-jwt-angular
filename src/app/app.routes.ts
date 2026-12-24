import { Routes } from '@angular/router';
import { authGuard } from '@core/guard/auth.guard';
import { adminGuard } from '@core/guard/admin.guard';
import { cambiosSinGuardarGuard } from '@core/guard/cambios-sin-guardar-guard';
import { clearSessionGuard } from '@core/guard/clear-session.guard';
import { paypalSdkResolver } from '@core/resolvers/paypal-sdk.resolver';

export const routes: Routes = [
  // Alias en español → redirigen a inglés
  { path: 'registro', redirectTo: 'register', pathMatch: 'full' },
  { path: 'productos', redirectTo: 'products', pathMatch: 'full' },
  { path: 'productos/destacados', redirectTo: 'products/featured', pathMatch: 'full' },
  { path: 'productos/:slug', redirectTo: 'products/:slug', pathMatch: 'full' },
  { path: 'favoritos', redirectTo: 'favorites', pathMatch: 'full' },
  { path: 'carrito', redirectTo: 'cart', pathMatch: 'full' },
  { path: 'mis-compras', redirectTo: 'my-orders', pathMatch: 'full' },
  { path: 'mis-compras/:id', redirectTo: 'my-orders/:id', pathMatch: 'full' },
  { path: 'perfil', redirectTo: 'profile', pathMatch: 'full' },
  { path: 'admin/productos', redirectTo: 'admin/products', pathMatch: 'full' },
  { path: 'admin/codigos', redirectTo: 'admin/codes', pathMatch: 'full' },

  // Autenticación
  {
    path: 'login',
    data: { title: 'PAGE_TITLES.LOGIN' },
    canActivate: [clearSessionGuard],
    loadComponent: () => import('./features/clientes/login/login')
      .then(m => m.Login)
  },
  {
    path: 'register',
    data: { title: 'PAGE_TITLES.REGISTER' },
    canActivate: [clearSessionGuard],
    loadComponent: () => import('./features/clientes/register/register')
      .then(m => m.Register)
  },
  {
    path: 'verify-email',
    data: { title: 'PAGE_TITLES.VERIFY_EMAIL' },
    loadComponent: () => import('./features/clientes/verificar-correo/verificar-correo')
      .then(m => m.VerificarCorreo)
  },
  {
    path: 'forgot-password',
    data: { title: 'PAGE_TITLES.FORGOT_PASSWORD' },
    loadComponent: () => import('./features/clientes/forgot-password/forgot-password')
      .then(m => m.ForgotPassword)
  },
  {
    path: 'reset-password',
    data: { title: 'PAGE_TITLES.RESET_PASSWORD' },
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
        path: 'about',
        data: { title: 'PAGE_TITLES.ABOUT' },
        loadComponent: () => import('./features/about/about')
          .then(m => m.About)
      },
      {
        path: 'favorites',
        data: { title: 'PAGE_TITLES.FAVORITES' },
        loadComponent: () => import('./features/favoritos/favoritos')
          .then(m => m.Favoritos)
      },
      {
        path: 'products',
        data: { title: 'PAGE_TITLES.PRODUCTS' },
        loadComponent: () => import('./features/productos/todos-los-productos/todos-los-productos')
          .then(m => m.TodosLosProductos)
      },
      // La ruta estática debe ir antes de la ruta dinámica :slug.
      {
        path: 'products/featured',
        data: { title: 'PAGE_TITLES.FEATURED' },
        loadComponent: () => import('./features/productos/productos-destacados/productos-destacados')
          .then(m => m.ProductosDestacados)
      },
      {
        path: 'products/:slug',
        data: { title: 'PAGE_TITLES.PRODUCT_DETAIL' },
        loadComponent: () => import('./features/productos/un-producto/un-producto')
          .then(m => m.UnProducto)
      },
      {
        path: 'cart',
        data: { title: 'PAGE_TITLES.CART' },
        canActivate: [authGuard],
        loadComponent: () => import('./features/carrito/ver-carrito/ver-carrito')
          .then(m => m.VerCarrito)
      },
      {
        path: 'checkout',
        data: { title: 'PAGE_TITLES.CHECKOUT' },
        canActivate: [authGuard],
        resolve: { paypalSdk: paypalSdkResolver },
        loadComponent: () => import('./features/checkout/checkout')
          .then(m => m.Checkout)
      },
      {
        path: 'my-orders',
        data: { title: 'PAGE_TITLES.ORDERS' },
        canActivate: [authGuard],
        loadComponent: () => import('./features/ordenes/mis-compras/mis-compras')
          .then(m => m.MisCompras)
      },
      {
        path: 'my-orders/:id',
        data: { title: 'PAGE_TITLES.ORDERS' },
        canActivate: [authGuard],
        loadComponent: () => import('./features/ordenes/mis-compras/mis-compras')
          .then(m => m.MisCompras)
      },
      {
        path: 'profile',
        data: { title: 'PAGE_TITLES.PROFILE' },
        canActivate: [authGuard],
        loadComponent: () => import('./features/clientes/verperfil/verperfil')
          .then(m => m.Verperfil)
      },
      {
        path: 'admin/products',
        data: { title: 'PAGE_TITLES.ADMIN_PRODUCTS' },
        canActivate: [adminGuard],
        canDeactivate: [cambiosSinGuardarGuard],
        loadComponent: () => import('./features/admin/productos/administrar-productos/administrar-productos')
          .then(m => m.AdministrarProductos)
      },
      {
        path: 'admin/codes',
        data: { title: 'PAGE_TITLES.ADMIN_CODES' },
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
