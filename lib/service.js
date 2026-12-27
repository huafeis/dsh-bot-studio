/**
 * Bot Studio host service: a workspace-scoped roster of small DSH Agents.
 *
 * Bot Studio never talks to a model provider itself. Agents are created and
 * resumed through ctx.agents, messages go through Agent.followup, and replies
 * come from the durable session log that the DSH agent loop already owns.
 */
import { readFileSync } from 'node:fs'
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { isAbsolute, join, relative } from 'node:path'
import { findBotTemplate, listBotTemplates } from './templates.js'

const STORE_DIR = '.bot-studio'
const BOTS_DIR = 'bots'
const GROUPS_DIR = 'groups'
const GROUP_META_FILE = 'group.json'
const GROUP_MESSAGES_FILE = 'messages.json'
const TICKETS_FILE = 'tickets.json'
const META_FILE = 'meta.json'
const PERSONA_FILE = 'BOT.md'
const PERSONA_SECTION = 'bot-studio:persona'
const TICKET_SECTION = 'bot-studio:tickets'
const MAX_NAME = 80
const MAX_MODEL = 200
const MAX_PROVIDER = 120
const MAX_PERSONA = 20_000
const MAX_MESSAGE = 12_000
const MAX_GROUP_MEMBERS = 20
const MAX_TICKET_TITLE = 200
const MAX_TICKET_DESCRIPTION = 4_000
const MAX_TICKET_EVIDENCE = 8_000
const MAX_ACCEPTANCE_ITEMS = 20
const MAX_ACCEPTANCE_ITEM = 1_000
const BOT_ID_RE = /^bot-[a-z0-9-]{4,80}$/i
const GROUP_ID_RE = /^group-[a-z0-9-]{4,80}$/i
const TICKET_ID_RE = /^T-\d{4,}$/
// Lives across a module hot-reload on the Agent object itself. It lets a new
// Host service instance recover ownership of a still-live Agent so it can be
// disposed before a fresh setup (persona/tools/ticket prompt) is installed.
const AGENT_HANDLE = Symbol.for('bot-studio.agent-handle')

/** HTTP/API error with a stable machine-readable code. */
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

function requireText(value, field, max, { multiline = false } = {}) {
  if (typeof value !== 'string') {
    throw new ApiError(400, 'invalid-input', `${field} must be a string`)
  }
  const text = (multiline ? value.replace(/\r\n?/g, '\n') : value.replace(/\s+/g, ' ')).trim()
  if (text === '') throw new ApiError(400, 'invalid-input', `${field} cannot be empty`)
  if (text.length > max) throw new ApiError(400, 'invalid-input', `${field} is too long (max ${max} characters)`)
  return text
}

function optionalText(value, field, max) {
  if (value === undefined || value === null || value === '') return undefined
  return requireText(value, field, max)
}

function normalizeBotId(value) {
  if (typeof value !== 'string' || !BOT_ID_RE.test(value)) {
    throw new ApiError(400, 'invalid-bot-id', 'Invalid bot id')
  }
  return value
}

function normalizeGroupId(value) {
  if (typeof value !== 'string' || !GROUP_ID_RE.test(value)) {
    throw new ApiError(400, 'invalid-group-id', 'Invalid group id')
  }
  return value
}

function normalizeTicketId(value) {
  if (typeof value !== 'string' || !TICKET_ID_RE.test(value.trim())) {
    throw new ApiError(400, 'invalid-ticket-id', 'Invalid ticket id')
  }
  return value.trim()
}

function oneLine(text, max = 240) {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim()
  return value.length > max ? `${value.slice(0, max - 3)}...` : value
}

function requireAcceptance(value) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new ApiError(400, 'invalid-input', 'acceptance must be a non-empty array of strings')
  }
  if (value.length > MAX_ACCEPTANCE_ITEMS) {
    throw new ApiError(400, 'invalid-input', `acceptance may contain at most ${MAX_ACCEPTANCE_ITEMS} items`)
  }
  return value.map((item, index) => requireText(item, `acceptance[${index}]`, MAX_ACCEPTANCE_ITEM))
}

function mentionedBots(text, metas) {
  const candidates = [...metas].sort((left, right) => right.name.length - left.name.length)
  const found = []
  const seen = new Set()
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] !== '@') continue
    for (const meta of candidates) {
      if (!text.startsWith(meta.name, index + 1)) continue
      const next = text[index + 1 + meta.name.length] ?? ''
      // The UI inserts "@name ". Also accept immediately-following Chinese text,
      // but not a longer ASCII identifier such as @Alice2.
      if (/[A-Za-z0-9_]/.test(next)) continue
      if (!seen.has(meta.id)) {
        seen.add(meta.id)
        found.push(meta)
      }
      index += meta.name.length
      break
    }
  }
  return found
}

function excerpt(text) {
  return text.length > 240 ? `${text.slice(0, 237)}...` : text
}

function messageText(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .filter(block => block !== null && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string')
    .map(block => block.text)
    .join('')
}

function publicBot(meta) {
  return {
    id: meta.id,
    name: meta.name,
    provider: meta.provider,
    model: meta.model,
    controller: meta.controller === true,
    ...(meta.reasoningEffort === undefined ? {} : { reasoningEffort: meta.reasoningEffort }),
    createdAt: meta.createdAt,
    updatedAt: meta.updatedAt,
  }
}

function historyOf(session) {
  const messages = []
  for (const message of session.deriveMessages()) {
    const role = message?.role
    if (role === 'user' && message.source?.kind === 'user') {
      const text = messageText(message.content)
      if (text.trim() !== '') messages.push({ id: String(message.id), role: 'user', text })
    } else if (role === 'assistant') {
      const text = messageText(message.content)
      if (text.trim() !== '') messages.push({ id: String(message.id), role: 'assistant', text })
    }
  }
  return messages
}

function assistantTexts(events) {
  const replies = []
  for (const event of events) {
    if (event.type !== 'assistant/message') continue
    const text = messageText(event.data?.message?.content)
    if (text.trim() !== '') replies.push(text)
  }
  return replies
}

function sortTickets(tickets) {
  return [...tickets].sort((left, right) => String(left.createdAt).localeCompare(String(right.createdAt))
    || String(left.id).localeCompare(String(right.id)))
}

function turnFailure(events) {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index]
    if (event.type !== 'turn/end') continue
    const reason = event.data?.reason
    if (reason?.kind === 'error') {
      return reason.error?.message || 'The model request failed'
    }
    if (reason?.kind === 'blocked') return 'The turn was blocked before a reply was produced'
    if (reason?.kind === 'aborted') return 'The reply was cancelled'
    break
  }
  return undefined
}

function describeErrorChain(error) {
  const parts = []
  let current = error
  for (let depth = 0; current !== undefined && current !== null && depth < 5; depth += 1) {
    const name = current.name || 'Error'
    const code = typeof current.code === 'string' && current.code !== '' ? ` [${current.code}]` : ''
    parts.push(`${name}${code}: ${current.message || String(current)}`)
    current = current.cause
  }
  return parts.join(' <- ')
}

async function atomicWrite(file, text) {
  const temp = `${file}.tmp-${process.pid}-${randomUUID()}`
  try {
    await writeFile(temp, text, { encoding: 'utf8', mode: 0o600 })
    await rename(temp, file)
  } finally {
    await rm(temp, { force: true }).catch(() => {})
  }
}

