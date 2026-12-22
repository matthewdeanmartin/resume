import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

import { resumeConsole } from './app/console';

bootstrapApplication(AppComponent, appConfig)
  // The prerendered page is always the default. Apply ?role= once it has hydrated.
  .then((app) => {
    const root = app.components[0].instance as AppComponent;
    root.customize(new URLSearchParams(location.search).get('role'));
    window.matt = resumeConsole(root);
    console.info('Matthew Martin · Résumé console v1 · matt.help()');
  })
  .catch(console.error);
