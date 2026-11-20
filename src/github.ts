import * as https from 'node:https';
import { CreatedRepository, GitHubUser, ProjectSpec } from './types';

interface GitHubErrorBody {
  message?: string;
  documentation_url?: string;
  errors?: unknown[];
}

interface GitHubResponse {
  statusCode: number;
  body: string;
  requestId?: string;
}

export class GitHubClient {
  public constructor(private readonly token: string) {}

  public async getCurrentUser(): Promise<GitHubUser> {
    return this.request<GitHubUser>('GET', '/user');
  }

  public async assertRepositoryAvailable(owner: string, repo: string): Promise<void> {
    const path = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    const response = await this.requestRaw('GET', path);
    if (response.statusCode === 404) {
      return;
    }
    if (response.statusCode >= 200 && response.statusCode < 300) {
      throw new Error(`Repository already exists: ${owner}/${repo}`);
    }
    throw new Error(`Could not verify repository availability: ${formatGitHubError(response, 'GET', path)}`);
  }

  public async createRepository(spec: ProjectSpec): Promise<CreatedRepository> {
    const response = await this.request<{
      html_url: string;
      clone_url: string;
      full_name: string;
    }>('POST', '/user/repos', {
      name: spec.name,
      // GitHub's short repository description cannot carry pasted line/control
      // characters. Preserve the original project text everywhere else.
      description: spec.description.replace(/[\s\x00-\x1f\x7f-\x9f]+/g, ' ').trim(),
      private: spec.isPrivate,
      auto_init: false
    });

    return {
      htmlUrl: response.html_url,
      cloneUrl: response.clone_url,
      fullName: response.full_name
    };
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await this.requestRaw(method, path, body);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw new Error(formatGitHubError(response, method, path));
    }
    return JSON.parse(response.body || '{}') as T;
  }

  private requestRaw(method: string, path: string, body?: unknown): Promise<GitHubResponse> {
    const payload = body === undefined ? undefined : JSON.stringify(body);

    return new Promise((resolve, reject) => {
      const request = https.request(
        {
          hostname: 'api.github.com',
          path,
          method,
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${this.token}`,
            'Content-Type': 'application/json',
            'Content-Length': payload ? Buffer.byteLength(payload) : 0,
            'User-Agent': 'datum-vscode-extension',
            'X-GitHub-Api-Version': '2022-11-28'
          }
        },
        response => {
          const chunks: Buffer[] = [];
          response.on('data', chunk => chunks.push(Buffer.from(chunk)));
          response.on('end', () => {
            const responseBody = Buffer.concat(chunks).toString('utf8');
            const statusCode = response.statusCode ?? 0;
            const requestId = response.headers['x-github-request-id'];
            resolve({ statusCode, body: responseBody, requestId: Array.isArray(requestId) ? requestId.join(', ') : requestId });
          });
        }
      );

      request.on('error', reject);
      request.setTimeout(30_000, () => request.destroy(new Error('GitHub request timed out.')));
      if (payload) {
        request.write(payload);
      }
      request.end();
    });
  }
}

function formatGitHubError(response: GitHubResponse, method: string, path: string): string {
  const text = (value: unknown): string => typeof value === 'string' ? value.replace(/[\x00-\x1f\x7f-\x9f]+/g, ' ').trim().slice(0, 1000) : '';
  let message = text(response.body) || 'GitHub request failed.';
  try {
    const parsed = JSON.parse(response.body) as GitHubErrorBody | null;
    const details = Array.isArray(parsed?.errors) ? parsed.errors.slice(0, 10).map(error => {
      if (typeof error === 'string') return text(error);
      if (!error || typeof error !== 'object') return '';
      const detail = error as Record<string, unknown>;
      const field = [text(detail.resource), text(detail.field)].filter(Boolean).join('.');
      const reason = text(detail.message) || text(detail.code);
      return [field, reason].filter(Boolean).join(': ');
    }).filter(Boolean) : [];
    message = [text(parsed?.message) || message, ...details].join(' ');
    if (text(parsed?.documentation_url)) message += ` (${text(parsed?.documentation_url)})`;
  } catch { /* Keep plain-text HTTP errors actionable, too. */ }
  const request = text(response.requestId);
  return `GitHub ${method} ${path} failed (HTTP ${response.statusCode}): ${message}${request ? ` [Request ID: ${request}]` : ''}`;
}
