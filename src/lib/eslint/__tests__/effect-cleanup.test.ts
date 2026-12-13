/**
 * Contract tests for the three frontend lint rule families overstory enforces
 * from the shared TypeScript lint preset contract.
 *
 * Each family is proved the way the contract's proof rules demand: a known-bad
 * input fails and a clean input passes, keyed on behaviour (the code does the
 * violating thing), not on offsets. The rules are driven through ESLint's own
 * `Linter` so the test exercises the real rule engine, not a reimplementation.
 *
 * The config wiring itself (these rules at their landed severities over the
 * src TypeScript and TSX files) is proved by the known-bad fixture pair
 * recorded in test-spec.md and by the whole-repo `pnpm exec eslint` sweep,
 * which states the files it scanned and fails on an empty universe.
 */
import { Linter } from 'eslint'
import react from 'eslint-plugin-react'
import tsParser from '@typescript-eslint/parser'
import { describe, expect, it } from 'vitest'

import { effectCleanupRule } from '../effect-cleanup'

/** Lint `code` with one rule wired at `error` and return only that rule's messages. */
function lintWith(config: Linter.Config, ruleId: string, code: string): Linter.LintMessage[] {
  const linter = new Linter()
  return linter.verify(code, config).filter((message) => message.ruleId === ruleId)
}

// ---------------------------------------------------------------------------
// HTML rendering safety: the raw-HTML injection point is refused at error.
// ---------------------------------------------------------------------------

// spec: OVERSTORY-LINT-R001
// spec: OVERSTORY-LINT-R001.1
describe('react/no-danger (HTML rendering safety)', () => {
  const config: Linter.Config = {
    plugins: { react },
    rules: { 'react/no-danger': 'error' },
    languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
  }
  const lint = (code: string) => lintWith(config, 'react/no-danger', code)

  it('refuses the raw-HTML injection point (known-bad)', () => {
    const messages = lint('const node = <div dangerouslySetInnerHTML={{ __html: raw }} />;')
    expect(messages).toHaveLength(1)
    expect(messages[0]?.messageId).toBe('dangerousProp')
  })

  it('passes ordinary markup and a sanitized renderer (clean)', () => {
    expect(lint('const node = <div>safe text</div>;')).toEqual([])
    expect(lint('const node = <Markdown source={sanitized} />;')).toEqual([])
  })

  it('keys on the attribute, not on a position or a component name', () => {
    // The injection point fires wherever it appears, in any element or component.
    const messages = lint('const a = <span dangerouslySetInnerHTML={{ __html: x }} />;')
    expect(messages).toHaveLength(1)
  })
})

// ---------------------------------------------------------------------------
// Effect cleanup: an effect that registers a listener, subscription or timer
// must return a cleanup. The repo's own behaviour-keyed rule.
// ---------------------------------------------------------------------------

