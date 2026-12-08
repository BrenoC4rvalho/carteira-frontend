import { Injectable, computed, inject } from '@angular/core';
import { ApiClient } from '../../core/api-client.service';
import { GOAL_CODES, strongEtag, translateApiError } from '../../core/api-mappers';
import { DemoModeService } from '../../core/demo-mode.service';
import { newId, sum } from '../../core/format';
import { Role } from '../../core/models';
import { WalletStore } from '../../core/wallet.store';

const normalizeName = (name: string): string =>
  name.normalize('NFC').trim().toLocaleLowerCase('pt-BR');

export interface CategoryPayloadItem {
  name: string;
  subs: string[];
}

export interface SubcategoryEditRow {
  subId?: string;
  value: string;
}

export type SettingsResult = { ok: true; message: string } | { ok: false; error: string };

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly store = inject(WalletStore);
  private readonly demo = inject(DemoModeService);
  private readonly api = inject(ApiClient);

  readonly wallet = this.store.wallet;
  readonly isAdmin = this.store.isAdmin;
  readonly categories = computed(() => this.store.wallet().categories);
  readonly members = computed(() => this.store.wallet().members);
  readonly goals = computed(() => this.store.wallet().goals);

  async createNewWallet(name: string): Promise<SettingsResult> {
    const trimmed = name.trim();
    if (!trimmed) return { ok: false, error: 'Informe o nome da carteira.' };
    if (this.demo.isDemo()) {
      return { ok: false, error: 'Disponível apenas no modo integrado.' };
    }
    try {
      const created = await this.api.createWallet(trimmed, 'America/Sao_Paulo');
      try {
        sessionStorage.setItem('orbita-active-wallet-id', created.data.id);
      } catch {
        /* ignorado */
      }
      await this.store.reloadWalletListAndActive();
      return { ok: true, message: 'Carteira criada.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível criar a carteira.') };
    }
  }

  async renameActiveWallet(name: string): Promise<SettingsResult> {
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };
    const trimmed = name.trim();
    if (!trimmed) return { ok: false, error: 'Informe o nome da carteira.' };
    if (this.demo.isDemo()) {
      this.store.wallet().name = trimmed;
      this.store.commit();
      return { ok: true, message: 'Carteira atualizada.' };
    }
    const wallet = this.wallet();
    if (!wallet.id) return { ok: false, error: 'Carteira não carregada.' };
    try {
      const current = await this.api.getWallet(wallet.id);
      await this.api.renameWallet(
        wallet.id,
        trimmed,
        strongEtag(current.etag, current.data.version),
      );
      await this.store.reloadWalletListAndActive();
      return { ok: true, message: 'Carteira atualizada.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível renomear a carteira.') };
    }
  }

  async saveGoals(values: number[]): Promise<SettingsResult> {
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };
    if (
      values.length !== 6 ||
      sum(values) !== 100 ||
      values.some((v) => !Number.isInteger(v) || v < 0 || v > 100)
    ) {
      return { ok: false, error: 'Distribua exatamente 100% entre as metas.' };
    }

    if (this.demo.isDemo()) {
      this.store.wallet().goals = [...values];
      this.store.commit();
      return { ok: true, message: 'Metas atualizadas.' };
    }

    const wallet = this.wallet();
    if (!wallet.id) return { ok: false, error: 'Carteira não carregada.' };
    try {
      const current = await this.api.getBudgetTargets(wallet.id);
      const targets = GOAL_CODES.map((code, idx) => ({
        code,
        percentage: values[idx].toFixed(2),
      }));
      await this.api.replaceBudgetTargets(
        wallet.id,
        targets,
        strongEtag(current.etag, current.data.version),
      );
      await this.store.refreshActiveWallet();
      return { ok: true, message: 'Metas atualizadas.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível salvar as metas.') };
    }
  }

  async saveCategory(
    values: { name: string; subs: string[]; subEdits?: SubcategoryEditRow[] },
    existingId?: string,
  ): Promise<SettingsResult> {
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };
    const name = values.name.trim();
    if (!name) return { ok: false, error: 'Informe o nome da categoria.' };
    const list = this.store.wallet().categories;
    if (list.some((c) => c.id !== existingId && normalizeName(c.name) === normalizeName(name))) {
      return { ok: false, error: 'Já existe uma categoria com esse nome na carteira.' };
    }

    if (this.demo.isDemo()) {
      const subs = [...new Set(values.subs.map((s) => s.trim()).filter(Boolean))];
      const prev = existingId ? list.find((c) => c.id === existingId) : undefined;
      if (prev) Object.assign(prev, { name, subs });
      else list.push({ id: newId(), name, subs });
      this.store.commit();
      return { ok: true, message: 'Categoria salva.' };
    }

    const wallet = this.wallet();
    if (!wallet.id) return { ok: false, error: 'Carteira não carregada.' };

    const rawEdits: SubcategoryEditRow[] =
      values.subEdits ?? values.subs.map((value) => ({ value }));
    const cleanedEdits: SubcategoryEditRow[] = [];
    const seenSubNames = new Set<string>();
    for (const row of rawEdits) {
      const trimmed = row.value.trim();
      if (!trimmed) continue;
      const norm = normalizeName(trimmed);
      if (seenSubNames.has(norm)) continue;
      seenSubNames.add(norm);
      cleanedEdits.push({ subId: row.subId, value: trimmed });
    }

    try {
      if (!existingId) {
        const createdCat = await this.api.createCategory(wallet.id, name);
        for (const sub of cleanedEdits) {
          await this.api.createSubcategory(wallet.id, createdCat.data.id, sub.value);
        }
      } else {
        const prev = list.find((c) => c.id === existingId);
        if (prev && prev.name !== name) {
          await this.api.renameCategory(
            wallet.id,
            existingId,
            name,
            prev.etag ?? strongEtag(null, prev.version),
          );
        }
        const existingSubs = prev?.subItems ?? [];
        const retainedIds = new Set(
          cleanedEdits.map((e) => e.subId).filter((id): id is string => !!id),
        );

        for (const oldSub of existingSubs) {
          if (!retainedIds.has(oldSub.id)) {
            await this.api.archiveSubcategory(
              wallet.id,
              existingId,
              oldSub.id,
              oldSub.etag ?? strongEtag(null, oldSub.version),
            );
          }
        }
        for (const edit of cleanedEdits) {
          if (edit.subId) {
            const oldSub = existingSubs.find((s) => s.id === edit.subId);
            if (oldSub && oldSub.name !== edit.value) {
              await this.api.renameSubcategory(
                wallet.id,
                existingId,
                oldSub.id,
                edit.value,
                oldSub.etag ?? strongEtag(null, oldSub.version),
              );
            }
          } else {
            await this.api.createSubcategory(wallet.id, existingId, edit.value);
          }
        }
      }

      await this.store.refreshActiveWallet();
      return { ok: true, message: 'Categoria salva.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível salvar a categoria.') };
    }
  }

  exportLinkDemo(originHref: string): string {
    const payload = this.categories().map(({ name, subs }) => ({ name, subs }));
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    const token = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '');
    return originHref.split('#')[0] + '#categorias=' + token;
  }

  async createExportLink(
    originHref: string,
  ): Promise<{ ok: true; link: string; exportId?: string } | { ok: false; error: string }> {
    if (this.demo.isDemo()) {
      return { ok: true, link: this.exportLinkDemo(originHref) };
    }
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };
    const wallet = this.wallet();
    if (!wallet.id) return { ok: false, error: 'Carteira não carregada.' };
    const categoryIds = this.categories().map((c) => c.id);
    if (!categoryIds.length) {
      return { ok: false, error: 'Cadastre ao menos uma categoria ativa antes de exportar.' };
    }
    try {
      const exp = await this.api.createCategoryExport(wallet.id, categoryIds, 7);
      const base = originHref.split('#')[0];
      return {
        ok: true,
        link: `${base}#categorias=${encodeURIComponent(exp.token)}`,
        exportId: exp.id,
      };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível gerar o link de exportação.') };
    }
  }

  async revokeExportLink(exportId: string): Promise<SettingsResult> {
    const wallet = this.wallet();
    if (!wallet.id) return { ok: false, error: 'Carteira não carregada.' };
    try {
      await this.api.revokeCategoryExport(wallet.id, exportId);
      return { ok: true, message: 'Link de exportação revogado.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível revogar o link.') };
    }
  }

  async importFromLink(link: string, idempotencyKey?: string): Promise<SettingsResult> {
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };

    if (this.demo.isDemo()) {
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

    const wallet = this.wallet();
    if (!wallet.id) return { ok: false, error: 'Carteira não carregada.' };

    const token = this.extractExportToken(link);
    if (!token || token.length < 20) {
      return {
        ok: false,
        error: 'Link de categorias inválido. Cole um link válido gerado pela exportação.',
      };
    }

    try {
      const res = await this.api.importCategories(wallet.id, token, idempotencyKey ?? newId());
      await this.store.refreshActiveWallet();
      return {
        ok: true,
        message: 'Estrutura importada · ' + res.created.length + ' novas categorias.',
      };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível importar as categorias.') };
    }
  }

  private extractExportToken(rawInput: string): string {
    const trimmed = rawInput.trim();
    if (!trimmed) return '';
    if (trimmed.includes('#categorias=')) {
      return decodeURIComponent(trimmed.split('#categorias=')[1]?.split('&')[0] ?? '');
    }
    if (trimmed.includes('#token=')) {
      return decodeURIComponent(trimmed.split('#token=')[1]?.split('&')[0] ?? '');
    }
    if (!trimmed.includes('://') && !trimmed.includes('/')) {
      return trimmed;
    }
    return '';
  }

  async saveMember(
    values: { name: string; email?: string; role: Role },
    existingId?: string,
  ): Promise<SettingsResult> {
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };

    if (this.demo.isDemo()) {
      const name = values.name.trim();
      if (!name) return { ok: false, error: 'Informe o nome do membro.' };
      const list = this.store.wallet().members;
      const item = existingId ? list.find((m) => m.id === existingId) : undefined;
      if (item && item.role === 'Admin') {
        return { ok: false, error: 'Administradores não podem ser alterados aqui.' };
      }
      if (item) Object.assign(item, { name, role: values.role });
      else list.push({ id: newId(), name, role: values.role });
      if (existingId === 'me') this.store.wallet().role = values.role;
      this.store.commit();
      return { ok: true, message: 'Membros atualizados.' };
    }

    if (existingId) {
      return {
        ok: false,
        error: 'A API não permite alterar nome ou papel de membros existentes.',
      };
    }
    if (values.role === 'Admin') {
      return {
        ok: false,
        error: 'A API permite adicionar participantes apenas com papel de Membro.',
      };
    }

    const email = (values.email ?? values.name).trim();
    if (!email || !email.includes('@')) {
      return { ok: false, error: 'Informe um e-mail válido de usuário cadastrado.' };
    }

    const wallet = this.wallet();
    if (!wallet.id) return { ok: false, error: 'Carteira não carregada.' };
    try {
      const wMeta = await this.api.getWallet(wallet.id);
      await this.api.addWalletMember(
        wallet.id,
        email,
        strongEtag(wMeta.etag, wMeta.data.version),
      );
      await this.store.refreshActiveWallet();
      return { ok: true, message: 'Membros atualizados.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível adicionar o membro.') };
    }
  }

  async removeMember(id: string): Promise<SettingsResult> {
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };
    if (this.demo.isDemo()) {
      const w = this.store.wallet();
      w.members = w.members.filter((m) => m.id !== id);
      this.store.commit();
      return { ok: true, message: 'Membro removido.' };
    }

    const wallet = this.wallet();
    if (!wallet.id) return { ok: false, error: 'Carteira não carregada.' };
    try {
      const wMeta = await this.api.getWallet(wallet.id);
      await this.api.removeWalletMember(
        wallet.id,
        id,
        strongEtag(wMeta.etag, wMeta.data.version),
      );
      await this.store.refreshActiveWallet();
      return { ok: true, message: 'Membro removido.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível remover o membro.') };
    }
  }

  async deleteActiveWallet(): Promise<SettingsResult> {
    if (!this.isAdmin()) return { ok: false, error: 'Ação disponível para administradores.' };
    if (this.demo.isDemo()) {
      if (!this.store.removeActiveWallet()) {
        return { ok: false, error: 'Mantenha ao menos uma carteira na demonstração.' };
      }
      return { ok: true, message: 'Carteira excluída.' };
    }

    const wallet = this.wallet();
    if (!wallet.id) return { ok: false, error: 'Carteira não carregada.' };
    try {
      const wMeta = await this.api.getWallet(wallet.id);
      await this.api.archiveWallet(wallet.id, strongEtag(wMeta.etag, wMeta.data.version));
      try {
        sessionStorage.removeItem('orbita-active-wallet-id');
      } catch {
        /* ignorado */
      }
      await this.store.reloadWalletListAndActive();
      return { ok: true, message: 'Carteira excluída.' };
    } catch (err) {
      return { ok: false, error: translateApiError(err, 'Não foi possível arquivar a carteira.') };
    }
  }
}
