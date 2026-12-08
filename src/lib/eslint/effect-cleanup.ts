/**
 * `overstory/effect-cleanup` — a React effect hygiene rule.
 *
 * An effect (`useEffect` / `useLayoutEffect`) that registers an event
 * listener, a subscription, or a repeating timer MUST return a cleanup that
 * removes the registration. Without it the registration outlives the
 * component: the listener fires on an unmounted tree, the subscription keeps
 * pushing into a dead store, the interval keeps ticking. React only tears
 * down what the effect's own return value hands back, so "register, do not
 * return a cleanup" is a leak the type system and the complexity tools cannot
 * see.
 *
 * The rule keys on behaviour, not on offsets or symbol names: it fires
 * because the code performs a registration inside an effect callback that
 * never returns a function-like cleanup, wherever that code lives.
 *
 * Documented limitation (the contract's runtime companion): static analysis
 * cannot see through a custom hook, a re-export, or a callback passed by
 * reference (`useEffect(setup, [])`). Those are out of this rule's scope and
 * are covered by the mount/unmount leak test the contract requires instead.
 */
import type { Rule } from 'eslint'
import type * as ESTree from 'estree'

/** Effect hooks whose callbacks must return a cleanup when they register. */
const EFFECT_HOOKS = new Set(['useEffect', 'useLayoutEffect'])

/** Member registrations: `target.addEventListener(...)`, `store.subscribe(...)`. */
const REGISTRATION_MEMBERS = new Set(['addEventListener', 'subscribe', 'addListener'])

/** Global/repeating-timer registrations: `setInterval(...)`, `setTimeout(...)`. */
const REGISTRATION_GLOBALS = new Set(['setInterval', 'setTimeout'])

/**
 * Return arguments that count as "a cleanup was returned": a function the
 * effect hands back (the canonical `return () => {...}`), or a handle the
 * effect hands back that the runtime can call to tear down. Compared as
 * strings so TypeScript-node wrappers around a cleanup do not need to exist in
 * the base ESTree union.
 */
const HANDLE_LIKE = new Set([
  'ArrowFunctionExpression',
  'FunctionExpression',
  'Identifier',
  'CallExpression',
  'ConditionalExpression',
  'LogicalExpression',
  'AwaitExpression',
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSNonNullExpression',
  'TSInstantiationExpression',
])

/** AST keys that are not child nodes (or would recurse forever via `parent`). */
const NON_CHILD_KEYS = new Set(['parent', 'loc', 'range', 'type', 'start', 'end'])

function isNode(value: unknown): value is ESTree.Node {
  return typeof value === 'object' && value !== null && typeof (value as { type?: unknown }).type === 'string'
}

/** The AST child nodes of `node`, minus non-node and self-referencing keys. */
function childNodes(node: ESTree.Node): ESTree.Node[] {
  const out: ESTree.Node[] = []
  const record = node as unknown as Record<string, unknown>
  for (const key of Object.keys(record)) {
    if (NON_CHILD_KEYS.has(key)) continue
    const value = record[key]
    if (Array.isArray(value)) {
      for (const item of value as readonly unknown[]) {
        if (isNode(item)) out.push(item)
      }
    } else if (isNode(value)) {
      out.push(value)
    }
  }
  return out
}

/** Depth-first visit of `node` and every descendant. */
function walk(node: ESTree.Node, visit: (child: ESTree.Node) => void): void {
  visit(node)
  for (const child of childNodes(node)) walk(child, visit)
}

function isFunctionLike(node: ESTree.Node): node is ESTree.ArrowFunctionExpression | ESTree.FunctionExpression {
  return node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression'
}

/** The name of the effect hook a call invokes, or null when it is not one. */
function effectHookName(node: ESTree.CallExpression): string | null {
  const callee = node.callee
  if (callee.type === 'Identifier' && EFFECT_HOOKS.has(callee.name)) return callee.name
  if (callee.type === 'MemberExpression' && callee.property.type === 'Identifier') {
    if (EFFECT_HOOKS.has(callee.property.name)) return callee.property.name
  }
  return null
}

/**
 * The name of the registration a call performs (`addEventListener`,
 * `subscribe`, `setInterval`, ...), or null when the call registers nothing
 * this rule guards.
 */
function registrationName(node: ESTree.CallExpression): string | null {
  const callee = node.callee
  if (callee.type === 'Identifier') {
    return REGISTRATION_GLOBALS.has(callee.name) ? callee.name : null
  }
  if (callee.type === 'MemberExpression' && callee.property.type === 'Identifier') {
    const name = callee.property.name
    if (REGISTRATION_MEMBERS.has(name) || REGISTRATION_GLOBALS.has(name)) return name
  }
  return null
}

/**
 * Collect the `return` statements that belong to `node` itself, stopping at
 * nested functions (a `return` inside an inner callback belongs to that inner
 * function, not to the effect). The effect's cleanup is one of these returns.
 */
function collectOwnReturns(node: ESTree.Node, out: ESTree.ReturnStatement[]): void {
  if (node.type === 'ReturnStatement') {
    out.push(node)
    return
  }
  if (
    node.type === 'ArrowFunctionExpression' ||
    node.type === 'FunctionExpression' ||
    node.type === 'FunctionDeclaration'
  ) {
    return
  }
  for (const child of childNodes(node)) collectOwnReturns(child, out)
}

/** True when a returned value is a cleanup function or a tear-down handle. */
function isHandleLike(node: ESTree.Node): boolean {
  return HANDLE_LIKE.has(node.type)
}

/**
 * True when the effect callback returns a cleanup. A concise-body arrow
 * (`() => expr`) is treated as "cannot prove a leak" and skipped, so the rule
 * never reports a shape it cannot see into.
 */
function returnsCleanup(callback: ESTree.ArrowFunctionExpression | ESTree.FunctionExpression): boolean {
  const body = callback.body
  if (body.type !== 'BlockStatement') return true
  const returns: ESTree.ReturnStatement[] = []
  collectOwnReturns(body, returns)
  return returns.some((ret) => ret.argument != null && isHandleLike(ret.argument))
}

export const effectCleanupRule: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Require an effect that registers a listener, subscription, or timer to return a cleanup.',
    },
    schema: [],
    messages: {
      missingCleanup:
        'This effect registers "{{name}}" but returns no cleanup. Return a function that removes the listener, cancels the subscription, or clears the timer.',
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        if (effectHookName(node) === null) return
        if (node.arguments.length === 0) return
        const callback = node.arguments[0]
        if (!isFunctionLike(callback)) return
        const registrations: { node: ESTree.CallExpression; name: string }[] = []
        walk(callback, (child) => {
          if (child.type !== 'CallExpression') return
          const name = registrationName(child)
          if (name !== null) registrations.push({ node: child, name })
        })
        if (registrations.length === 0) return
        if (returnsCleanup(callback)) return
        for (const registration of registrations) {
          context.report({
            node: registration.node,
            messageId: 'missingCleanup',
            data: { name: registration.name },
          })
        }
      },
    }
  },
}
