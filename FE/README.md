<<<<<<< HEAD
# FE

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 20.3.22.

## Base folder structure (feature-driven)

```text
src/app/
  core/
    constants/
    guards/
    interceptors/
    services/
  shared/
    components/
    directives/
    models/
    pipes/
    ui/
  features/
    pokedex/
      components/
      data-access/services/
      domain/models/
      pages/pokedex-page/
  app.config.ts
  app.routes.ts
```

How it works:

- `core`: singleton services and cross-app technical concerns.
- `shared`: reusable UI and utilities with no business ownership.
- `features`: business domains; each feature owns routes, pages, components, models, and data access.
- `app.routes.ts`: only entry routes/lazy loading for features.

Rule of thumb: if code belongs to one domain, put it inside that feature; if it is generic and reusable, move it to `shared`; if it is global infrastructure, place it in `core`.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Karma](https://karma-runner.github.io) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
=======
# Frontend — Codemon TCG

Angular 21+ · TypeScript strict · Tailwind CSS 3 · SockJS/StompJS

## Estructura de módulos

```
src/app/
├── app.ts              ← Componente raíz
├── app.config.ts       ← Configuración de la aplicación
├── app.routes.ts       ← Definición de rutas
├── core/               ← Servicios globales y configuración técnica
│   ├── constants/
│   ├── guards/
│   ├── interceptors/
│   └── services/
├── shared/             ← Código reutilizable sin propiedad de dominio
│   ├── components/
│   ├── directives/
│   ├── models/
│   ├── pipes/
│   └── ui/
└── features/           ← Dominios de negocio (se agregan por pasos)
```

> Las features de negocio (auth, cards, decks, game, lobby, etc.) se incorporan en los pasos S01+ siguiendo la arquitectura feature-driven.

## Desarrollo local

```bash
# Requisitos: Node.js 20+, Angular CLI 17+

# Instalar dependencias
npm install

# Modo mock (sin backend — usa interceptores)
ng serve
# Abre: http://localhost:4200

# Apuntando al backend local (docker compose up o ./mvnw spring-boot:run)
ng serve --configuration=development
```

## Variables de entorno

Configurar en `src/environments/`:

```typescript
// environment.ts (desarrollo)
export const environment = {
  production: false,
  apiUrl: 'http://localhost:8088/api',
  wsUrl:  'http://localhost:8088/ws',
};

// environment.prod.ts (producción / Docker)
export const environment = {
  production: true,
  apiUrl: '/api',   // relativo — Nginx hace el proxy
  wsUrl:  '/ws',
};
```

## Tests

```bash
# Unit tests
ng test

# E2E con Playwright
npx playwright test
```

## Referencias

- [Contratos API](../docs/05-referencia-tecnica/CONTRATOS_API.md)
- [Protocolo WebSocket](../docs/05-referencia-tecnica/PROTOCOLO_WEBSOCKET.md)
- [Mocks Frontend](../docs/05-referencia-tecnica/MOCKS_FRONTEND.md)
- [Mockups UI](../docs/04-diseno-ui/)
- [Guía Equipo B](../docs/03-equipos/GUIA_EQUIPO_B.md)
>>>>>>> release/v0.0.1
