import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IconDirective } from '../../shared/ui/icon/icon.directive';
import { SessionService } from '../../core/session.service';
import { ApiClient } from '../../core/api-client.service';

/** Login e cadastro com sessao simulada (rota decide o modo). */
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
        <p class="subtitle">Acesso de demonstração. Use um e-mail e uma senha fictícios.</p>
        <form class="stack auth-form" [formGroup]="form" (ngSubmit)="submit()" novalidate autocomplete="off">
          @if (register) {
            <label class="field"><span>Nome completo</span>
              <input formControlName="name" maxlength="80" autocomplete="off" placeholder="Seu nome" />
            </label>
          }
          <label class="field"><span>E-mail</span>
            <input formControlName="email" type="email" maxlength="254" autocomplete="off" placeholder="voce@exemplo.com" />
          </label>
          <label class="field"><span>Senha</span>
            <input formControlName="password" type="password" maxlength="128" autocomplete="off" placeholder="Mínimo de 8 caracteres" />
          </label>
          @if (register) {
            <label class="field"><span>Confirmar senha</span>
              <input formControlName="confirmation" type="password" maxlength="128" autocomplete="off" placeholder="Repita a senha" />
            </label>
          }
          <p class="form-error" role="alert">{{ error() }}</p>
          <button type="submit" class="primary">{{ register ? 'Criar conta' : 'Entrar' }}</button>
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
  private readonly api = inject(ApiClient);
  private readonly router = inject(Router);

  protected readonly register = inject(Router).url.startsWith('/cadastro');
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly form = this.fb.group({
    name: [''],
    email: [this.register ? '' : this.session.profile().email, [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmation: [''],
  });

  protected async submit(): Promise<void> {
    const v = this.form.getRawValue();
    const name = v.name.trim();
    if (this.register && !name) return this.fail('Informe seu nome.');
    if (this.form.controls.email.invalid) return this.fail('Informe um e-mail válido.');
    if (v.password.length < 12) return this.fail('A senha deve ter ao menos 12 caracteres.');
    if (this.register && v.password !== v.confirmation) return this.fail('As senhas devem ser iguais.');
    const hash = location.hash.startsWith('#categorias=') ? location.hash : '';
    this.busy.set(true);
    try {
      if (this.register) {
        await this.api.register(v.email.trim(), v.password);
      }
      // Registration does not establish a session in the backend contract.
      await this.api.login(v.email.trim(), v.password);
      const user = await this.api.currentUser();
      this.session.enter(this.register ? name : this.session.profile().name, user.email);
      void this.router.navigateByUrl(hash ? '/configuracoes' + hash : '/visao-geral');
    } catch (e) {
      const problem = e as { code?: string; detail?: string };
      this.fail(problem.code === 'INVALID_CREDENTIALS' ? 'E-mail ou senha inválidos.' : problem.detail || 'Não foi possível conectar à API.');
    } finally { this.busy.set(false); }
  }

  private fail(message: string): void {
    this.error.set(message);
  }
}
