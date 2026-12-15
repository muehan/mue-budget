import { Component, OnInit } from '@angular/core';
import { UntypedFormControl, UntypedFormGroup, Validators } from '../../../core/forms';
import { Router } from '@angular/router';
import { AppStore } from '../../../store/app-store.service';
import { getLoggingInProgress, getIsAuthenticated, getLoginErrors } from '../../reducers';
import { Observable } from '../../../core/rx';
import { Login } from '../../actions/auth-actions';
import { filter } from '../../../core/rx';

@Component({
  selector: 'mue-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent implements OnInit {

  public error$: Observable<any> = this.store.select(getLoginErrors);
  public isLogIn$: Observable<boolean> = this.store.select(getLoggingInProgress);
  public loginFormGroup: UntypedFormGroup;

  constructor(
    private store: AppStore,
    public router: Router,
  ) {
    let storedMail = localStorage.getItem('mail');

    this.loginFormGroup = new UntypedFormGroup({
      mail: new UntypedFormControl(storedMail, [Validators.required]),
      password: new UntypedFormControl('', [Validators.required]),
    });

    this.store.select(getIsAuthenticated)
    .pipe(
      filter(x => x === true),
    ).subscribe(_ =>{
      this.router.navigate(['home']);
    });
  }

  ngOnInit() { }

  login() {
    const mail = this.loginFormGroup.get('mail').value;
    const password = this.loginFormGroup.get('password').value;

    localStorage.setItem('mail', mail);

    this.store.dispatch(Login({
      mail: mail,
      password: password,
    }));
  }
}
