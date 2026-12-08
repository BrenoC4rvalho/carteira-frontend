import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DemoModeService } from '../../core/demo-mode.service';
import { initials } from '../../core/format';
import { SessionService } from '../../core/session.service';
import { ToastService } from '../../core/toast.service';
import { FieldComponent } from '../../shared/ui/field/field.component';
import { IconDirective } from '../../shared/ui/icon/icon.directive';

@Component({
  selector: 'app-profile-page',
  imports: [ReactiveFormsModule, FieldComponent, IconDirective],
  template: `
    <div class="page-head">
      <div>
        <h1>Meu perfil</h1>
        <p class="subtitle">
          {{
            demo.isDemo()
              ? 'Atualize seu nome e e-mail usados no Órbita.'
              : 'Consulte os dados da sua sessão autenticada.'
          }}
        </p>
      </div>
    </div>

    <section class="card panel profile-panel">
      <div class="profile-summary">
        <span class="avatar">{{ avatarInitials() }}</span>
        <div>
          <h2>{{ session.profile().name }}</h2>
          <p class="subtitle">{{ session.profile().email || 'E-mail ainda não informado' }}</p>
        </div>
      </div>

      @if (!demo.isDemo()) {
        <p class="notice" data-testid="profile-api-unavailable">
          <svg appIcon="lock"></svg>
          Edição de perfil indisponível: a API atual não possui endpoint para alterar nome ou e-mail.
        </p>
      }

      <form class="stack" data-form="profile" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <app-field label="Nome completo">
          <input formControlName="name" maxlength="80" autocomplete="name" [readonly]="!demo.isDemo()" />
        </app-field>
        <app-field label="E-mail">
          <input formControlName="email" type="email" maxlength="254" autocomplete="email" [readonly]="!demo.isDemo()" />
        </app-field>
        <p class="form-error" role="alert">{{ error() }}</p>
        <div class="buttons profile-save">
          <button type="submit" class="primary" [disabled]="!demo.isDemo()">Salvar perfil</button>
        </div>
      </form>
    </section>
  `,
})
export class ProfilePage implements OnInit {
  protected readonly session = inject(SessionService);
  protected readonly demo = inject(DemoModeService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly error = signal('');
  protected readonly avatarInitials = computed(() => initials(this.session.profile().name || 'U'));

  protected readonly form = this.fb.group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
  });

  ngOnInit(): void {
    const p = this.session.profile();
    this.form.reset({ name: p.name, email: p.email });
  }

  protected submit(): void {
    this.error.set('');
    if (!this.demo.isDemo()) {
      this.error.set('A API não possui operação para salvar alterações de perfil.');
      return;
    }
    const raw = this.form.getRawValue();
    const name = raw.name.trim();
    if (!name) return void this.error.set('Informe seu nome.');
    if (this.form.controls.email.invalid || !raw.email.trim()) {
      return void this.error.set('Informe um e-mail válido.');
    }
    this.session.saveProfile(name, raw.email.trim());
    this.toast.notify('Perfil atualizado.');
  }
}
