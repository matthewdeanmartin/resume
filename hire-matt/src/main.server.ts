import { mergeApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { BootstrapContext, bootstrapApplication } from '@angular/platform-browser';
import { provideServerRendering, RenderMode, withRoutes } from '@angular/ssr';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

export default (context: BootstrapContext) =>
  bootstrapApplication(
    AppComponent,
    mergeApplicationConfig(appConfig, {
      providers: [
        provideRouter([]),
        provideServerRendering(withRoutes([{ path: '', renderMode: RenderMode.Prerender }])),
      ],
    }),
    context,
  );
