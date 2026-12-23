/** Transport adapters for Bot Studio's roster and single-chat API. */
import { ApiError } from './service.js'

export const API_PREFIX = '/bot-studio/api'
export const BRIDGE_PATH = '/api/bot-studio'
const MAX_BODY_BYTES = 256 * 1024

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

function errorResponse(error) {
  if (error instanceof ApiError) {
    return jsonResponse({ ok: false, error: { code: error.code, message: error.message } }, error.status)
  }
  return jsonResponse({ ok: false, error: { code: 'internal-error', message: 'Bot Studio request failed' } }, 500)
}

async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new ApiError(413, 'body-too-large', 'Request body is too large')
    chunks.push(chunk)
  }
  if (chunks.length === 0) return {}
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('body must be a JSON object')
    }
    return parsed
  } catch {
    throw new ApiError(400, 'invalid-json', 'Request body must be a JSON object')
  }
}

function writeHttpJson(res, status, body) {
  if (res.destroyed || res.writableEnded) return
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(JSON.stringify(body))
}

/** Maps one high-level action to the Host service. Shared by HTTP and Desktop bridge. */
export class BotStudioRoutes {
  constructor(service) {
    this.service = service
  }

  async runAction(action, payload = {}) {
    if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) payload = {}
    switch (action) {
      case 'catalog':
        return this.service.getCatalog()
      case 'sessionContext':
        return this.service.currentSessionModel()
      case 'listTemplates':
        return this.service.listTemplates()
      case 'openWorkspacePath':
        return this.service.openWorkspacePath(payload.path)
      case 'listBots':
        return this.service.listBots(payload.workspaceId)
      case 'createBot':
        return this.service.createBot(payload)
      case 'getBot':
        return this.service.getBot(payload.workspaceId, payload.botId)
      case 'updateBot':
        return this.service.updateBot(payload.workspaceId, payload.botId, payload)
      case 'deleteBot':
        return this.service.deleteBot(payload.workspaceId, payload.botId)
      case 'sendMessage':
        return this.service.sendMessage(payload.workspaceId, payload.botId, payload.text)
      case 'listGroups':
        return this.service.listGroups(payload.workspaceId)
      case 'createGroup':
        return this.service.createGroup(payload)
      case 'getGroup':
        return this.service.getGroup(payload.workspaceId, payload.groupId)
      case 'deleteGroup':
        return this.service.deleteGroup(payload.workspaceId, payload.groupId)
      case 'sendGroupMessage':
        return this.service.sendGroupMessage(payload.workspaceId, payload.groupId, payload.text)
      case 'listTickets':
        return this.service.listTickets(payload.workspaceId)
      case 'startTicket':
        return this.service.startTicket(payload.workspaceId, payload.ticketId)
      case 'submitTicket':
        return this.service.submitTicket(payload.workspaceId, payload.ticketId, payload.evidence)
      case 'reviewTicket':
        return this.service.reviewTicket(payload.workspaceId, payload.ticketId, payload.decision, payload.feedback)
      default:
        throw new ApiError(404, 'unknown-action', 'Unknown Bot Studio action')
    }
  }

  async handleHttp(req, res) {
    try {
      const method = (req.method || 'GET').toUpperCase()
      const url = new URL(req.url || '/', 'http://dsh.internal')
      if (url.pathname !== API_PREFIX && !url.pathname.startsWith(`${API_PREFIX}/`)) {
        throw new ApiError(404, 'not-found', 'Route not found')
      }
      const rawRest = url.pathname.slice(API_PREFIX.length)
      const rest = rawRest === '' || rawRest === '/' ? [] : rawRest.slice(1).split('/')
      let segments
      try {
        segments = rest.map(segment => decodeURIComponent(segment))
      } catch {
        throw new ApiError(400, 'invalid-url', 'Invalid URL encoding')
      }

      let payload = {}
      if (method !== 'GET' && method !== 'HEAD') {
        payload = await readJsonBody(req)
      }
      const query = Object.fromEntries(url.searchParams.entries())
      let result

      if (segments.length === 1 && segments[0] === 'catalog' && method === 'GET') {
        result = await this.runAction('catalog')
      } else if (segments.length === 1 && segments[0] === 'session' && method === 'GET') {
        result = await this.runAction('sessionContext')
      } else if (segments.length === 1 && segments[0] === 'workspaces' && method === 'POST') {
        result = await this.runAction('openWorkspacePath', payload)
      } else if (segments.length === 1 && segments[0] === 'templates' && method === 'GET') {
        result = await this.runAction('listTemplates')
      } else if (segments.length === 1 && segments[0] === 'bots' && method === 'GET') {
        result = await this.runAction('listBots', { workspaceId: query.workspaceId })
      } else if (segments.length === 1 && segments[0] === 'bots' && method === 'POST') {
        result = await this.runAction('createBot', payload)
      } else if (segments.length === 2 && segments[0] === 'bots' && method === 'GET') {
        result = await this.runAction('getBot', { workspaceId: query.workspaceId, botId: segments[1] })
      } else if (segments.length === 2 && segments[0] === 'bots' && method === 'PATCH') {
        result = await this.runAction('updateBot', { ...payload, workspaceId: payload.workspaceId ?? query.workspaceId, botId: segments[1] })
      } else if (segments.length === 2 && segments[0] === 'bots' && method === 'DELETE') {
        result = await this.runAction('deleteBot', { workspaceId: payload.workspaceId ?? query.workspaceId, botId: segments[1] })
      } else if (segments.length === 3 && segments[0] === 'bots' && segments[2] === 'messages' && method === 'POST') {
        result = await this.runAction('sendMessage', { ...payload, botId: segments[1] })
      } else if (segments.length === 1 && segments[0] === 'groups' && method === 'GET') {
        result = await this.runAction('listGroups', { workspaceId: query.workspaceId })
      } else if (segments.length === 1 && segments[0] === 'groups' && method === 'POST') {
        result = await this.runAction('createGroup', payload)
      } else if (segments.length === 2 && segments[0] === 'groups' && method === 'GET') {
        result = await this.runAction('getGroup', { workspaceId: query.workspaceId, groupId: segments[1] })
      } else if (segments.length === 2 && segments[0] === 'groups' && method === 'DELETE') {
        result = await this.runAction('deleteGroup', { workspaceId: payload.workspaceId ?? query.workspaceId, groupId: segments[1] })
      } else if (segments.length === 3 && segments[0] === 'groups' && segments[2] === 'messages' && method === 'POST') {
        result = await this.runAction('sendGroupMessage', { ...payload, groupId: segments[1] })
      } else if (segments.length === 1 && segments[0] === 'tickets' && method === 'GET') {
        result = await this.runAction('listTickets', { workspaceId: query.workspaceId })
      } else if (segments.length === 3 && segments[0] === 'tickets' && segments[2] === 'start' && method === 'POST') {
        result = await this.runAction('startTicket', { ...payload, workspaceId: payload.workspaceId ?? query.workspaceId, ticketId: segments[1] })
      } else if (segments.length === 3 && segments[0] === 'tickets' && segments[2] === 'submit' && method === 'POST') {
        result = await this.runAction('submitTicket', { ...payload, workspaceId: payload.workspaceId ?? query.workspaceId, ticketId: segments[1] })
      } else if (segments.length === 3 && segments[0] === 'tickets' && segments[2] === 'review' && method === 'POST') {
        result = await this.runAction('reviewTicket', { ...payload, workspaceId: payload.workspaceId ?? query.workspaceId, ticketId: segments[1] })
      } else {
        throw new ApiError(404, 'not-found', 'Route not found')
      }
      writeHttpJson(res, 200, { ok: true, ...result })
    } catch (error) {
      if (!(error instanceof ApiError)) {
        this.service.ctx.logger?.warn?.(`bot-studio: API request failed: ${String(error?.stack || error)}`)
      }
      const status = error instanceof ApiError ? error.status : 500
      writeHttpJson(res, status, error instanceof ApiError
        ? { ok: false, error: { code: error.code, message: error.message } }
        : { ok: false, error: { code: 'internal-error', message: 'Bot Studio request failed' } })
    }
  }

  async handleBridge(request) {
    try {
      if (request.method !== 'POST') return jsonResponse({ ok: false, error: { code: 'method-not-allowed', message: 'Use POST' } }, 405)
      let body
      try {
        body = await request.json()
      } catch {
        throw new ApiError(400, 'invalid-json', 'Request body must be JSON')
      }
      if (body === null || typeof body !== 'object' || typeof body.action !== 'string') {
        throw new ApiError(400, 'invalid-input', 'Missing action')
      }
      const result = await this.runAction(body.action, body.payload ?? {})
      return jsonResponse({ ok: true, ...result })
    } catch (error) {
      return errorResponse(error)
    }
  }
}
