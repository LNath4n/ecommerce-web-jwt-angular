# E-commerce Web: Angular + JWT

Angular storefront for an e-commerce platform that sells digital products such as gift cards, game keys, software licenses and subscriptions. It includes a product catalog, shopping cart, checkout with PayPal, order management, product reviews, user accounts and an administration area. The app is protected by route guards and a JWT interceptor and consumes the [Spring Boot REST API](https://github.com/LNath4n/ecommerce-api-jwt-spring-boot).

**Live demo:** https://d23ev6ydugwou7.cloudfront.net/products
**Backend repo:** [ecommerce-api-jwt-spring-boot](https://github.com/LNath4n/ecommerce-api-jwt-spring-boot)

---

## Key Features

- **Digital product catalog**: product listings, search, featured products, sorting, product detail pages and slug-based routes.
- **Shopping and checkout**: cart management, stock validation, PayPal Sandbox payments, order creation and reservation cancellation.
- **Order management**: order history, order details and secure viewing of delivered virtual codes.
- **Product reviews**: ratings and comments for eligible customers, with support for viewing, creating, updating and deleting reviews.
- **Account management**: registration, login, email verification, password recovery and profile updates.
- **Administration**: product and category management, image handling and virtual-code uploads for the admin area.
- **Route guards**: authentication guard for cart, checkout, orders and profile; admin guard for the administration area; unsaved-changes guard for product editing.
- **JWT handling with an HTTP interceptor**: attaches the token to API requests and redirects expired sessions to login.
- **Signals-based state**: Angular Signals (`signal`, `computed`) for local and authentication state, with RxJS for asynchronous flows. No external state library.
- **Standalone components and lazy-loaded routes**: routes load their components on demand.
- **Internationalization**: Spanish and English with ngx-translate, language switching and localized page titles.
- **SSR ready**: Angular SSR with an Express server is set up.

---

## Tech Stack

| Area | Technologies |
|------|--------------|
| Framework | Angular 22, TypeScript |
| State and async | Angular Signals, RxJS |
| UI | Bootstrap 5, Angular Material, Lucide icons, CSS/SCSS |
| i18n | ngx-translate |
| Payments | PayPal JS SDK |
| Testing | Vitest, JSDOM |
| Hosting | AWS (CloudFront) |

---

## Project Structure (core)

```
src/app/core/
├── guard/               # Authentication, admin and unsaved-changes guards
├── interceptors/        # JWT HTTP interceptor
├── i18n/                # Supported-language helpers
├── models/              # Product, cart, order, customer and virtual-code models
└── services/            # Auth, products, reviews, cart, checkout, PayPal and admin services
```

---

## Getting Started

### Prerequisites

- Node.js 20 or newer
- npm
- The [Spring Boot backend](https://github.com/LNath4n/ecommerce-api-jwt-spring-boot) running locally (default `http://localhost:8080`), or access to a deployed API

### Configure the environment

For local development, copy the example environment file:

```bash
cp src/environments/environment.development.example.ts src/environments/environment.development.ts
```

Set the API URL, PayPal Sandbox client ID and images URL in `src/environments/environment.development.ts`.

### Install and run

```bash
npm install
npm start
```

Open `http://localhost:4200/`. The app reloads automatically when you change a source file.

### Build

```bash
npm run build
```

Build artifacts are stored in `dist/Angular-FerreViky/browser/`.

To run the SSR build:

```bash
npm run serve:ssr:Angular-FerreViky
```

### Unit tests

```bash
npm test
```

Tests run with [Vitest](https://vitest.dev/).

---

## Main Routes

| Route | Description |
|-------|-------------|
| `/products` | Product catalog |
| `/products/featured` | Featured products |
| `/products/:slug` | Product detail and reviews |
| `/cart` | Shopping cart |
| `/checkout` | PayPal checkout |
| `/my-orders` | Customer order history |
| `/my-orders/:id` | Order detail and virtual codes |
| `/profile` | Customer profile |
| `/login` | Sign in |
| `/register` | Account registration |
| `/verify-email` | Email verification |
| `/forgot-password` | Password recovery |
| `/reset-password` | Password reset |
| `/admin/products` | Product administration |
| `/admin/codes` | Virtual-code administration |

Spanish aliases such as `/productos`, `/carrito`, `/perfil` and `/mis-compras` redirect to their corresponding English routes.

---

## Project Status

The core storefront is implemented, including authentication, catalog, cart, checkout, PayPal payments, orders, reviews and administration. It is connected to the live Spring Boot API and continues to receive improvements.

---
