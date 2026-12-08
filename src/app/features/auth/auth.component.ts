import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { translateApiError } from '../../core/api-mappers';
import { DemoModeService } from '../../core/demo-mode.service';
import { SessionService } from '../../core/session.service';
import { IconDirective } from '../../shared/ui/icon/icon.directive';

/** Login e cadastro: modo integrado (/api/v1/auth/*) por padrao e modo demonstracao com ?demo=1. */
@Component({
  selector: 'app-auth',
  imports: [ReactiveFormsModule, RouterLink, IconDirective],
  template: `
    <section class="auth-screen">
      <div class="auth-card card">
        <div class="brand">
          <span class="brand-icon"><svg appIcon="orbit"></svg></span>
          <span class="brand-name">órbita<small>FINANÇAS</small></span>
        </div>
        <h1>{{ register ? 'Criar conta' : 'Entrar' }}</h1>
        <p class="subtitle">
          {{
            demo.isDemo()
              ? 'Acesso de demonstração. Use um e-mail e uma senha fictícios.'
              : register
                ? 'Cadastre seu e-mail e uma senha de 12 a 72 caracteres.'
                : 'Entre com seu e-mail e senha cadastrados.'
          }}
        </p>
        <form class="stack auth-form" [formGroup]="form" (ngSubmit)="submit()" novalidate autocomplete="off">
          @if (register) {
            <label class="field">
              <span>Nome completo{{ demo.isDemo() ? '' : ' (exibição local não persistida pela API)' }}</span>
              <input
                formControlName="name"
                maxlength="80"
                autocomplete="off"
                [placeholder]="demo.isDemo() ? 'Seu nome' : 'Opcional — derivado do e-mail na API'"
              />
            </label>
          }
          <label class="field"><span>E-mail</span>
            <input formControlName="email" type="email" maxlength="254" autocomplete="off" placeholder="voce@exemplo.com" />
          </label>
          <label class="field"><span>Senha</span>
            <input
              formControlName="password"
              type="password"
              maxlength="128"
              autocomplete="off"
              [placeholder]="demo.isDemo() ? 'Mínimo de 8 caracteres' : 'Mínimo de 12 caracteres'"
            />
          </label>
          @if (register) {
            <label class="field"><span>Confirmar senha</span>
              <input formControlName="confirmation" type="password" maxlength="128" autocomplete="off" placeholder="Repita a senha" />
            </label>
          }
          <p class="form-error" role="alert">{{ error() }}</p>
          <button type="submit" class="primary" [disabled]="busy()">
            {{ register ? 'Criar conta' : 'Entrar' }}
          </button>
        </form>
        <p class="auth-alternate">
          {{ register ? 'Já tem um perfil?' : 'Primeiro acesso?' }}
          <a class="auth-link" [routerLink]="register ? '/login' : '/cadastro'">{{ register ? 'Entrar' : 'Criar conta' }}</a>
        </p>
      </div>
    </section>
  `,
})
export class AuthComponent {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly session = inject(SessionService);
  protected readonly demo = inject(DemoModeService);
  private readonly router = inject(Router);

  protected readonly register = inject(ActivatedRoute).snapshot.routeConfig?.path === 'cadastro';
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly form = this.fb.group({
    name: [''],
    email: [this.register ? '' : this.session.profile().email, [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
    confirmation: [''],
  });

  protected async submit(): Promise<void> {
    this.error.set('');
    const v = this.form.getRawValue();
    const name = v.name.trim();
    const email = v.email.trim();
    const hash = location.hash.startsWith('#categorias=') ? location.hash : '';

    if (this.demo.isDemo()) {
      if (this.register && !name) return this.fail('Informe seu nome.');
      if (this.form.controls.email.invalid || !email) return this.fail('Informe um e-mail válido.');
      if (v.password.length < 8) return this.fail('A senha deve ter ao menos 8 caracteres.');
      if (this.register && v.password !== v.confirmation) return this.fail('As senhas devem ser iguais.');
      this.session.enter(this.register ? name : this.session.profile().name, email);
      void this.router.navigateByUrl(hash ? '/configuracoes' + hash : '/visao-geral');
      return;
    }

    if (this.form.controls.email.invalid || !email) return this.fail('Informe um e-mail válido.');
    const pwdBytes = new TextEncoder().encode(v.password).length;
    if (pwdBytes < 12 || pwdBytes > 72) {
      return this.fail('A senha deve ter entre 12 e 72 caracteres.');
    }
    if (this.register && v.password !== v.confirmation) {
      return this.fail('As senhas devem ser iguais.');
    }

    this.busy.set(true);
    try {
      if (this.register) {
        await this.session.registerWithApi(email, v.password);
      } else {
        await this.session.loginWithApi(email, v.password);
      }
      void this.router.navigateByUrl(hash ? '/configuracoes' + hash : '/visao-geral');
    } catch (e) {
      this.fail(translateApiError(e, 'Não foi possível conectar à API.'));
    } finally {
      this.busy.set(false);
    }
  }

  private fail(message: string): void {
    this.error.set(message);
  }
}
