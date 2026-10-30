import type {
  Company,
  CreateCompanyRequest,
  Guideline,
  Interaction,
  LoginResponse,
  ModelInfo,
  PaginatedResponse,
  User,
} from '../types/index.ts';

const TOKEN_KEY = 'toptal_auth_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function removeStoredToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

function formatDetail(errorData: unknown, status: number): string {
  if (typeof errorData === 'string') {
    const text = errorData.trim();
    if (!text || text.startsWith('<') || text.includes('<!DOCTYPE')) {
      return `Request failed (${status}).`;
    }
    return text.length > 400 ? `${text.slice(0, 400)}…` : text;
  }

  if (typeof errorData === 'object' && errorData !== null && 'detail' in errorData) {
    const detail = (errorData as { detail: unknown }).detail;
    if (typeof detail === 'string' && detail.trim()) {
      return detail;
    }
    if (Array.isArray(detail)) {
      const parts = detail
        .map((item) => {
          if (typeof item === 'string') return item;
          if (item && typeof item === 'object' && 'msg' in item) {
            const msg = String((item as { msg: unknown }).msg);
            const locRaw = (item as { loc?: unknown }).loc;
            const loc = Array.isArray(locRaw)
              ? locRaw.filter((part) => part !== 'body' && part !== 'query').join('.')
              : '';
            return loc ? `${loc}: ${msg}` : msg;
          }
          return '';
        })
        .filter(Boolean);
      if (parts.length > 0) return parts.join('; ');
    }
  }

  return `Request failed (${status}).`;
}

async function readError(response: Response): Promise<{ message: string; data: unknown }> {
  let data: unknown;
  const contentType = response.headers.get('content-type') || '';
  try {
    if (contentType.includes('application/json')) {
      data = await response.json();
    } else {
      data = await response.text();
    }
  } catch {
    data = null;
  }
  return { message: formatDetail(data, response.status), data };
}

/**
 * Base fetch wrapper with Bearer token injection and 401 interceptor.
 * Login (skipAuth) keeps the caller on the form and surfaces the server detail.
 * Any other 401 clears the stored token and sends the browser to /login.
 */
