/**
 * Manifest integrity check, kept in the repository (not in the npm package).
 * Run with: node tests/manifest.test.mjs
 */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function walk(directory) {
  const files = []
  for (const entry of readdirSync(directory)) {
    if (entry === 'node_modules' || entry === '.git' || entry === 'tests') continue
    const full = join(directory, entry)
    if (statSync(full).isDirectory()) files.push(...walk(full))
    else if (!entry.endsWith('.tgz')) files.push(full)
  }
  return files
}

const files = walk(root)
const problems = []

for (const file of files) {
  const bytes = readFileSync(file)
  const label = relative(root, file)
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    problems.push(`${label}: starts with a UTF-8 BOM`)
  }
  if (label.endsWith('.json')) {
    try {
      JSON.parse(bytes.toString('utf8'))
    } catch (error) {
      problems.push(`${label}: strict JSON.parse failed — ${error.message}`)
    }
  }
}

assert.deepEqual(problems, [], `manifest problems:\n${problems.join('\n')}`)

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
assert.equal(pkg.type, 'module')
assert.equal(pkg.main, 'lib/index.js')
assert.ok(pkg.exports?.['.'])
assert.ok(pkg.exports?.['./client'])
assert.ok(pkg.exports?.['./locale/*.json'])
assert.ok(pkg.exports?.['./icon'])
assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml')
assert.equal(pkg.dsh?.client?.platform, 'web')
assert.ok(pkg.engines?.dsh)
assert.equal(pkg.private, undefined, 'a published package must not be private')

const patch = readFileSync(join(root, 'cordis.patch.yml'), 'utf8')
assert.match(patch, new RegExp(`name:\\s*'?${pkg.name}'?`))

const client = readFileSync(join(root, 'lib', 'client.js'), 'utf8')
assert.match(client, new RegExp(`id:\\s*'${pkg.name}'`), 'the client module id must equal the package name')

console.log(`manifest test: PASS (${files.length} files)`)