// spec: OVERSTORY-LINT-R001.2
describe('overstory/effect-cleanup (effect cleanup)', () => {
  const config: Linter.Config = {
    plugins: { overstory: { rules: { 'effect-cleanup': effectCleanupRule } } },
    rules: { 'overstory/effect-cleanup': 'error' },
    languageOptions: { ecmaVersion: 2022, sourceType: 'module' },
  }
  const lint = (code: string) => lintWith(config, 'overstory/effect-cleanup', code)

  describe('known-bad (each registers without returning a cleanup)', () => {
    it('reports an event listener registered in useEffect', () => {
      const messages = lint(`
        useEffect(() => {
          window.addEventListener('resize', handler);
        }, []);
      `)
      expect(messages).toHaveLength(1)
      expect(messages[0]?.messageId).toBe('missingCleanup')
      expect(messages[0]?.message).toContain('addEventListener')
    })

    it('reports a subscription registered in useLayoutEffect', () => {
      const messages = lint(`
        useLayoutEffect(() => {
          const sub = store.subscribe(onChange);
        }, []);
      `)
      expect(messages).toHaveLength(1)
      expect(messages[0]?.message).toContain('subscribe')
    })

    it('reports a repeating timer registered in an effect', () => {
      const messages = lint(`
        useEffect(() => {
          setInterval(tick, 1000);
        }, []);
      `)
      expect(messages).toHaveLength(1)
      expect(messages[0]?.message).toContain('setInterval')
    })

    it('reports every registration when an effect registers two and cleans up neither', () => {
      const messages = lint(`
        useEffect(() => {
          window.addEventListener('resize', handler);
          socket.subscribe(onMessage);
        }, []);
      `)
      expect(messages).toHaveLength(2)
    })

    it('reports when the only return is a bare return with no cleanup value', () => {
      const messages = lint(`
        useEffect(() => {
          window.addEventListener('resize', handler);
          return;
        }, []);
      `)
      expect(messages).toHaveLength(1)
    })

    it('reports a registration hidden inside a nested setup function', () => {
      const messages = lint(`
        useEffect(() => {
          function setup() {
            window.addEventListener('resize', handler);
          }
          setup();
        }, []);
      `)
      expect(messages).toHaveLength(1)
    })
  })

  describe('clean (each returns a cleanup or registers nothing)', () => {
    it('passes an effect that returns an arrow cleanup', () => {
      const messages = lint(`
        useEffect(() => {
          window.addEventListener('resize', handler);
          return () => window.removeEventListener('resize', handler);
        }, []);
      `)
      expect(messages).toEqual([])
    })

    it('passes an effect that returns a named cleanup identifier', () => {
      const messages = lint(`
        useEffect(() => {
          const sub = store.subscribe(onChange);
          function cleanup() { sub(); }
          return cleanup;
        }, []);
      `)
      expect(messages).toEqual([])
    })

    it('passes an effect that returns a teardown handle from a factory call', () => {
      const messages = lint(`
        useEffect(() => {
          const controller = makeController();
          return () => controller.dispose();
        }, []);
      `)
      expect(messages).toEqual([])
    })

    it('passes an effect that clears its timer in the cleanup', () => {
      const messages = lint(`
        useEffect(() => {
          const id = setInterval(tick, 1000);
          return () => clearInterval(id);
        }, []);
      `)
      expect(messages).toEqual([])
    })

    it('passes an effect that registers nothing', () => {
      const messages = lint(`
        useEffect(() => {
          document.title = 'loaded';
        }, []);
      `)
      expect(messages).toEqual([])
    })

    it('passes a registration made outside any effect', () => {
      const messages = lint(`
        function attach() {
          window.addEventListener('resize', handler);
        }
      `)
      expect(messages).toEqual([])
    })
  })

  describe('documented limitations (the rule refuses to guess)', () => {
    it('skips a callback passed by reference (cannot see inside)', () => {
      const messages = lint(`
        useEffect(setup, []);
      `)
      expect(messages).toEqual([])
    })

    it('skips a concise-body arrow effect', () => {
      const messages = lint(`
        useEffect(() => document.title, []);
      `)
      expect(messages).toEqual([])
    })

    it('recognizes the hook through a namespace member (React.useEffect)', () => {
      const messages = lint(`
        React.useEffect(() => {
          window.addEventListener('resize', handler);
        }, []);
      `)
      expect(messages).toHaveLength(1)
    })
  })
})

// ---------------------------------------------------------------------------
// Named exports: a default export is refused; modules export named symbols.
// ---------------------------------------------------------------------------

// spec: OVERSTORY-LINT-R001.3
describe('named exports (default-export refusal)', () => {
  const config: Linter.Config = {
    rules: {
      'no-restricted-syntax': ['error', { selector: 'ExportDefaultDeclaration', message: 'no-default-export' }],
    },
    languageOptions: { ecmaVersion: 2022, sourceType: 'module' },
  }
  const lint = (code: string) => lintWith(config, 'no-restricted-syntax', code)

  it('refuses a default-exported function declaration (known-bad)', () => {
    const messages = lint('export default function App() {}')
    expect(messages).toHaveLength(1)
  })

  it('refuses a default-exported expression (known-bad)', () => {
    const messages = lint('export default Chat')
    expect(messages).toHaveLength(1)
  })

  it('passes a named export (clean)', () => {
    expect(lint('export function App() {}')).toEqual([])
    expect(lint('export const Chat = () => null')).toEqual([])
  })

  it('passes a named re-export (clean)', () => {
    expect(lint('export { App } from "./app"')).toEqual([])
  })
})
