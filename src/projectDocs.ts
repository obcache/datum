import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defaultFoundation, foundationSummary, normalizeFoundation, ProjectFoundation } from './foundation';
import { ProjectSpec, ScaffoldFile } from './types';
import { resolveIntegrations } from './integrations';

export const generatorVersion: string = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8')).version;

export function foundationFor(spec: ProjectSpec): ProjectFoundation {
  const foundation = normalizeFoundation(spec.foundation ?? defaultFoundation('generic'));
  return { ...foundation, resolvedIntegrations: resolveIntegrations(foundation) };
}

export function foundationFiles(spec: ProjectSpec): ScaffoldFile[] {
  const foundation = foundationFor(spec);
  return [
    { path: 'docs/PROJECT_FOUNDATION.md', content: foundationDocument(spec, foundation) },
    { path: 'tools/project-mgmt/foundation.json', content: `${JSON.stringify({ schemaVersion: 2, ...foundation }, null, 2)}\n` },
    { path: 'PROJECT_FUNCTIONALITY.md', content: `# ${spec.displayName || spec.name}: Project Functionality

Status: Awaiting evaluation of the initial functional request.

## Known Intent

${spec.description}

This short seed description is not a complete feature specification. As soon as the
initial prompts establish the requested behavior, evaluate them, resolve necessary
clarifications/disambiguations and replace this starter with a precise expanded
description before substantial implementation.

## Goals And Scope

Record the intended outcomes, included capabilities and explicit exclusions.

## Users And Workflows

Describe actors, primary paths, failure cases and state transitions.

## Data And Integrations

Identify entities, ownership, external systems and retention expectations.

## Acceptance Criteria

Write observable outcomes and the validation needed to demonstrate them.

## Assumptions And Open Questions

Resolve material ambiguities; record reversible assumptions and their rationale.

## Foundation And Change History

Use docs/PROJECT_FOUNDATION.md for the chosen environment, stack, UX and delivery.
Keep this functional specification current as user requests refine the scope, and
record meaningful decisions in docs/dev-ledger.md.
` },
    { path: 'docs/developer/project-gravity.md', content: '# Scope In This Project\n\nApply the operating principles below to the selected foundation. Datum roadmap\nitems describe generator ambitions, not additional application features to build.\n\n' + bundledDoc('PROJECT_GRAVITY_AND_AMBITION.md') },
    { path: 'docs/developer/engineering-geometry.md', content: bundledDoc('ENGINEERING_GEOMETRY.md') },
    { path: 'docs/developer/workflow.md', content: bundledDoc('DEVOPS_WORKFLOW.md') },
    { path: '.vscode/settings.json', content: `${JSON.stringify({
      'terminal.integrated.cwd': '${workspaceFolder}',
      'git.openRepositoryInParentFolders': 'never'
    }, null, 2)}\n` },
    { path: '.env.example', content: '# Local bootstrap inputs only. Copy to ignored .env.local when needed.\nADMIN_BOOTSTRAP_USERNAME=\nADMIN_BOOTSTRAP_PASSWORD_B64=\n' },
    { path: 'tools/project-mgmt/stack-command.js', content: `const command = process.argv[2];\nconsole.error(command + ' is not implemented yet. Read docs/PROJECT_FOUNDATION.md, add the real stack command in package.json, and record validation in docs/dev-ledger.md.');\nprocess.exitCode = 1;\n` }
  ];
}

export function foundationDocument(spec: ProjectSpec, f: ProjectFoundation): string {
  return `# ${spec.displayName || spec.name}: Project Foundation

These selections were supplied through Datum's project builder. They define
the implementation environment. The user's feature request supplies application
functionality. Scaffolding these decisions does not implement an application or login.

${foundationSummary(f)}

${builderDecisionDocument(f)}

## Application Branding

- Display name: ${spec.displayName || spec.name}
- Tagline: ${spec.tagline || spec.description}

## Administrator Bootstrap

- Initial admin username / identity: ${f.adminUsername || 'Not applicable'}
- Credentials: ${['generate', 'password'].includes(f.adminSetup) ? 'Local .env.local only; no credential value is committed.' : 'No bootstrap password is stored.'}
- Application-managed passwords must be hashed and bootstrap enrollment disabled
  after first use. Require rotation of a supplied bootstrap password.
- External identity uses an allowlisted subject/group; do not grant admin to arbitrary SSO users.

## Delivery And Data Boundaries

Use package.json as the command surface and dist/ as the distribution boundary.
Keep mutable user data outside the installed application. Use migrations for
relational data, and test backup/restore. Shared databases live behind a trusted
server API; desktop/browser clients must not contain database credentials.
Electron implementations isolate the renderer from Node with a typed preload
bridge and validated IPC. Any settings, tray, icon and overlay decisions above
are foundation preferences; feature-specific behavior comes from the user request.

## Additional User Constraints

${f.notes ? f.notes.replace(/\r\n/g, '\n') : 'None recorded.'}

## Implementation Handoff

1. Read AGENTS.md and the startup documents before designing application behavior.
2. Evaluate the user's initial functional prompts, resolve necessary ambiguities and
   write the expanded scope, workflows and acceptance criteria in PROJECT_FUNCTIONALITY.md.
3. Implement the functional specification within this foundation. Replace the
   build/dev/package/test placeholders with real commands, preserving these names.
4. Once the source layout is settled, review package.json, manifest.json, foundation,
   planning and all docs; reconcile paths, dependencies and runtime assumptions.
5. Adapt version-sync.js/version-show.js to the real stack-specific version files,
   excluding third-party modules and libraries. Test patch/minor/major behavior.
6. Record assumptions and validation; update the handoff before context is exhausted.

## Decision Sources

The original example separated Electron/React/Vite/TypeScript, local SQLite, dense
VS Code dark styling, collapsible panels, pinnable in-page previews, custom chrome,
tray lifecycle, logo/icons and state variants from product-specific monitoring rules.
This foundation generalizes those environmental decisions. It does not seed the
example application's features or its transcript.

Selection guidance: [Electron security](https://www.electronjs.org/docs/latest/tutorial/security/),
[SQLite deployment tradeoffs](https://www.sqlite.org/whentouse.html),
[OWASP authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html).
`;
}

function bundledDoc(name: string): string {
  return readFileSync(join(__dirname, 'assets', 'docs', name), 'utf8');
}

function builderDecisionDocument(f: ProjectFoundation): string {
  if (!f.builder) return '';
  const { serverConstraints: server, advisories } = f.builder;
  const local = ['local', 'plugin'].includes(f.architecture?.applicationType ?? '');
  const decision = local ? 'not applicable; this model has no hosted service' : server.enabled
    ? 'explicitly applied to compatibility filtering; based on user declarations, not a live server probe'
    : 'not supplied; runtime/database capabilities are assumptions, not verified server facts';
  const environment = !local && server.enabled
    ? `- Declared host: ${server.hosting}; database availability: ${server.databases}.\n`
    : '';
  const warnings = advisories.map(a => `### ${a.title}\n\n${a.message}\n\n- Acknowledgment: ${a.suppressed ? 'suppressed in the builder; tradeoff still applies' : 'shown during project creation'}.\n- [Research this combination](${a.searchUrl})`).join('\n\n');
  return `## Builder Decisions And Tradeoffs\n\n- Server constraints: ${decision}.\n${environment}- Verify target deployment capabilities before release.\n\n${warnings || 'No maintenance advisories matched this configuration.'}\n`;
}
