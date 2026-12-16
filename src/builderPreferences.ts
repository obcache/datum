import { BuilderState, parseBuilder } from './builder';

export const builderDraftKey = 'datum.builderDraft.v1';
export const builderLayoutKey = 'datum.builderLayout.v1';

export interface BuilderDraft {
  document: BuilderState;
  activeSection: string;
  mode: 'easy' | 'custom';
  reviewWidth: number;
  reviewCollapsed: boolean;
  serverExpanded: boolean;
}

export function parseDraft(value: unknown): BuilderDraft {
  if (!value || typeof value !== 'object') throw new Error('Invalid builder draft.');
  const raw = value as Record<string, unknown>;
  const sections = ['presets', 'project', 'application', 'server', 'components', 'ux', 'access', 'delivery', 'pm', 'review'];
  return {
    document: parseBuilder(raw.document),
    activeSection: typeof raw.activeSection === 'string' && sections.includes(raw.activeSection) ? raw.activeSection : 'project',
    mode: raw.mode === 'easy' ? 'easy' : 'custom',
    reviewWidth: typeof raw.reviewWidth === 'number' && Number.isFinite(raw.reviewWidth) ? Math.max(240, Math.min(480, raw.reviewWidth)) : 292,
    reviewCollapsed: raw.reviewCollapsed === true,
    serverExpanded: raw.serverExpanded === true
  };
}
