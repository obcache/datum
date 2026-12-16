// Implement the API described in docs/developer/pm-contract.*. Keep credentials
// in the Authorization header, refuse redirects, preserve stable IDs and conflicts.
// Return { projectId, tasks } after success; dryRun must never mutate the service.
export async function sync({ config, manifest, assets, dryRun }) {
  throw new Error('Custom PM adapter is not implemented. Read the copied contract and implement tools/integrations/pm-custom.mjs; pending work is retained.');
}
