/** Host half of bot-studio: roster persistence, Agent sessions, and the API. */
import { BotStudioService } from './service.js'
import { API_PREFIX, BRIDGE_PATH, BotStudioRoutes } from './routes.js'

export const name = 'bot-studio'
export const inject = ['agents', 'llm', 'systemPrompt', 'tools', 'workspaceRegistry', 'sessionPersistence', 'agentDefaultModel']

export function apply(ctx) {
  const service = new BotStudioService(ctx)
  const routes = new BotStudioRoutes(service)
  ctx.effect(() => () => service.dispose(), 'bot-studio: lifecycle')

  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(() => webCtx.webServer.register({
      kind: 'prefix',
      path: API_PREFIX,
      auth: 'required',
      handler: (req, res) => routes.handleHttp(req, res),
    }), 'bot-studio: HTTP API')
  })

  // Desktop's static page uses DSH's authenticated in-process fetch bridge.
  // The browser client prefers the HTTP API above and falls back to this.
  ctx.inject(['connection'], (connectionCtx) => {
    connectionCtx.effect(() => connectionCtx.connection.fetch.register({
      path: BRIDGE_PATH,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: request => routes.handleBridge(request),
    }), 'bot-studio: desktop fetch bridge')
  })
}
