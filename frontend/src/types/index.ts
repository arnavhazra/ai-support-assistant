export interface User {
  id: number | string;
  email: string;
  created_at?: string;
}

/** Active guideline embedded on company list and detail payloads. */
export interface GuidelineSummary {
  id: number | string;
  version: number;
  filename: string;
  content_type?: string;
  char_count?: number;
  created_at?: string;
}

export interface Company {
  id: number | string;
  name: string;
  description?: string | null;
  created_at?: string;
  active_guideline?: GuidelineSummary | null;
  conversation_count?: number;
  guidelines?: GuidelineSummary[];
}

export interface Guideline {
  id: number | string;
  company_id: number | string;
  version: number;
  filename: string;
  content_type?: string;
  content?: string;
  char_count?: number;
  sha256_hash?: string;
  created_at: string;
}

export interface Interaction {
  id: number | string;
  company_id: number | string;
  user_id?: number | string | null;
  guideline_id?: number | string | null;
  customer_message: string;
  recommended_response: string;
  internal_guidance: string;
  citations: string[];
  needs_escalation?: boolean;
  requires_escalation?: boolean;
  model_name: string;
  latency_ms: number;
  created_at: string;
  /** Present only if a payload includes them. The chat API sends guideline_id. */
  company_name?: string;
  guideline_version?: number | null;
  guideline_filename?: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user?: User;
}

export interface ModelInfo {
  id: string;
  name: string;
  provider: string;
  description: string;
  is_available: boolean;
  is_default: boolean;
}

export interface ChatRequest {
  customer_message: string;
  model?: string;
}

export interface CreateCompanyRequest {
  name: string;
  description?: string;
}
