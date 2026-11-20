import { BuilderState } from '../builder';
import { easyCategories, easyPresetOptions, matchingEasyPreset } from '../easyMode';
import { escape } from './html';

export function easyView(state: BuilderState): string {
  const selected = matchingEasyPreset(state);
  const choices = easyPresetOptions(state);
  return `<section id="presets"><h2>Stack presets</h2>${!selected ? '<p class="retained-config" role="status">Custom configuration retained</p>' : ''}
    ${easyCategories.map(category => `<fieldset class="preset-category"><legend>${category.label}</legend><div class="preset-grid">${choices.filter(c => c.preset.category === category.id).map(({ preset, conflicts }) => `<label class="preset-tile ${conflicts.length ? 'unavailable' : ''}" title="${escape(conflicts.join(' ') || preset.summary)}">
      <input type="radio" name="easy-preset" id="easy-${preset.id}" value="${preset.id}" ${selected?.id === preset.id ? 'checked' : ''} ${conflicts.length ? 'disabled' : ''}>
      <span class="preset-copy"><strong>${escape(preset.label)}</strong><span>${escape(preset.summary)}</span>${conflicts.length ? `<span class="preset-conflict">${escape(conflicts[0])}</span>` : ''}</span>
    </label>`).join('')}</div></fieldset>`).join('')}
  </section>`;
}
