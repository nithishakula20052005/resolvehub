export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  error?: string;
  details?: Array<{ field: string; message: string }>;
  requiresConfirmation?: boolean;
  workloadWarning?: string | null;
  data?: T;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export class ResolveHubApiError extends Error {
  status: number;
  payload: ApiResponse;

  constructor(message: string, status: number, payload: ApiResponse) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

export class ResolveHubClient {
  private baseUrl: string;
  private apiKey?: string;

  constructor(baseUrl?: string, apiKey?: string) {
    this.baseUrl = (
      baseUrl ||
      process.env.RESOLVEHUB_API_URL ||
      'http://localhost:5000'
    ).replace(/\/$/, '');
    this.apiKey = apiKey || process.env.RESOLVEHUB_API_KEY || undefined;
  }

  async request<T = unknown>(
    method: string,
    path: string,
    options: { body?: unknown; query?: Record<string, string | number | boolean | undefined> } = {}
  ): Promise<ApiResponse<T>> {
    const url = new URL(`${this.baseUrl}${path}`);
    if (options.query) {
      for (const [key, val] of Object.entries(options.query)) {
        if (val !== undefined && val !== '') {
          url.searchParams.set(key, String(val));
        }
      }
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.apiKey) {
      headers['x-api-key'] = this.apiKey;
    }

    let res: Response;
    try {
      res = await fetch(url.toString(), {
        method,
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });
    } catch (err) {
      if (method.toUpperCase() === 'GET') {
        await new Promise((r) => setTimeout(r, 1500));
        try {
          res = await fetch(url.toString(), { method, headers });
        } catch (retryErr) {
          const msg = retryErr instanceof Error ? retryErr.message : String(retryErr);
          throw new ResolveHubApiError(
            `Unable to reach ResolveHub Backend API at ${this.baseUrl} (${msg}). Verify RESOLVEHUB_API_URL is set and the backend is awake.`,
            503,
            { success: false, error: msg }
          );
        }
      } else {
        const msg = err instanceof Error ? err.message : String(err);
        throw new ResolveHubApiError(
          `Unable to reach ResolveHub Backend API at ${this.baseUrl} (${msg}). Verify RESOLVEHUB_API_URL is set and the backend is awake.`,
          503,
          { success: false, error: msg }
        );
      }
    }

    const data = (await res.json()) as ApiResponse<T>;
    if (!res.ok) {
      const detailMsg = data.details?.length
        ? ` (${data.details.map((d) => `${d.field}: ${d.message}`).join('; ')})`
        : '';
      throw new ResolveHubApiError(
        `${data.error || `HTTP ${res.status}`}${detailMsg}`,
        res.status,
        data
      );
    }

    return data;
  }
}