async function apiFetch<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { skipAuth, headers: customHeaders, ...fetchOptions } = options;
  const token = getStoredToken();

  const headers = new Headers(customHeaders);
  if (!skipAuth && token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (!(fetchOptions.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const url = endpoint.startsWith('/') ? endpoint : `/api/${endpoint}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...fetchOptions,
      headers,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to reach the API.';
    throw new ApiError(
      message === 'Failed to fetch' ? 'Unable to reach the API.' : message,
      0,
    );
  }

  if (response.status === 401) {
    const parsed = await readError(response);
    if (!skipAuth) {
      removeStoredToken();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    throw new ApiError(parsed.message || 'Unauthorized', 401, parsed.data);
  }

  if (!response.ok) {
    const parsed = await readError(response);
    throw new ApiError(parsed.message, response.status, parsed.data);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return (await response.json()) as T;
}

export function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError && err.message) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

function normalizeCitations(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item == null) return '';
      if (typeof item === 'object') {
        const record = item as Record<string, unknown>;
        if (typeof record.text === 'string') return record.text;
        if (typeof record.excerpt === 'string') return record.excerpt;
        if (typeof record.section === 'string') return record.section;
        return JSON.stringify(item);
      }
      return String(item);
    })
    .filter((item) => item.length > 0);
}

export function normalizeInteraction(raw: Interaction): Interaction {
  const needs = raw.needs_escalation ?? raw.requires_escalation ?? false;
  const requires = raw.requires_escalation ?? raw.needs_escalation ?? false;
  return {
    ...raw,
    citations: normalizeCitations(raw.citations),
    needs_escalation: Boolean(needs),
    requires_escalation: Boolean(requires),
    model_name: typeof raw.model_name === 'string' ? raw.model_name : '',
    latency_ms: typeof raw.latency_ms === 'number' ? raw.latency_ms : 0,
  };
}

/** List rows from GET /api/interactions already include the full interaction body. */
export function isInteractionComplete(item: Interaction): boolean {
  return (
    typeof item.customer_message === 'string' &&
    typeof item.recommended_response === 'string' &&
    typeof item.internal_guidance === 'string' &&
    typeof item.model_name === 'string' &&
    item.model_name.length > 0 &&
    Array.isArray(item.citations) &&
    typeof item.latency_ms === 'number' &&
    typeof item.created_at === 'string'
  );
}

async function uploadGuideline(companyId: string | number, file: File): Promise<Guideline> {
  const formData = new FormData();
  formData.append('file', file);
  return apiFetch<Guideline>(`/api/companies/${companyId}/guidelines`, {
    method: 'POST',
    body: formData,
  });
}

export interface HealthStatus {
  status: string;
  project: string;
  gemini_model: string;
  use_mock_llm: boolean;
  mock_mode: boolean;
  provider?: 'mock' | 'gemini' | 'openrouter' | string;
}

export const api = {
  health: {
    async get(): Promise<HealthStatus> {
      return apiFetch<HealthStatus>('/health');
    },
  },

  auth: {
    /**
     * OAuth2 password form. The username field is the email.
     * Returns { access_token, token_type, user }.
     */
    async login(email: string, password: string): Promise<LoginResponse> {
      const body = new URLSearchParams({ username: email, password });
      const res = await apiFetch<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: body.toString(),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        skipAuth: true,
      });

      const token = res?.access_token;
      if (typeof token !== 'string' || token.trim() === '') {
        throw new ApiError('Login failed: the server did not return an access token.', 502, res);
      }

      setStoredToken(token);

      if (!res.user?.email) {
        try {
          const user = await apiFetch<User>('/api/auth/me');
          return { ...res, access_token: token, token_type: res.token_type || 'bearer', user };
        } catch (err) {
          removeStoredToken();
          throw err;
        }
      }

      return { ...res, access_token: token, token_type: res.token_type || 'bearer' };
    },

    async me(): Promise<User> {
      return apiFetch<User>('/api/auth/me');
    },

    logout(): void {
      removeStoredToken();
    },
  },

  companies: {
    async list(): Promise<Company[]> {
      const data = await apiFetch<Company[]>('/api/companies');
      if (!Array.isArray(data)) {
        throw new ApiError('Unexpected companies response from the server.', 500, data);
      }
      return data;
    },

    async get(id: string | number): Promise<Company> {
      return apiFetch<Company>(`/api/companies/${id}`);
    },

    async create(data: CreateCompanyRequest, initialFile?: File): Promise<Company> {
      const created = await apiFetch<Company>('/api/companies', {
        method: 'POST',
        body: JSON.stringify({
          name: data.name,
          description: data.description ?? null,
        }),
      });

      if (initialFile && created?.id != null && !created.active_guideline) {
        try {
          await uploadGuideline(created.id, initialFile);
        } catch (err) {
          const detail = getErrorMessage(err, 'Guideline upload failed.');
          throw new ApiError(
            `Company was created, but the guideline upload failed: ${detail}`,
            err instanceof ApiError ? err.status : 0,
            err instanceof ApiError ? err.data : undefined,
          );
        }
        return api.companies.get(created.id);
      }

      return created;
    },

    async uploadGuideline(companyId: string | number, file: File): Promise<Guideline> {
      return uploadGuideline(companyId, file);
    },

    async getGuidelines(companyId: string | number): Promise<Guideline[]> {
      const data = await apiFetch<Guideline[]>(`/api/companies/${companyId}/guidelines`);
      if (!Array.isArray(data)) {
        throw new ApiError('Unexpected guidelines response from the server.', 500, data);
      }
      return data;
    },
  },

  chat: {
    async send(
      companyId: string | number,
      customerMessage: string,
      model?: string,
    ): Promise<Interaction> {
      const interaction = await apiFetch<Interaction>(`/api/companies/${companyId}/chat`, {
        method: 'POST',
        body: JSON.stringify({
          customer_message: customerMessage,
          ...(model ? { model } : {}),
        }),
      });
      return normalizeInteraction(interaction);
    },
  },

  models: {
    async list(): Promise<ModelInfo[]> {
      const data = await apiFetch<ModelInfo[]>('/api/models');
      if (!Array.isArray(data)) {
        throw new ApiError('Unexpected models response from the server.', 500, data);
      }
      return data;
    },
  },

  interactions: {
    async list(params: {
      company_id?: string | number;
      q?: string;
      page?: number;
      page_size?: number;
    }): Promise<PaginatedResponse<Interaction>> {
      const page = params.page || 1;
      const pageSize = params.page_size || 20;

      const queryParams = new URLSearchParams();
      if (params.company_id) queryParams.set('company_id', String(params.company_id));
      if (params.q) queryParams.set('q', params.q);
      queryParams.set('page', String(page));
      queryParams.set('page_size', String(pageSize));

      const data = await apiFetch<PaginatedResponse<Interaction>>(
        `/api/interactions?${queryParams.toString()}`,
      );

      if (!data || !Array.isArray(data.items)) {
        throw new ApiError('Unexpected interactions response from the server.', 500, data);
      }

      return {
        items: data.items.map((item) => normalizeInteraction(item)),
        total: typeof data.total === 'number' ? data.total : data.items.length,
        page: typeof data.page === 'number' ? data.page : page,
        page_size: typeof data.page_size === 'number' ? data.page_size : pageSize,
      };
    },

    async get(id: string | number): Promise<Interaction> {
      const interaction = await apiFetch<Interaction>(`/api/interactions/${id}`);
      return normalizeInteraction(interaction);
    },
  },
};
