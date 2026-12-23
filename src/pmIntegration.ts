export type PMProvider = 'none' | 'parallax' | 'custom';
export interface PMIntegration {
  provider: PMProvider;
  apiUrl: string;
  contract?: { name: string; content: string };
}
export const noPM = (): PMIntegration => ({ provider: 'none', apiUrl: '' });
export function parsePM(value: unknown): PMIntegration {
  if (value === undefined) return noPM();
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid PM integration.');
  const raw = value as Record<string, unknown>;
  if (!['none', 'parallax', 'custom'].includes(String(raw.provider))) throw new Error('Unknown PM integration.');
  if (typeof raw.apiUrl !== 'string' || raw.apiUrl.length > 2000 || raw.apiUrl.includes('\0')) throw new Error('Invalid PM API URL.');
  let contract: PMIntegration['contract'];
  if (raw.contract !== undefined) {
    const doc = raw.contract as Record<string, unknown>;
    if (!doc || typeof doc.name !== 'string' || doc.name.length > 100 || /[\\/\x00-\x1f]/.test(doc.name) || !/\.(md|txt|json|ya?ml)$/i.test(doc.name) || typeof doc.content !== 'string' || doc.content.length > 200000 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(doc.content)) throw new Error('Invalid PM contract document (maximum 200,000 characters).');
    contract = { name: doc.name, content: doc.content };
  }
  return { provider: raw.provider as PMProvider, apiUrl: raw.apiUrl, ...(raw.provider === 'custom' && contract ? { contract } : {}) };
}
export function pmErrors(pm: PMIntegration): string[] {
  if (pm.provider === 'none') return [];
  const errors: string[] = [];
  if (/[\x00-\x20\x7f]/.test(pm.apiUrl)) errors.push('Remove whitespace/control characters from the PM API URL.');
  try {
    const url = new URL(pm.apiUrl);
    if (url.username || url.password || url.hash || [...url.searchParams.keys()].some(key => /token|key|password|secret|authorization/i.test(key)) || (pm.provider === 'parallax' && ([...url.searchParams.keys()].some(key => key !== 'route') || (url.searchParams.has('route') && url.searchParams.get('route') !== 'api-v1')))) errors.push('Keep credentials, fragments and resource query parameters out of the PM URL.');
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) errors.push('Use HTTPS for PM integration (HTTP is allowed on loopback only).');
  } catch { errors.push('Enter an absolute PM API or portal URL.'); }
  if (pm.provider === 'custom' && !pm.contract) errors.push('Select the Custom PM contract document.');
  return errors;
}
export function parallaxApiURL(value: string): string {
  const url = new URL(value.trim());
  let pathname = url.pathname.replace(/\/+$/, '').replace(/(?:\/api\/index\.php){2,}$/i, '/api/index.php');
  if (/\/api\/index\.php$/i.test(pathname)) pathname = pathname.replace(/\/api\/index\.php$/i, '/api/index.php');
  else if (/\/api$/i.test(pathname)) pathname = pathname.replace(/\/api$/i, '/api/index.php');
  else {
    if (/\.(?:php|html?|json|aspx?)$/i.test(pathname)) throw new Error('Use the portal base URL or its full /api/index.php API URL.');
    pathname += '/api/index.php';
  }
  url.pathname = pathname;
  const errors = pmErrors({ provider: 'parallax', apiUrl: url.toString() });
  if (errors.length) throw new Error(errors.join(' '));
  url.searchParams.set('route', 'api-v1');
  return url.toString();
}
export function validatePMCredentials(pm: PMIntegration, apiKey?: string): void {
  if (pm.provider === 'none') return;
  const errors = pmErrors(pm);
  if (errors.length) throw new Error(errors.join(' '));
  if (typeof apiKey !== 'string' || !apiKey || apiKey.length > 4096 || /[\x00-\x20\x7f]/.test(apiKey)) throw new Error('Enter a valid PM API key without whitespace.');
  if (pm.apiUrl.includes(apiKey)) throw new Error('Keep credentials out of the PM API URL.');
  if (pm.contract?.content.includes(apiKey)) throw new Error('The PM API key appears in the contract document. Remove credentials before creating the project.');
}
