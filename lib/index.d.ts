import type { Context } from '@deepseek-ai/cordis'

/** Host plugin name declared by the bundle patch row. */
export declare const name: 'bot-studio'

/** Services required by the Host implementation. */
export declare const inject: readonly [
  'agents',
  'llm',
  'systemPrompt',
  'tools',
  'workspaceRegistry',
  'sessionPersistence',
  'agentDefaultModel',
]

/** Activate the workspace-scoped roster, built-in Bot templates, single chats, groups, tickets, and Bot Studio API. */
export declare function apply(ctx: Context): void
