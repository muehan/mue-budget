import { NgModule } from 'src/framework/core';
import { SharedModule } from '../+shared/shared.module';
import { LoginComponent } from './containers/login/login.component';
import { AuthService } from './services/auth.service';

@NgModule({
  declarations: [
    LoginComponent
  ],
  providers:[
    AuthService,
  ],
  imports: [
    SharedModule,
  ]
})
export class AuthModule { }
