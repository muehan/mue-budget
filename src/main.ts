import { enableProdMode, bootstrapModule } from 'src/framework/core';

import { AppModule } from './app/app.module';
import { environment } from './environments/environment';

if (environment.production) {
  enableProdMode();
}

bootstrapModule(AppModule).catch(err => console.error(err));
