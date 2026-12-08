import { Injectable } from '@angular/core';

export interface ApiProblem { code?: string; detail?: string; title?: string; status?: number; }

@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly base = '/api/v1/';
  private refresh?: Promise<void>;

  async csrf(): Promise<string> {
    const response = await fetch(this.url('auth/csrf'), { credentials: 'include' });
    if (response.status !== 204) throw await this.problem(response);
    const token = document.cookie.split('; ').find((part) => part.startsWith('XSRF-TOKEN='))?.slice(11);
    if (!token) throw new Error('Cookie CSRF ausente');
    return decodeURIComponent(token);
  }

  async request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
    const response = await fetch(this.url(path), { ...init, credentials: 'include' });
    if (response.status === 401 && retry && !path.startsWith('auth/')) {
      await this.refreshSession();
      return this.request<T>(path, init, false);
    }
    if (!response.ok) throw await this.problem(response);
    if (response.status === 204) return undefined as T;
    return await response.json() as T;
  }

  async write<T>(path: string, method: string, body?: unknown): Promise<T> {
    const csrf = await this.csrf();
    return this.request<T>(path, { method, headers: {
      'X-XSRF-TOKEN': csrf, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(body === undefined ? {} : { 'Idempotency-Key': crypto.randomUUID() }),
    }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  }

  async login(email: string, password: string): Promise<{ id: string; email: string }> {
    return this.write('auth/login', 'POST', { email, password });
  }
  async register(email: string, password: string): Promise<{ id: string; email: string }> {
    return this.write('auth/register', 'POST', { email, password });
  }
  async logout(): Promise<void> { await this.write('auth/logout', 'POST'); }
  async currentUser(): Promise<{ id: string; email: string }> { return this.request('auth/me'); }

  private async refreshSession(): Promise<void> {
    this.refresh ??= this.write('auth/refresh', 'POST').then(() => undefined).finally(() => { this.refresh = undefined; });
    return this.refresh;
  }
  private url(path: string): string { return new URL(path.replace(/^\//, ''), new URL(this.base, location.origin)).toString(); }
  private async problem(response: Response): Promise<ApiProblem> {
    try { return await response.json() as ApiProblem; } catch { return { status: response.status, title: response.statusText }; }
  }
}
