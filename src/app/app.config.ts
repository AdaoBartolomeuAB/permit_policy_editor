import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withHashLocation } from '@angular/router';
import { routes } from './app.routes';
import { mockBackendInterceptor } from './core/mock-backend.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withHashLocation()),
    // Se a tua API usar JWT, acrescenta aqui um interceptor que envie o header Authorization.
    provideHttpClient(withInterceptors([mockBackendInterceptor])),
  ],
};