/** Owns roster files and this plugin's live bot agents. */
export class BotStudioService {
  constructor(ctx) {
    this.ctx = ctx
    this.live = new Map()
    this.ensuring = new Map()
    this.groupAgents = new Map()
    this.groupEnsuring = new Map()
    this.busyGroups = new Set()
    this.busy = new Set()
    this.ticketQueue = Promise.resolve()
    this.disposed = false
    this.personaOrder = ctx.systemPrompt.getSectionOrder('DEPLOYMENT_PERSONA_PREFIX') + 1
  }

  async dispose() {
    if (this.disposed) return
    this.disposed = true
    const entries = [...this.live.values(), ...this.groupAgents.values()]
    this.live.clear()
    this.groupAgents.clear()
    await Promise.allSettled(entries.map(entry => entry.handle?.dispose()))
  }

  workspace(workspaceId) {
    if (typeof workspaceId !== 'string' || workspaceId.trim() === '') {
      throw new ApiError(400, 'workspace-required', 'workspaceId is required')
    }
    const workspace = this.ctx.workspaceRegistry.get(workspaceId)
    if (workspace === undefined) {
      throw new ApiError(404, 'workspace-not-found', 'Workspace not found')
    }
    return workspace
  }

  /**
   * The directory a workspace starts in.
   *
   * DSH 0.4 replaced `Workspace.path` with an environment whose main directory
   * is the same place; DSH 0.3 still exposes `path`. Read whichever the running
   * host provides so one plugin serves both releases.
   */
  workspaceDirectory(workspace) {
    if (typeof workspace?.path === 'string' && workspace.path !== '') return workspace.path
    const environments = this.ctx.workspaceRegistry?.environments
    if (environments !== undefined && workspace?.defaultEnvironmentId !== undefined) {
      const directory = environments.mainDirectory?.(workspace.defaultEnvironmentId)
      if (typeof directory === 'string' && directory !== '') return directory
    }
    throw new ApiError(500, 'workspace-directory-unavailable', 'The workspace has no directory to store Bot Studio data in')
  }

  botsRoot(workspace) {
    return join(this.workspaceDirectory(workspace), STORE_DIR, BOTS_DIR)
  }

  studioRoot(workspace) {
    return join(this.workspaceDirectory(workspace), STORE_DIR)
  }

  groupsRoot(workspace) {
    return join(this.studioRoot(workspace), GROUPS_DIR)
  }

  ticketsFile(workspace) {
    return join(this.studioRoot(workspace), TICKETS_FILE)
  }

