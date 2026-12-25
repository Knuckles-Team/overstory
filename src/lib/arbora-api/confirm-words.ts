/** What a change does, in the person's words (OVERSTORY-API-R011.7). */

type Params = Record<string, unknown>
type Words = string | ((params: Params) => string)

function text(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
}

const GRAPH_EDIT = 'It changes the graph that everybody in your organisation works with.'

/** One entry for each operation that the page sends to change something. */
export const CHANGE_WORDS: Readonly<Partial<Record<string, Words>>> = {
  'access.elevation.approve': 'Give this person the additional access for the stated time.',
  'approvals.decide': 'Approve or refuse the request you read.',
  'access.elevation.request': 'Ask for additional access for a limited time.',
  'access.elevation.revoke': 'End this additional access now.',
  'dashboard.delete': 'Delete this dashboard for everybody who can see it.',
  'dashboard.save': 'Save this dashboard in arbora.',
  'dashboard.share': (params) =>
    params.action === 'revoke' ? 'Stop sharing this dashboard.' : 'Share this dashboard with somebody.',
  'development.proposal.review': (params) =>
    `Record your decision${text(params.decision) ? ` "${text(params.decision)}"` : ''} about this proposal.`,
  'eg.graph.AddNode': `Add a node. ${GRAPH_EDIT}`,
  'eg.graph.CompareAndSetNodeFields': `Change this node. ${GRAPH_EDIT}`,
  'eg.graph.RemoveNode': `Remove this node and its connections. ${GRAPH_EDIT}`,
  'fleet.call': (params) => `Run ${text(params.tool) || 'a tool'} on ${text(params.server) || 'a connector'}.`,
  'identity.api_keys.revoke': 'Make this API key invalid. Programs that use it lose access.',
  'identity.groups.set_members': 'Change who belongs to this group.',
  'identity.groups.upsert': 'Create or change this group.',
  'identity.issuer.rotate': "Replace the key that signs arbora's own tokens.",
  'identity.mode.transition_step': 'Change how people sign in to this installation.',
  'identity.policy.set': 'Change the sign-in rules of this installation.',
  'identity.providers.upsert': 'Create or change this sign-in provider.',
  'identity.roles.assign': 'Give this role. The person gets all of its rights.',
  'identity.roles.remove': 'Take this role away. The person loses its rights.',
  'identity.roles.upsert': 'Create or change this role and its rights.',
  'identity.scim.clients.revoke': 'Stop this directory from updating people.',
  'identity.scim.clients.upsert': 'Let this directory create and update people.',
  'identity.service_accounts.create': 'Create a login for a program.',
  'identity.service_accounts.deprovision': 'Remove the login of this program.',
  'identity.sessions.revoke': 'Sign out this session.',
  'identity.users.admin_reset': "Reset this person's password.",
  'identity.users.create': 'Create this person.',
  'identity.users.deprovision': 'Remove this person from the installation.',
  'identity.users.disable': 'Lock this person out until somebody enables them again.',
  'identity.users.enable': 'Let this person sign in again.',
  'identity.users.force_logout': 'Sign this person out everywhere.',
  'identity.users.unlock': 'Unlock this person after too many failed sign-ins.',
  'memory.delete': 'Forget this memory entry.',
  'memory.files.save': 'Save this memory file. Earlier versions are kept.',
  'memory.write': 'Keep this in the memory of your assistant.',
  'preferences.set': 'Save your settings.',
  'project.mode.set': (params) =>
    `Change how agents may work in ${text(params.repository) || 'this project'} to "${text(params.mode)}".`,
}

/** The sentence for `op`; one without words of its own is named. */
export function changeWords(op: string, params: Params): string {
  const words = CHANGE_WORDS[op]
  if (words === undefined) return `Run the operation ${op}.`
  return typeof words === 'string' ? words : words(params)
}

const SECRET = /password|secret|token|credential|code/i
/** Values that only the two programs need. */
const TECHNICAL = /^(content_digest|expected_.*|.*_msgpack)$/
const LONGEST = 400

/** The values of the change, as the person reads them. Secrets are named, never shown. */
export function shownValues(params: Params): { name: string; value: string }[] {
  return Object.entries(params)
    .filter(([name, value]) => value !== null && value !== undefined && !TECHNICAL.test(name))
    .map(([name, value]) => {
      const shown = SECRET.test(name) ? 'hidden' : typeof value === 'string' ? value : JSON.stringify(value)
      return {
        name: name.replaceAll('_', ' '),
        value: shown.length > LONGEST ? `${shown.slice(0, LONGEST)} ... (${shown.length} characters)` : shown,
      }
    })
}
