import { Injectable, computed, inject } from '@angular/core';
import { WalletStore } from '../../core/wallet.store';
import { Role } from '../../core/models';
import { newId, sum } from '../../core/format';

const normalizeName = (name: string): string => name.trim().toLocaleLowerCase('pt-BR');

export interface CategoryPayloadItem {
  name: string;
  subs: string[];
}

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly store = inject(WalletStore);

  readonly wallet = this.store.wallet;
  readonly isAdmin = this.store.isAdmin;
  readonly categories = computed(() => this.store.wallet().categories);
  readonly members = computed(() => this.store.wallet().members);
  readonly goals = computed(() => this.store.wallet().goals);

  saveGoals(values: number[]): { ok: true; message: string } | { ok: false; error: string } {
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };
    if (
      values.length !== 6 ||
      sum(values) !== 100 ||
      values.some((v) => !Number.isInteger(v) || v < 0 || v > 100)
    ) {
      return { ok: false, error: 'Distribua exatamente 100% entre as metas.' };
    }
    this.store.wallet().goals = [...values];
    this.store.commit();
    return { ok: true, message: 'Metas atualizadas.' };
  }

  saveCategory(
    values: { name: string; subs: string[] },
    existingId?: string,
  ): { ok: true; message: string } | { ok: false; error: string } {
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };
    const name = values.name.trim();
    if (!name) return { ok: false, error: 'Informe o nome da categoria.' };
    const list = this.store.wallet().categories;
    if (list.some((c) => c.id !== existingId && normalizeName(c.name) === normalizeName(name))) {
      return { ok: false, error: 'Já existe uma categoria com esse nome na carteira.' };
    }
    const subs = [...new Set(values.subs.map((s) => s.trim()).filter(Boolean))];
    const prev = existingId ? list.find((c) => c.id === existingId) : undefined;
    if (prev) Object.assign(prev, { name, subs });
    else list.push({ id: newId(), name, subs });
    this.store.commit();
    return { ok: true, message: 'Categoria salva.' };
  }

  exportLink(originHref: string): string {
    const payload = this.categories().map(({ name, subs }) => ({ name, subs }));
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    const token = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '');
    return originHref.split('#')[0] + '#categorias=' + token;
  }

  importFromLink(link: string): { ok: true; message: string } | { ok: false; error: string } {
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };
    let imported: CategoryPayloadItem[];
    try {
      const token = link.trim().split('#categorias=')[1];
      if (!token || token.length > 160000) throw new Error('invalid');
      const padded = token.replaceAll('-', '+').replaceAll('_', '/');
      const json = new TextDecoder().decode(
        Uint8Array.from(atob(padded), (ch) => ch.charCodeAt(0)),
      );
      const data = JSON.parse(json) as CategoryPayloadItem[];
      const valid = (item: CategoryPayloadItem) =>
        typeof item?.name === 'string' &&
        item.name.trim().length > 0 &&
        item.name.length <= 64 &&
        Array.isArray(item.subs) &&
        item.subs.every((s) => typeof s === 'string' && s.trim().length > 0 && s.length <= 500);
      if (!Array.isArray(data) || data.length > 500 || !data.every(valid)) throw new Error('invalid');
      imported = data;
    } catch {
      return { ok: false, error: 'Link de categorias inválido. Copie um link gerado pela demonstração.' };
    }

    const list = this.store.wallet().categories;
    let added = 0;
    for (const { name, subs } of imported) {
      const match = list.find((c) => normalizeName(c.name) === normalizeName(name));
      if (match) {
        const known = new Set(match.subs.map(normalizeName));
        for (const sub of subs) {
          const norm = normalizeName(sub);
          if (!known.has(norm)) {
            match.subs.push(sub.trim());
            known.add(norm);
          }
        }
      } else {
        list.push({ id: newId(), name: name.trim(), subs: [...new Set(subs.map((s) => s.trim()))] });
        added++;
      }
    }
    this.store.commit();
    return { ok: true, message: 'Estrutura importada · ' + added + ' novas categorias.' };
  }

  saveMember(
    values: { name: string; role: Role },
    existingId?: string,
  ): { ok: true; message: string } | { ok: false; error: string } {
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };
    const name = values.name.trim();
    if (!name) return { ok: false, error: 'Informe o nome do membro.' };
    const list = this.store.wallet().members;
    const item = existingId ? list.find((m) => m.id === existingId) : undefined;
    if (item && item.role === 'Admin') return { ok: false, error: 'Administradores não podem ser alterados aqui.' };
    if (item) Object.assign(item, { name, role: values.role });
    else list.push({ id: newId(), name, role: values.role });
    if (existingId === 'me') this.store.wallet().role = values.role;
    this.store.commit();
    return { ok: true, message: 'Membros atualizados.' };
  }

  removeMember(id: string): { ok: true; message: string } | { ok: false; error: string } {
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };
    const w = this.store.wallet();
    w.members = w.members.filter((m) => m.id !== id);
    this.store.commit();
    return { ok: true, message: 'Membro removido.' };
  }

  deleteActiveWallet(): { ok: true; message: string } | { ok: false; error: string } {
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };
    if (!this.store.removeActiveWallet()) {
      return { ok: false, error: 'Mantenha ao menos uma carteira na demonstração.' };
    }
    return { ok: true, message: 'Carteira excluída.' };
  }
}