  groupDir(workspace, groupId) {
    const root = this.groupsRoot(workspace)
    const dir = join(root, normalizeGroupId(groupId))
    const rel = relative(root, dir)
    if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) {
      throw new ApiError(400, 'invalid-group-id', 'Invalid group id')
    }
    return dir
  }

  botDir(workspace, botId) {
    const root = this.botsRoot(workspace)
    const dir = join(root, normalizeBotId(botId))
    const rel = relative(root, dir)
    if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) {
      throw new ApiError(400, 'invalid-bot-id', 'Invalid bot id')
    }
    return dir
  }

  botFile(workspace, botId) {
    return join(this.botDir(workspace, botId), PERSONA_FILE)
  }

  async listBotMetas(workspace) {
    const root = this.botsRoot(workspace)
    let entries
    try {
      entries = await readdir(root, { withFileTypes: true })
    } catch (error) {
      if (error?.code === 'ENOENT') return []
      throw error
    }
    const metas = []
    for (const entry of entries) {
      if (!entry.isDirectory() || !BOT_ID_RE.test(entry.name)) continue
      try {
        const meta = await this.readMetaAt(join(root, entry.name), entry.name)
        metas.push(meta)
      } catch (error) {
        this.ctx.logger?.warn?.(`bot-studio: skipping unreadable bot directory ${entry.name}: ${String(error?.message || error)}`)
      }
    }
    metas.sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)))
    return metas
  }

  async readMetaAt(dir, expectedId) {
    let raw
    try {
      raw = await readFile(join(dir, META_FILE), 'utf8')
    } catch (error) {
      if (error?.code === 'ENOENT') throw new ApiError(404, 'bot-not-found', 'Bot not found')
      throw error
    }
    let meta
    try {
      meta = JSON.parse(raw)
    } catch {
      throw new ApiError(500, 'bot-meta-invalid', 'Bot metadata is not valid JSON')
    }
    if (meta === null || typeof meta !== 'object' || meta.id !== expectedId
      || typeof meta.name !== 'string' || typeof meta.model !== 'string'
      || typeof meta.provider !== 'string' || typeof meta.sessionId !== 'string'
      || typeof meta.createdAt !== 'string' || typeof meta.updatedAt !== 'string') {
      throw new ApiError(500, 'bot-meta-invalid', 'Bot metadata is incomplete')
    }
    return meta
  }

  async requireMeta(workspace, botId) {
    normalizeBotId(botId)
    return this.readMetaAt(this.botDir(workspace, botId), botId)
  }

  async readBotMd(workspace, botId) {
    return readFile(this.botFile(workspace, botId), 'utf8')
  }

  async getCatalog() {
    const providers = this.ctx.llm.listProviders()
    const results = await Promise.allSettled(providers.map(async provider => {
      const models = await this.ctx.llm.listModels(provider.id)
      return models.map(model => ({
        provider: provider.id,
        id: model.id,
        name: model.name,
        ...(typeof model.description === 'string' && model.description !== '' ? { description: model.description } : {}),
      }))
    }))
    const models = []
    for (const result of results) {
      if (result.status === 'fulfilled') models.push(...result.value)
    }
    const defaultModel = this.ctx.agentDefaultModel.currentSelection()
    if (defaultModel?.provider && defaultModel.model
      && !models.some(model => model.provider === defaultModel.provider && model.id === defaultModel.model)) {
      models.unshift({ provider: defaultModel.provider, id: defaultModel.model, name: defaultModel.model })
    }
    return {
      providers: providers.map(({ id, name }) => ({ id, name })),
      models,
      defaultModel: defaultModel?.provider && defaultModel.model
        ? {
            provider: defaultModel.provider,
            model: defaultModel.model,
            ...(defaultModel.reasoningEffort === undefined ? {} : { reasoningEffort: defaultModel.reasoningEffort }),
          }
        : null,
    }
  }

  async resolveModel(providerInput, modelInput) {
    const model = requireText(modelInput, 'model', MAX_MODEL)
    const providers = this.ctx.llm.listProviders()
    if (providers.length === 0) throw new ApiError(503, 'model-unavailable', 'No model provider is available')
    const fallback = this.ctx.agentDefaultModel.currentSelection()
    let provider = optionalText(providerInput, 'provider', MAX_PROVIDER)

    if (provider === undefined) {
      if (fallback?.provider && fallback.model === model) {
        provider = fallback.provider
      } else {
        const matches = []
        for (const candidate of providers) {
          try {
            const models = await this.ctx.llm.listModels(candidate.id)
            if (models.some(item => item.id === model)) matches.push(candidate.id)
          } catch {
            // A broken provider catalog must not block another provider that advertises the model.
          }
        }
        if (matches.length > 1) {
          throw new ApiError(400, 'model-ambiguous', `Model "${model}" exists in several providers; specify provider`)
        }
        provider = matches[0] ?? (fallback?.provider && fallback.model !== undefined ? fallback.provider : undefined)
      }
    }

    if (!provider || !providers.some(item => item.id === provider)) {
      throw new ApiError(400, 'model-not-found', `Model provider "${String(provider)}" is not available`)
    }
    try {
      await this.ctx.llm.resolveModelInfo(provider, model)
    } catch (error) {
      throw new ApiError(400, 'model-not-found', `Model "${model}" is not available from "${provider}": ${error?.message || String(error)}`)
    }
    const defaultMatches = fallback?.provider === provider && fallback?.model === model
    return {
      provider,
      model,
      ...(defaultMatches && fallback.reasoningEffort !== undefined ? { reasoningEffort: fallback.reasoningEffort } : {}),
    }
  }

  async listBots(workspaceId) {
    const workspace = this.workspace(workspaceId)
    const metas = await this.listBotMetas(workspace)
    return {
      workspace: { id: workspace.id, path: this.workspaceDirectory(workspace), title: workspace.title },
      bots: metas.map(publicBot),
    }
  }

  async listTemplates() {
    try {
      return { templates: await listBotTemplates() }
    } catch (error) {
      throw new ApiError(500, 'template-invalid', error?.message || String(error))
    }
  }

  /**
   * The model the user is using in DSH itself, so a new Bot can default to it.
   *
   * Bot Studio's own agents are excluded by their side origin / `.bot-studio`
   * cwd, and the most recently written main Session wins. With no live main
   * conversation the global default is the honest fallback.
   */
  currentSessionModel() {
    const fallback = this.ctx.agentDefaultModel.currentSelection()
    let best
    let bestTime = -1
    for (const agent of this.ctx.agents.list()) {
      const header = agent.session?.header
      if (header === undefined) continue
      if (header.origin !== undefined) continue
      if (String(header.cwd ?? '').includes(STORE_DIR)) continue
      const events = agent.session.snapshotEvents?.() ?? []
      const last = events[events.length - 1]
      const time = typeof last?.time === 'number' ? last.time : (header.createdAt ?? 0)
      if (time < bestTime) continue
      let selection
      try {
        selection = agent.model?.current?.()
      } catch {
        selection = undefined
      }
      if (selection?.provider === undefined || selection?.model === undefined) continue
      bestTime = time
      best = {
        provider: selection.provider,
        model: selection.model,
        ...(selection.reasoningEffort === undefined ? {} : { reasoningEffort: selection.reasoningEffort }),
      }
    }
    const suggested = best ?? (fallback?.provider && fallback.model
      ? {
          provider: fallback.provider,
          model: fallback.model,
          ...(fallback.reasoningEffort === undefined ? {} : { reasoningEffort: fallback.reasoningEffort }),
        }
      : null)
    return {
      suggestedModel: suggested,
      source: best === undefined ? (suggested === null ? 'none' : 'default') : 'session',
    }
  }

  /**
   * Register an arbitrary existing directory as a DSH workspace and return it.
   *
   * Delegating to `workspaceRegistry.create` keeps workspace identity,
   * canonicalization, and the durable registry order owned by DSH; repeated
   * calls for the same directory reuse the existing record.
   */
  async openWorkspacePath(pathInput) {
    if (typeof pathInput !== 'string') throw new ApiError(400, 'invalid-input', 'path must be a string')
    const path = pathInput.trim()
    if (path === '') throw new ApiError(400, 'workspace-path-required', 'Enter a directory path')
    if (path.length > 4096) throw new ApiError(400, 'invalid-input', 'path is too long')
    if (!isAbsolute(path)) throw new ApiError(400, 'workspace-path-relative', 'Enter an absolute directory path')
    let workspace
    try {
      workspace = await this.ctx.workspaceRegistry.create(path)
    } catch (error) {
      const code = error?.code
      if (code === 'ENOENT') throw new ApiError(404, 'workspace-path-missing', `Directory not found: ${path}`)
      if (code === 'ENOTDIR') throw new ApiError(400, 'workspace-path-not-directory', `Not a directory: ${path}`)
      if (code === 'EACCES' || code === 'EPERM') throw new ApiError(403, 'workspace-path-forbidden', `No permission to read: ${path}`)
      if (error instanceof TypeError) throw new ApiError(400, 'workspace-path-relative', error.message)
      if (typeof error?.message === 'string' && error.message.includes('not a directory')) {
        throw new ApiError(400, 'workspace-path-not-directory', error.message)
      }
      throw error
    }
    return { workspace: { id: workspace.id, path: this.workspaceDirectory(workspace), title: workspace.title } }
  }

  async resolveCreationPersona(payload) {
    let template
    if (payload.templateId !== undefined) {
      if (typeof payload.templateId !== 'string') {
        throw new ApiError(400, 'invalid-input', 'templateId must be a string')
      }
      if (payload.templateId !== '') {
        try {
          template = await findBotTemplate(payload.templateId)
        } catch (error) {
          throw new ApiError(500, 'template-invalid', error?.message || String(error))
        }
        if (template === undefined) throw new ApiError(400, 'template-not-found', `No Bot template "${payload.templateId}" exists`)
      }
    }
    const provided = payload.botMd ?? payload.personality
    if (provided !== undefined) {
      return { template, botMd: requireText(provided, 'personality', MAX_PERSONA, { multiline: true }) }
    }
    if (template !== undefined) {
      if (template.botMd.length > MAX_PERSONA) {
        throw new ApiError(500, 'template-invalid', `Bot template "${template.id}" is too long (max ${MAX_PERSONA} characters)`)
      }
      // Preserve the built-in Markdown byte-for-byte when no manual override was supplied.
      return { template, botMd: template.botMd }
    }
    return {
      template: undefined,
      botMd: requireText(provided, 'personality', MAX_PERSONA, { multiline: true }),
    }
  }

  async createBot(payload = {}) {
    const workspace = this.workspace(payload.workspaceId)
    const name = requireText(payload.name, 'name', MAX_NAME)
    const model = await this.resolveModel(payload.provider, payload.model)
    const { template, botMd } = await this.resolveCreationPersona(payload)
    if (payload.controller !== undefined && typeof payload.controller !== 'boolean') {
      throw new ApiError(400, 'invalid-input', 'controller must be a boolean')
    }
    const controller = payload.controller === undefined ? template?.controller === true : payload.controller

    const id = `bot-${randomUUID()}`
    const dir = this.botDir(workspace, id)
    const createdAt = new Date().toISOString()
    const meta = {
      formatVersion: 1,
      id,
      name,
      provider: model.provider,
      model: model.model,
      ...(model.reasoningEffort === undefined ? {} : { reasoningEffort: model.reasoningEffort }),
      sessionId: randomUUID(),
      ...(controller ? { controller: true } : {}),
      ...(template === undefined ? {} : { templateId: template.id }),
      createdAt,
      updatedAt: createdAt,
    }

    await mkdir(dir, { recursive: true })
    try {
      await atomicWrite(join(dir, PERSONA_FILE), botMd)
      await atomicWrite(join(dir, META_FILE), `${JSON.stringify(meta, null, 2)}\n`)
      await this.ensureAgent(meta, workspace)
    } catch (error) {
      this.live.delete(id)
      await rm(dir, { recursive: true, force: true }).catch(() => {})
      throw error
    }
    return { bot: { ...publicBot(meta), botMd } }
  }

  async getBot(workspaceId, botId) {
    const workspace = this.workspace(workspaceId)
    const id = normalizeBotId(botId)
    const meta = await this.requireMeta(workspace, id)
    const agent = await this.ensureAgent(meta, workspace)
    return {
      bot: { ...publicBot(meta), botMd: await this.readBotMd(workspace, id) },
      messages: historyOf(agent.session),
      tickets: this.ticketsForMeta(await this.readTicketStore(workspace), meta),
    }
  }

  async updateBot(workspaceId, botId, payload = {}) {
    const workspace = this.workspace(workspaceId)
    const id = normalizeBotId(botId)
    const current = await this.requireMeta(workspace, id)
    const next = { ...current }
    let personaChanged = false
    let modelChanged = false
    let controllerChanged = false

    if (payload.name !== undefined) {
      const name = requireText(payload.name, 'name', MAX_NAME)
      next.name = name
    }

    if (payload.model !== undefined || payload.provider !== undefined) {
      const model = await this.resolveModel(
        payload.provider ?? (payload.model === undefined ? current.provider : undefined),
        payload.model ?? current.model,
      )
      modelChanged = model.provider !== current.provider || model.model !== current.model
        || model.reasoningEffort !== current.reasoningEffort
      next.provider = model.provider
      next.model = model.model
      if (model.reasoningEffort === undefined) delete next.reasoningEffort
      else next.reasoningEffort = model.reasoningEffort
    }

    const persona = payload.botMd ?? payload.personality
    if (persona !== undefined) {
      next.botMd = requireText(persona, 'personality', MAX_PERSONA, { multiline: true })
      personaChanged = true
    }
    if (payload.controller !== undefined) {
      if (typeof payload.controller !== 'boolean') {
        throw new ApiError(400, 'invalid-input', 'controller must be a boolean')
      }
      controllerChanged = (current.controller === true) !== payload.controller
      if (controllerChanged && this.busy.has(id)) {
        throw new ApiError(409, 'bot-busy', 'The bot is currently replying; wait before changing its controller role')
      }
      if (payload.controller) next.controller = true
      else delete next.controller
    }
    if (payload.name === undefined && payload.model === undefined && payload.provider === undefined && persona === undefined && payload.controller === undefined) {
      throw new ApiError(400, 'invalid-input', 'No editable fields were supplied')
    }

    next.updatedAt = new Date().toISOString()
    if (personaChanged) await atomicWrite(join(this.botDir(workspace, id), PERSONA_FILE), next.botMd)
    const { botMd: _unused, ...meta } = next
    await atomicWrite(join(this.botDir(workspace, id), META_FILE), `${JSON.stringify(meta, null, 2)}\n`)

    const live = this.live.get(id)?.agent
    if ((modelChanged || (live && live.model.current()?.model !== meta.model)) && live && this.ctx.agents.get(live.id) === live) {
      try {
        this.syncAgentModel(live, meta)
      } catch (error) {
        this.ctx.logger?.warn?.(`bot-studio: could not update the live model selection for ${id}: ${String(error?.message || error)}`)
      }
    }
    return {
      bot: { ...publicBot(meta), botMd: personaChanged ? next.botMd : await this.readBotMd(workspace, id) },
      tickets: this.ticketsForMeta(await this.readTicketStore(workspace), meta),
    }
  }

  async deleteBot(workspaceId, botId) {
    const workspace = this.workspace(workspaceId)
    const id = normalizeBotId(botId)
    await this.requireMeta(workspace, id)
    if (this.busy.has(id)) throw new ApiError(409, 'bot-busy', 'The bot is currently replying; wait for it to finish before deleting')
    const entry = this.live.get(id)
    this.live.delete(id)
    if (entry?.agent) entry.agent.cancel({ kind: 'user' })
    if (entry?.handle) await entry.handle.dispose()
    for (const [key, groupEntry] of [...this.groupAgents]) {
      if (groupEntry.botId !== id) continue
      this.groupAgents.delete(key)
      if (groupEntry.agent) groupEntry.agent.cancel({ kind: 'user' })
      if (groupEntry.handle) await groupEntry.handle.dispose().catch(() => {})
    }
    await rm(this.botDir(workspace, id), { recursive: true, force: false })
    return { deleted: true, id }
  }

  syncAgentModel(agent, meta) {
    const current = agent.model.current()
    if (current && current.provider === meta.provider && current.model === meta.model) return
    agent.model.select({
      provider: meta.provider,
      model: meta.model,
      ...(meta.reasoningEffort === undefined ? {} : { reasoningEffort: meta.reasoningEffort }),
    })
  }

  async ensureAgent(meta, workspace) {
    if (this.disposed) throw new ApiError(503, 'service-stopping', 'Bot Studio is stopping')
    const desiredController = meta.controller === true
    const cached = this.live.get(meta.id)
    let existing = this.ctx.agents.get(meta.sessionId)
    if (cached && existing === cached.agent && cached.controller === desiredController) {
      this.syncAgentModel(existing, meta)
      return existing
    }
    if (cached) {
      this.live.delete(meta.id)
      if (cached.handle) await cached.handle.dispose().catch(() => {})
      existing = this.ctx.agents.get(meta.sessionId)
    }
    if (existing) {
      await this.releaseStaleAgent(existing)
      existing = this.ctx.agents.get(meta.sessionId)
      if (existing) throw new ApiError(409, 'bot-session-busy', 'This Bot is still live outside the current Bot Studio lifecycle; restart DSH or try again after it stops')
    }
    const inflight = this.ensuring.get(meta.id)
    if (inflight) return inflight
    const pending = this.createOrResumeAgent(meta, workspace).finally(() => this.ensuring.delete(meta.id))
    this.ensuring.set(meta.id, pending)
    return pending
  }

  async releaseStaleAgent(agent) {
    const handle = agent?.[AGENT_HANDLE]
    if (handle?.agent === agent && typeof handle.dispose === 'function') {
      await handle.dispose().catch(() => {})
      return
    }
    throw new ApiError(409, 'bot-session-busy', 'This Bot is still live outside the current Bot Studio lifecycle; restart DSH or try again after it stops')
  }

  setupAgent(agentCtx, meta, workspace, groupContext) {
    const personaFile = this.botFile(workspace, meta.id)
    agentCtx.systemPrompt.section({
      name: PERSONA_SECTION,
      order: this.personaOrder,
      interpolate: false,
      text: () => readFileSync(personaFile, 'utf8'),
      replacement: 'The BOT.md persona for this bot was updated. Follow the latest persona below from this point.',
    })
    agentCtx.systemPrompt.section({
      name: TICKET_SECTION,
      order: this.personaOrder + 1,
      interpolate: false,
      text: () => this.ticketPrompt(workspace, meta),
      replacement: 'The task tickets for this Bot were updated. Treat the following ticket list as the latest state.',
    })
    this.registerStudioTools(agentCtx, meta, workspace, groupContext?.groupId)
  }

  async createOrResumeAgent(meta, workspace) {
    const setup = agentCtx => this.setupAgent(agentCtx, meta, workspace)
    const agentOptions = {
      provider: meta.provider,
      model: meta.model,
      ...(meta.reasoningEffort === undefined ? {} : { reasoningEffort: meta.reasoningEffort }),
    }
    const persisted = await this.ctx.sessionPersistence.stat(meta.sessionId)
    let handle
    if (persisted !== undefined) {
      handle = await this.ctx.agents.resume({ resumeSessionId: meta.sessionId, agentOptions, setup })
    } else {
      handle = await this.ctx.agents.create({
        sessionId: meta.sessionId,
        // A bot chat belongs to the Bot Studio surface, not the ordinary
        // workspace/session list. DSH excludes side-origin sessions there.
        meta: { cwd: this.botDir(workspace, meta.id), origin: 'side' },
        agentOptions,
        setup,
      })
    }
    try {
      this.syncAgentModel(handle.agent, meta)
    } catch (error) {
      await handle.dispose().catch(() => {})
      throw error
    }
    if (this.disposed) {
      await handle.dispose().catch(() => {})
      throw new ApiError(503, 'service-stopping', 'Bot Studio is stopping')
    }
    Object.defineProperty(handle.agent, AGENT_HANDLE, { value: handle, configurable: true })
    this.live.set(meta.id, { agent: handle.agent, handle, controller: meta.controller === true })
    return handle.agent
  }

  async runAgentTurn(agent, text) {
    let eventError
    let stopErrorListener
    try {
      stopErrorListener = agent.ctx.on('agent/error', payload => {
        if (payload?.agent?.id === agent.id) eventError = payload.error
      })
      const beforeCount = agent.session.snapshotEvents().length
      agent.followup({
        id: randomUUID(),
        role: 'user',
        content: [{ type: 'text', text }],
        source: { kind: 'user' },
      })
      await agent.whenIdle()
      const turnEvents = agent.session.snapshotEvents().slice(beforeCount)
      const reply = assistantTexts(turnEvents).join('\n\n')
      if (reply.trim() === '') {
        const failure = turnFailure(turnEvents) ?? (eventError === undefined ? undefined : describeErrorChain(eventError))
        if (failure !== undefined) throw new ApiError(502, 'model-error', excerpt(failure))
      }
      return reply
    } finally {
      if (typeof stopErrorListener === 'function') stopErrorListener()
    }
  }

  async sendMessage(workspaceId, botId, textInput) {
    const workspace = this.workspace(workspaceId)
    const id = normalizeBotId(botId)
    const meta = await this.requireMeta(workspace, id)
    const text = requireText(textInput, 'text', MAX_MESSAGE, { multiline: true })
    if (this.busy.has(id)) throw new ApiError(409, 'bot-busy', 'The bot is still replying to the previous message')

    this.busy.add(id)
    try {
      const agent = await this.ensureAgent(meta, workspace)
      const reply = await this.runAgentTurn(agent, text)
      return {
        bot: { ...publicBot(meta), botMd: await this.readBotMd(workspace, id) },
        messages: historyOf(agent.session),
        tickets: this.ticketsForMeta(await this.readTicketStore(workspace), meta),
        reply,
      }
    } catch (error) {
      if (error instanceof ApiError) throw error
      throw new ApiError(502, 'chat-failed', excerpt(error?.message || String(error)))
    } finally {
      this.busy.delete(id)
    }
  }

  // ---------------------------------------------------------------------------
  // Group rooms
  // ---------------------------------------------------------------------------

  async readGroupMetaAt(dir, expectedId) {
    let raw
    try {
      raw = await readFile(join(dir, GROUP_META_FILE), 'utf8')
    } catch (error) {
      if (error?.code === 'ENOENT') throw new ApiError(404, 'group-not-found', 'Group not found')
      throw error
    }
    let meta
    try {
      meta = JSON.parse(raw)
    } catch {
      throw new ApiError(500, 'group-meta-invalid', 'Group metadata is not valid JSON')
    }
    if (meta === null || typeof meta !== 'object' || meta.id !== expectedId || typeof meta.name !== 'string'
      || !Array.isArray(meta.members) || typeof meta.createdAt !== 'string' || typeof meta.updatedAt !== 'string') {
      throw new ApiError(500, 'group-meta-invalid', 'Group metadata is incomplete')
    }
    for (const member of meta.members) {
      if (member === null || typeof member !== 'object' || typeof member.botId !== 'string'
        || typeof member.sessionId !== 'string' || !Number.isInteger(member.seen) || member.seen < 0) {
        throw new ApiError(500, 'group-meta-invalid', 'Group membership is invalid')
      }
    }
    return meta
  }

  async readGroupState(workspace, groupId) {
    const id = normalizeGroupId(groupId)
    const dir = this.groupDir(workspace, id)
    const meta = await this.readGroupMetaAt(dir, id)
    let rawMessages
    try {
      rawMessages = await readFile(join(dir, GROUP_MESSAGES_FILE), 'utf8')
    } catch (error) {
      if (error?.code === 'ENOENT') rawMessages = '[]'
      else throw error
    }
    let messages
    try {
      messages = JSON.parse(rawMessages)
    } catch {
      throw new ApiError(500, 'group-meta-invalid', 'Group messages are not valid JSON')
    }
    if (!Array.isArray(messages)) throw new ApiError(500, 'group-meta-invalid', 'Group messages are invalid')
    return { dir, meta, messages }
  }

  async persistGroupState(state) {
    await atomicWrite(join(state.dir, GROUP_MESSAGES_FILE), `${JSON.stringify(state.messages, null, 2)}\n`)
    await atomicWrite(join(state.dir, GROUP_META_FILE), `${JSON.stringify(state.meta, null, 2)}\n`)
  }

  async groupView(workspace, meta) {
    const members = []
    for (const member of meta.members) {
      try {
        const bot = await this.requireMeta(workspace, member.botId)
        members.push({ id: bot.id, name: bot.name, model: bot.model, controller: bot.controller === true })
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          members.push({ id: member.botId, name: member.botId, model: '', controller: false, missing: true })
        } else {
          throw error
        }
      }
    }
    return { id: meta.id, name: meta.name, members, createdAt: meta.createdAt, updatedAt: meta.updatedAt }
  }

  async listGroups(workspaceId) {
    const workspace = this.workspace(workspaceId)
    let entries
    try {
      entries = await readdir(this.groupsRoot(workspace), { withFileTypes: true })
    } catch (error) {
      if (error?.code === 'ENOENT') return { groups: [] }
      throw error
    }
    const groups = []
    for (const entry of entries) {
      if (!entry.isDirectory() || !GROUP_ID_RE.test(entry.name)) continue
      try {
        const meta = await this.readGroupMetaAt(join(this.groupsRoot(workspace), entry.name), entry.name)
        groups.push(await this.groupView(workspace, meta))
      } catch (error) {
        this.ctx.logger?.warn?.(`bot-studio: skipping unreadable group directory ${entry.name}: ${String(error?.message || error)}`)
      }
    }
    groups.sort((left, right) => String(right.updatedAt).localeCompare(String(left.updatedAt)))
    return { groups }
  }

  async createGroup(payload = {}) {
    const workspace = this.workspace(payload.workspaceId)
    const name = requireText(payload.name, 'name', MAX_NAME)
    if (!Array.isArray(payload.memberIds) || payload.memberIds.length < 2) {
      throw new ApiError(400, 'group-members-required', 'Select at least two Bots for a group')
    }
    if (payload.memberIds.length > MAX_GROUP_MEMBERS) {
      throw new ApiError(400, 'invalid-input', `A group may contain at most ${MAX_GROUP_MEMBERS} Bots`)
    }
    const memberIds = []
    for (const rawId of payload.memberIds) {
      const id = normalizeBotId(rawId)
      if (memberIds.includes(id)) throw new ApiError(400, 'invalid-input', 'A Bot may appear only once in a group')
      memberIds.push(id)
    }
    const selectedBots = []
    for (const botId of memberIds) selectedBots.push(await this.requireMeta(workspace, botId))
    const memberNames = new Set()
    for (const bot of selectedBots) {
      const key = bot.name.toLocaleLowerCase()
      if (memberNames.has(key)) {
        throw new ApiError(409, 'group-member-name-ambiguous', `A group cannot contain two Bots with the same name ("${bot.name}")`)
      }
      memberNames.add(key)
    }
    const existing = (await this.listGroups(workspace.id)).groups
    if (existing.some(group => group.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      throw new ApiError(409, 'group-name-exists', `A group named "${name}" already exists in this workspace`)
    }
    const id = `group-${randomUUID()}`
    const now = new Date().toISOString()
    const meta = {
      formatVersion: 1,
      id,
      name,
      members: memberIds.map(botId => ({ botId, sessionId: randomUUID(), seen: 0 })),
      createdAt: now,
      updatedAt: now,
    }
    const dir = this.groupDir(workspace, id)
    await mkdir(dir, { recursive: true })
    try {
      await atomicWrite(join(dir, GROUP_META_FILE), `${JSON.stringify(meta, null, 2)}\n`)
      await atomicWrite(join(dir, GROUP_MESSAGES_FILE), '[]\n')
    } catch (error) {
      await rm(dir, { recursive: true, force: true }).catch(() => {})
      throw error
    }
    return { group: await this.groupView(workspace, meta) }
  }

  async getGroup(workspaceId, groupId) {
    const workspace = this.workspace(workspaceId)
    const state = await this.readGroupState(workspace, groupId)
    return {
      group: await this.groupView(workspace, state.meta),
      messages: state.messages,
      tickets: sortTickets((await this.readTicketStore(workspace)).tickets),
    }
  }

  /**
   * Delete one group room: release its member agents, then remove its directory.
   *
   * Only the room is removed. Member Bots, their single chats, and the
   * workspace-wide ticket board are untouched, so tickets that reference the
   * group stay reviewable.
   */
  async deleteGroup(workspaceId, groupId) {
    const workspace = this.workspace(workspaceId)
    const gid = normalizeGroupId(groupId)
    if (this.busyGroups.has(gid)) {
      throw new ApiError(409, 'group-busy', 'This group is still waiting for a reply; delete it after the replies finish')
    }
    const dir = this.groupDir(workspace, gid)
    // readGroupState proves the directory exists and is a valid group before removal.
    await this.readGroupState(workspace, gid)
    for (const key of [...this.groupAgents.keys()]) {
      if (!key.startsWith(`${gid}:`)) continue
      const entry = this.groupAgents.get(key)
      this.groupAgents.delete(key)
      try {
        entry?.agent?.cancel({ kind: 'user' })
      } catch {
        // A stopping agent must not block removing the room.
      }
      await entry?.handle?.dispose().catch(() => {})
    }
    await rm(dir, { recursive: true, force: false })
    return { deleted: true, id: gid }
  }

  async ensureGroupAgent(group, member, meta, workspace) {
    if (this.disposed) throw new ApiError(503, 'service-stopping', 'Bot Studio is stopping')
    const key = `${group.id}:${meta.id}`
    const desiredController = meta.controller === true
    const cached = this.groupAgents.get(key)
    let existing = this.ctx.agents.get(member.sessionId)
    if (cached && existing === cached.agent && cached.controller === desiredController) {
      this.syncAgentModel(existing, meta)
      return existing
    }
    if (cached) {
      this.groupAgents.delete(key)
      if (cached.handle) await cached.handle.dispose().catch(() => {})
      existing = this.ctx.agents.get(member.sessionId)
    }
    if (existing) {
      await this.releaseStaleAgent(existing)
      existing = this.ctx.agents.get(member.sessionId)
      if (existing) throw new ApiError(409, 'bot-session-busy', 'This Bot is still live outside the current Bot Studio lifecycle; restart DSH or try again after it stops')
    }
    const inflight = this.groupEnsuring.get(key)
    if (inflight) return inflight
    const pending = this.createOrResumeGroupAgent(group, member, meta, workspace, key).finally(() => this.groupEnsuring.delete(key))
    this.groupEnsuring.set(key, pending)
    return pending
  }

  async createOrResumeGroupAgent(group, member, meta, workspace, key) {
    const setup = agentCtx => this.setupAgent(agentCtx, meta, workspace, { groupId: group.id })
    const agentOptions = {
      provider: meta.provider,
      model: meta.model,
      ...(meta.reasoningEffort === undefined ? {} : { reasoningEffort: meta.reasoningEffort }),
    }
    const persisted = await this.ctx.sessionPersistence.stat(member.sessionId)
    let handle
    if (persisted !== undefined) {
      handle = await this.ctx.agents.resume({ resumeSessionId: member.sessionId, agentOptions, setup })
    } else {
      handle = await this.ctx.agents.create({
        sessionId: member.sessionId,
        meta: { cwd: this.botDir(workspace, meta.id), origin: 'side' },
        agentOptions,
        setup,
      })
    }
    try {
      this.syncAgentModel(handle.agent, meta)
    } catch (error) {
      await handle.dispose().catch(() => {})
      throw error
    }
    if (this.disposed) {
      await handle.dispose().catch(() => {})
      throw new ApiError(503, 'service-stopping', 'Bot Studio is stopping')
    }
    Object.defineProperty(handle.agent, AGENT_HANDLE, { value: handle, configurable: true })
    this.groupAgents.set(key, { agent: handle.agent, handle, controller: meta.controller === true, botId: meta.id })
    return handle.agent
  }

  async replyToGroupMention(workspace, state, target) {
    const meta = await this.requireMeta(workspace, target.id)
    const member = state.meta.members.find(item => item.botId === meta.id)
    if (member === undefined) throw new ApiError(409, 'group-membership-changed', 'The mentioned Bot is no longer in this group')
    const agent = await this.ensureGroupAgent(state.meta, member, meta, workspace)
    const seen = Math.max(0, Math.min(Number(member.seen) || 0, state.messages.length))
    const unseen = state.messages.slice(seen)
      .filter(message => !(message.role === 'assistant' && message.authorId === meta.id))
    const clipped = unseen.length > 24 ? unseen.slice(-24) : unseen
    const transcript = clipped.map(message => {
      const author = message.role === 'user' ? '用户' : String(message.authorName || 'Bot')
      return `${author}：${oneLine(message.text, 3000)}`
    }).join('\n')
    const prompt = [
      `[Bot Studio 群聊「${state.meta.name}」]`,
      `你在群聊中被明确 @ 提到了。只有你（${meta.name}）是本轮需要回复的 Bot，不要替其他 Bot 发言。`,
      unseen.length > clipped.length ? '（更早的消息已省略）' : '',
      '群聊消息如下（按时间顺序）：',
      transcript,
      '',
      `请以「${meta.name}」的身份直接回复这条群聊消息，不要复述本说明。需要操作工单时，只调用你实际可用的 studio_* 工具。`,
    ].filter(Boolean).join('\n')
    const reply = await this.runAgentTurn(agent, prompt)
    const now = new Date().toISOString()
    if (reply.trim() !== '') {
      state.messages.push({
        id: randomUUID(),
        role: 'assistant',
        authorId: meta.id,
        authorName: meta.name,
        text: reply,
        mentions: [],
        createdAt: now,
      })
    }
    member.seen = state.messages.length
    state.meta.updatedAt = now
    await this.persistGroupState(state)
    return reply
  }

  async sendGroupMessage(workspaceId, groupId, textInput) {
    const workspace = this.workspace(workspaceId)
    const gid = normalizeGroupId(groupId)
    const text = requireText(textInput, 'text', MAX_MESSAGE, { multiline: true })
    if (this.busyGroups.has(gid)) throw new ApiError(409, 'group-busy', 'This group is still waiting for a reply')
    this.busyGroups.add(gid)
    try {
      const state = await this.readGroupState(workspace, gid)
      const memberMetas = []
      for (const member of state.meta.members) {
        try {
          memberMetas.push(await this.requireMeta(workspace, member.botId))
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 404) throw error
        }
      }
      // Only explicitly mentioned members are ever invoked. Never fan out to the room.
      const targets = mentionedBots(text, memberMetas)
      const now = new Date().toISOString()
      state.messages.push({
        id: randomUUID(),
        role: 'user',
        authorId: null,
        authorName: '',
        text,
        mentions: targets.map(target => target.name),
        createdAt: now,
      })
      state.meta.updatedAt = now
      await this.persistGroupState(state)

      const errors = []
      for (const target of targets) {
        try {
          await this.replyToGroupMention(workspace, state, target)
        } catch (error) {
          errors.push({
            botId: target.id,
            bot: target.name,
            code: error instanceof ApiError ? error.code : 'group-reply-failed',
            message: excerpt(error instanceof ApiError ? error.message : String(error?.message || error)),
          })
        }
      }
      return {
        group: await this.groupView(workspace, state.meta),
        messages: state.messages,
        tickets: sortTickets((await this.readTicketStore(workspace)).tickets),
        errors,
      }
    } finally {
      this.busyGroups.delete(gid)
    }
  }

  // ---------------------------------------------------------------------------
  // Task tickets
  // ---------------------------------------------------------------------------

  emptyTicketStore() {
    return { formatVersion: 1, nextNumber: 1, tickets: [] }
  }

  async readTicketStore(workspace) {
    let raw
    try {
      raw = await readFile(this.ticketsFile(workspace), 'utf8')
    } catch (error) {
      if (error?.code === 'ENOENT') return this.emptyTicketStore()
      throw error
    }
    let data
    try {
      data = JSON.parse(raw)
    } catch {
      throw new ApiError(500, 'ticket-store-invalid', 'Ticket storage is not valid JSON')
    }
    if (data === null || typeof data !== 'object' || !Array.isArray(data.tickets) || !Number.isInteger(data.nextNumber) || data.nextNumber < 1) {
      throw new ApiError(500, 'ticket-store-invalid', 'Ticket storage is invalid')
    }
    return data
  }

  readTicketStoreSync(workspace) {
    let raw
    try {
      raw = readFileSync(this.ticketsFile(workspace), 'utf8')
    } catch (error) {
      if (error?.code === 'ENOENT') return this.emptyTicketStore()
      throw error
    }
    const data = JSON.parse(raw)
    if (data === null || typeof data !== 'object' || !Array.isArray(data.tickets)) return this.emptyTicketStore()
    return data
  }

  async writeTicketStore(workspace, store) {
    await mkdir(this.studioRoot(workspace), { recursive: true })
    await atomicWrite(this.ticketsFile(workspace), `${JSON.stringify(store, null, 2)}\n`)
  }

  withTicketLock(task) {
    const run = this.ticketQueue.then(task, task)
    this.ticketQueue = run.catch(() => {})
    return run
  }

  ticketsForMeta(store, meta) {
    const sorted = sortTickets(Array.isArray(store.tickets) ? store.tickets : [])
    return meta.controller === true ? sorted : sorted.filter(ticket => ticket.assigneeBotId === meta.id)
  }

  async listTickets(workspaceId) {
    const workspace = this.workspace(workspaceId)
    return { tickets: sortTickets((await this.readTicketStore(workspace)).tickets) }
  }

  findTicket(store, id) {
    const ticketId = normalizeTicketId(id)
    const ticket = store.tickets.find(item => item.id === ticketId)
    if (ticket === undefined) throw new ApiError(404, 'ticket-not-found', `Ticket ${ticketId} was not found`)
    return ticket
  }

  ticketPrompt(workspace, meta) {
    let store
    try {
      store = this.readTicketStoreSync(workspace)
    } catch {
      return ''
    }
    const relevant = sortTickets(store.tickets).filter(ticket => ticket.status !== 'done'
      && (meta.controller === true || ticket.assigneeBotId === meta.id))
    if (relevant.length === 0) return ''
    const lines = ['Bot Studio task tickets (authoritative, persisted state; use studio_* tools to change them):']
    for (const ticket of relevant.slice(-20)) {
      lines.push(`- ${ticket.id} [${ticket.status}] ${oneLine(ticket.title, 200)} | assignee: ${ticket.assignee}`)
      lines.push(`  description: ${oneLine(ticket.description, 1200)}`)
      lines.push(`  acceptance: ${(Array.isArray(ticket.acceptance) ? ticket.acceptance : []).map(item => oneLine(item, 400)).join(' | ')}`)
      if (ticket.assigneeBotId === meta.id) lines.push('  [assigned to you]')
      if (ticket.evidence) lines.push(`  submitted evidence: ${oneLine(ticket.evidence, 800)}`)
      if (ticket.status === 'returned' && ticket.feedback) lines.push(`  return feedback: ${oneLine(ticket.feedback, 600)}`)
    }
    if (meta.controller === true) {
      lines.push('You are the controller Bot. When asked to assign work, call studio_assign. For a pending_acceptance ticket, review the evidence and call studio_review_ticket with decision approve or return. Do not claim success unless the tool result confirms it.')
    }
    if (relevant.some(ticket => ticket.assigneeBotId === meta.id)) {
      lines.push('You are assigned one or more tickets. Call studio_start_ticket before working, then call studio_submit_ticket with concrete evidence (a file path or a clear text explanation). Do not change another Bot\'s ticket.')
    }
    return lines.join('\n')
  }

  async createTicket(workspace, args, creatorMeta, groupId) {
    if (creatorMeta.controller !== true) throw new ApiError(403, 'controller-only', 'Only the controller Bot can create tickets with studio_assign')
    const input = args !== null && typeof args === 'object' && !Array.isArray(args) ? args : {}
    const title = requireText(input.title, 'title', MAX_TICKET_TITLE)
    const description = requireText(input.description, 'description', MAX_TICKET_DESCRIPTION, { multiline: true })
    const acceptance = requireAcceptance(input.acceptance)
    const assigneeInput = requireText(input.assignee, 'assignee', MAX_NAME)
    const metas = await this.listBotMetas(workspace)
    const exactMatches = metas.filter(meta => meta.name === assigneeInput)
    const matches = exactMatches.length > 0
      ? exactMatches
      : metas.filter(meta => meta.name.toLocaleLowerCase() === assigneeInput.toLocaleLowerCase())
    if (matches.length === 0) throw new ApiError(404, 'assignee-not-found', `No Bot named "${assigneeInput}" exists in this workspace`)
    if (matches.length > 1) {
      throw new ApiError(409, 'assignee-ambiguous', `More than one Bot is named "${assigneeInput}"; rename the duplicates or use a unique assignee name`)
    }
    const target = matches[0]
    return this.withTicketLock(async () => {
      const store = await this.readTicketStore(workspace)
      const now = new Date().toISOString()
      const ticket = {
        id: `T-${String(store.nextNumber).padStart(4, '0')}`,
        title,
        description,
        acceptance,
        assignee: target.name,
        assigneeBotId: target.id,
        createdBy: creatorMeta.name,
        createdByBotId: creatorMeta.id,
        ...(typeof groupId === 'string' ? { groupId } : {}),
        status: 'pending',
        evidence: null,
        feedback: null,
        createdAt: now,
        updatedAt: now,
        submittedAt: null,
        reviewedAt: null,
        history: [{ at: now, from: null, to: 'pending', by: creatorMeta.name }],
      }
      store.nextNumber += 1
      store.tickets.push(ticket)
      await this.writeTicketStore(workspace, store)
      return ticket
    })
  }

  async assertTicketActor(workspace, ticket, actorBotId, role) {
    if (actorBotId === undefined) return
    const actor = await this.requireMeta(workspace, actorBotId)
    if (role === 'controller' && actor.controller !== true) {
      throw new ApiError(403, 'controller-only', 'Only the controller Bot can review tickets')
    }
    if (role === 'assignee' && actor.id !== ticket.assigneeBotId) {
      throw new ApiError(403, 'ticket-forbidden', 'Only the assigned Bot can update this ticket')
    }
  }

  transitionTicket(ticket, to, by) {
    const now = new Date().toISOString()
    const from = ticket.status
    ticket.status = to
    ticket.updatedAt = now
    if (!Array.isArray(ticket.history)) ticket.history = []
    ticket.history.push({ at: now, from, to, by })
  }

  async startTicket(workspaceId, ticketId, actorBotId) {
    const workspace = this.workspace(workspaceId)
    return this.withTicketLock(async () => {
      const store = await this.readTicketStore(workspace)
      const ticket = this.findTicket(store, ticketId)
      await this.assertTicketActor(workspace, ticket, actorBotId, 'assignee')
      if (ticket.status !== 'pending' && ticket.status !== 'returned') {
        throw new ApiError(409, 'invalid-transition', `Ticket ${ticket.id} cannot start from status ${ticket.status}`)
      }
      const actor = actorBotId === undefined ? undefined : await this.requireMeta(workspace, actorBotId)
      this.transitionTicket(ticket, 'in_progress', actor?.name ?? 'user')
      await this.writeTicketStore(workspace, store)
      return { ticket, tickets: sortTickets(store.tickets) }
    })
  }

  async submitTicket(workspaceId, ticketId, evidenceInput, actorBotId) {
    const workspace = this.workspace(workspaceId)
    const evidence = requireText(evidenceInput, 'evidence', MAX_TICKET_EVIDENCE, { multiline: true })
    return this.withTicketLock(async () => {
      const store = await this.readTicketStore(workspace)
      const ticket = this.findTicket(store, ticketId)
      await this.assertTicketActor(workspace, ticket, actorBotId, 'assignee')
      if (ticket.status !== 'in_progress') {
        throw new ApiError(409, 'invalid-transition', `Ticket ${ticket.id} must be in_progress before submission (current: ${ticket.status})`)
      }
      const now = new Date().toISOString()
      const actor = actorBotId === undefined ? undefined : await this.requireMeta(workspace, actorBotId)
      ticket.evidence = evidence
      ticket.feedback = null
      ticket.submittedAt = now
      ticket.reviewedAt = null
      this.transitionTicket(ticket, 'pending_acceptance', actor?.name ?? 'user')
      await this.writeTicketStore(workspace, store)
      return { ticket, tickets: sortTickets(store.tickets) }
    })
  }

  async reviewTicket(workspaceId, ticketId, decision, feedbackInput, actorBotId) {
    const workspace = this.workspace(workspaceId)
    if (decision !== 'approve' && decision !== 'return') {
      throw new ApiError(400, 'invalid-input', 'decision must be approve or return')
    }
    if (feedbackInput !== undefined && feedbackInput !== null && typeof feedbackInput !== 'string') {
      throw new ApiError(400, 'invalid-input', 'feedback must be a string')
    }
    const feedback = typeof feedbackInput === 'string' && feedbackInput.trim() !== ''
      ? feedbackInput.replace(/\r\n?/g, '\n').trim()
      : ''
    if (feedback.length > 2000) throw new ApiError(400, 'invalid-input', 'feedback is too long (max 2000 characters)')
    return this.withTicketLock(async () => {
      const store = await this.readTicketStore(workspace)
      const ticket = this.findTicket(store, ticketId)
      await this.assertTicketActor(workspace, ticket, actorBotId, 'controller')
      if (ticket.status !== 'pending_acceptance') {
        throw new ApiError(409, 'invalid-transition', `Ticket ${ticket.id} is not awaiting acceptance (current: ${ticket.status})`)
      }
      const now = new Date().toISOString()
      const actor = actorBotId === undefined ? undefined : await this.requireMeta(workspace, actorBotId)
      ticket.feedback = decision === 'return' ? feedback : null
      ticket.reviewedAt = now
      this.transitionTicket(ticket, decision === 'approve' ? 'done' : 'returned', actor?.name ?? 'user')
      await this.writeTicketStore(workspace, store)
      return { ticket, tickets: sortTickets(store.tickets) }
    })
  }

  // ---------------------------------------------------------------------------
  // Agent-scoped tools
  // ---------------------------------------------------------------------------

  registerStudioTools(agentCtx, meta, workspace, groupId) {
    const output = {
      schema: {
        type: 'object',
        additionalProperties: true,
        properties: { ticket: { type: 'object', additionalProperties: true } },
        required: ['ticket'],
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    }
    const ticketIdParameter = {
      ticket_id: { type: 'string', description: 'Exact ticket id such as "T-0001".' },
    }

    // Assignee tools are available to every Bot agent for its own tickets.
    agentCtx.tools.register({
      name: 'studio_start_ticket',
      host: 'independent',
      description: 'Start work on a task ticket assigned to this Bot. Allowed only when the ticket is pending or returned, and only by its assignee. This moves the ticket to in_progress.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: ticketIdParameter,
        required: ['ticket_id'],
      },
      output,
      execute: async args => {
        const ticket = await this.startTicket(workspace.id, args?.ticket_id, meta.id)
        return { ticket: ticket.ticket }
      },
    })
    agentCtx.tools.register({
      name: 'studio_submit_ticket',
      host: 'independent',
      description: 'Submit completion evidence for a task ticket assigned to this Bot. The ticket must first be in_progress. Evidence must name a file path or give a clear text explanation. This moves the ticket to pending_acceptance.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ...ticketIdParameter,
          evidence: { type: 'string', description: 'Required. A file path or a clear text description of the evidence produced.' },
        },
        required: ['ticket_id', 'evidence'],
      },
      output,
      execute: async args => {
        const result = await this.submitTicket(workspace.id, args?.ticket_id, args?.evidence, meta.id)
        return { ticket: result.ticket }
      },
    })

    if (meta.controller !== true) return

    agentCtx.tools.register({
      name: 'studio_assign',
      host: 'independent',
      description: 'Create a persistent task ticket assigned to an existing Bot by name. Available only to the workspace controller Bot. Use this whenever asked to assign or delegate work to a Bot; the ticket starts in pending status.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          title: { type: 'string', description: 'Short ticket title.' },
          assignee: { type: 'string', description: 'Exact name of an existing Bot in this workspace (not a bot id).' },
          acceptance: { type: 'array', items: { type: 'string' }, description: 'Non-empty list of concrete acceptance criteria.' },
          description: { type: 'string', description: 'What the assignee must do, with enough detail to complete the work.' },
        },
        required: ['title', 'assignee', 'acceptance', 'description'],
      },
      output,
      execute: async args => {
        const current = await this.requireMeta(workspace, meta.id)
        const ticket = await this.createTicket(workspace, args, current, groupId)
        return { ticket }
      },
    })
    agentCtx.tools.register({
      name: 'studio_review_ticket',
      host: 'independent',
      description: 'Review a ticket in pending_acceptance as the workspace controller Bot. Use decision "approve" to move it to done, or "return" to send it back to returned with optional feedback.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ...ticketIdParameter,
          decision: { type: 'string', enum: ['approve', 'return'], description: 'approve moves the ticket to done; return moves it to returned.' },
          feedback: { type: 'string', description: 'Optional feedback for the assignee, especially when returning the ticket.' },
        },
        required: ['ticket_id', 'decision'],
      },
      output,
      execute: async args => {
        const current = await this.requireMeta(workspace, meta.id)
        const result = await this.reviewTicket(workspace.id, args?.ticket_id, args?.decision, args?.feedback, current.id)
        return { ticket: result.ticket }
      },
    })
  }
}
