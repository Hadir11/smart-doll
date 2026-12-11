import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

//démarre l'application.
bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));
