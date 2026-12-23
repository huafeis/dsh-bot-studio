/**
 * Built-in Bot presets. The Markdown files are the immutable source of truth:
 * creating a Bot from a template copies the text into that Bot's own BOT.md.
 */
import { readFile } from 'node:fs/promises'

const TEMPLATES_ROOT = new URL('../templates/', import.meta.url)
const TEMPLATE_FILE_RE = /^[a-z0-9][a-z0-9-]*\.md$/

export async function listBotTemplates() {
  let index
  try {
    index = JSON.parse(await readFile(new URL('index.json', TEMPLATES_ROOT), 'utf8'))
  } catch (error) {
    throw new Error(`Bot template index is unavailable: ${error?.message || String(error)}`)
  }
  if (index === null || typeof index !== 'object' || index.formatVersion !== 1 || !Array.isArray(index.templates)) {
    throw new Error('Bot template index is invalid')
  }
  const seen = new Set()
  const templates = []
  for (const entry of index.templates) {
    if (entry === null || typeof entry !== 'object' || typeof entry.id !== 'string' || entry.id === ''
      || typeof entry.name !== 'string' || entry.name === '' || typeof entry.file !== 'string'
      || !TEMPLATE_FILE_RE.test(entry.file) || seen.has(entry.id)) {
      throw new Error('Bot template index contains an invalid or duplicate entry')
    }
    seen.add(entry.id)
    const botMd = await readFile(new URL(entry.file, TEMPLATES_ROOT), 'utf8')
    if (botMd.trim() === '') throw new Error(`Bot template "${entry.id}" is empty`)
    templates.push({
      id: entry.id,
      name: entry.name,
      description: typeof entry.description === 'string' ? entry.description : '',
      modelSuggestion: typeof entry.modelSuggestion === 'string' && entry.modelSuggestion !== '' ? entry.modelSuggestion : 'default',
      controller: entry.controller === true,
      botMd,
    })
  }
  return templates
}

export async function findBotTemplate(id) {
  if (typeof id !== 'string' || id === '') return undefined
  return (await listBotTemplates()).find(template => template.id === id)
}
