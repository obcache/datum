export * from '../../resources/pm/pm-sync.mjs';
import { runSyncCLI } from '../../resources/pm/pm-sync.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) process.exitCode = await runSyncCLI();
