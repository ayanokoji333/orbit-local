import http from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { run, ollama, model, cloudModel, modes, colors, fields } from './agent.mjs'
import { networks, check, BufferClient, preparePost, supported } from './social.mjs'
import { html, validateCopy } from './site.mjs'

const host = '127.0.0.1'
const port = Number(process.env.ORBIT_PORT || 4780)
const address = 'http://' + host + ':' + port
const base = process.env.ORBIT_DIR || join(process.env.LOCALAPPDATA || homedir(), 'OrbitLocal')
const assets = {
  '/': ['index.html', 'text/html'],
  '/app.js': ['app.js', 'text/javascript'],
  '/style.css': ['style.css', 'text/css'],
  '/orbit.svg': ['orbit.svg', 'image/svg+xml'],
}
const collections = ['chats', 'sites', 'posts', 'routines']
const security =
  "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'; connect-src 'self'"
const clean = (s, n = 5000) => (typeof s === 'string' ? s.trim().slice(0, n) : '')
const time = () => new Date().toISOString()

export function nextTime(rule, now = new Date()) {
  check(
    ['daily', 'weekdays', 'weekly'].includes(rule.frequency) && /^([01]\d|2[0-3]):[0-5]\d$/.test(rule.at),
    'Pick a valid time and frequency.',
  )
  const target = new Date(now)
  const [h, m] = rule.at.split(':').map(Number)
  target.setHours(h, m, 0, 0)
  const day = Number(rule.day)
  check(
    rule.frequency !== 'weekly' || (Number.isInteger(day) && day >= 0 && day < 7),
    'Choose a day of the week.',
  )
  while (
    target <= now ||
    (rule.frequency === 'weekdays' && [0, 6].includes(target.getDay())) ||
    (rule.frequency === 'weekly' && target.getDay() !== day)
  )
    target.setDate(target.getDate() + 1)
  return target.toISOString()
}

export function createApp({ database = ':memory:', request = fetch, worker = run } = {}) {
  const db = new DatabaseSync(database)
  db.exec(
    'CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, kind TEXT NOT NULL, value TEXT NOT NULL, updated TEXT NOT NULL)',
  )
  const all = (kind) =>
    db
      .prepare('SELECT value FROM items WHERE kind=? ORDER BY updated DESC')
      .all(kind)
      .map((row) => JSON.parse(row.value))
  const get = (kind, id) => {
    const row = db.prepare('SELECT value FROM items WHERE kind=? AND id=?').get(kind, clean(id, 50))
    check(row, 'Could not find this item. Refresh the page.')
    return JSON.parse(row.value)
  }
  const save = (kind, item) => {
    item.id ??= randomUUID()
    item.updated = time()
    db.prepare('INSERT OR REPLACE INTO items VALUES(?,?,?,?)').run(
      item.id,
      kind,
      JSON.stringify(item),
      item.updated,
    )
    return item
  }
  for (const post of all('posts')) if (post.state === 'sending') save('posts', { ...post, state: 'unknown' })
  let cloudKey = process.env.XAI_API_KEY || process.env.GROK_API_KEY || ''
  let bufferKey = process.env.BUFFER_API_KEY || ''
  let channels = [],
    active = null
  const pending = new Set()
  async function models() {
    try {
      const r = await request(ollama + '/api/tags', { signal: AbortSignal.timeout(2400) })
      return (await r.json()).models.some((m) => m.name === model || m.name === model + ':latest')
    } catch {
      return false
    }
  }
  async function state() {
    return {
      ...Object.fromEntries(collections.map((k) => [k, all(k)])),
      networks,
      supported,
      model,
      cloudModel,
      colors,
      fields,
      online: await models(),
      connected: !!bufferKey,
      cloud: !!cloudKey,
      channels,
      busy: !!active,
    }
  }
  async function task(input, scheduled = false) {
    check(!active, 'A task is already running. Try again in a moment.')
    const text = clean(input.text, 5001)
    const thread = input.chat
      ? get('chats', input.chat)
      : { id: randomUUID(), title: text.slice(0, 64), messages: [] }
    const prior = all('sites').find((s) => s.chat === thread.id)
    const provider = scheduled ? 'local' : input.provider || 'local'
    check(provider !== 'grok' || input.cloudConsent === true, 'Confirm sending this task to Grok first.')
    const control = new AbortController()
    active = { control, scheduled }
    try {
      const result = await worker({
        text,
        mode: input.mode,
        selection: input.selection,
        history: thread.messages,
        prior,
        provider,
        key: cloudKey,
        signal: control.signal,
        request,
      })
      check(!control.signal.aborted, 'Generation stopped.')
      if (result.site) validateCopy(result.site.copy)
      const answer = { role: 'assistant', content: result.content, mode: result.mode, provider }
      db.exec('BEGIN IMMEDIATE')
      try {
        if (result.site) answer.site = save('sites', { ...result.site, chat: thread.id }).id
        answer.posts = result.posts.map((post) => save('posts', { ...post, chat: thread.id }).id)
        thread.messages.push({ role: 'user', content: text }, answer)
        save('chats', thread)
        db.exec('COMMIT')
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
      return { chat: thread.id }
    } finally {
      active = null
    }
  }
  async function tick(manualId) {
    if (active) {
      check(!manualId, 'A task is already running.')
      return
    }
    const due = manualId
      ? get('routines', manualId)
      : all('routines').find((r) => r.enabled && r.next <= time())
    if (!due) return
    save('routines', { ...due, next: manualId ? due.next : nextTime(due), last: 'Running' })
    let status
    const text = due.text.replaceAll(
      '{{date}}',
      new Date().toLocaleDateString('en-IN', { dateStyle: 'full' }),
    )
    try {
      const result = await task({ ...due, chat: undefined, text }, true)
      status = { last: 'Completed', chat: result.chat }
    } catch (e) {
      status = { last: e.public ? e.message : 'Could not finish. Check the local model.' }
    }
    const current = all('routines').find((r) => r.id === due.id)
    if (current) save('routines', { ...current, ...status })
    return status
  }
  async function action(name, b) {
    if (name === 'shutdown') {
      check(!active && !pending.size, 'Wait for the current task to finish first.')
      server.close()
      return { stopped: true }
    }
    if (name === 'activity') {
      const channel = channels.find((c) => c.id === b.channel)
      return new BufferClient(bufferKey, request).activity(channel, b.view)
    }
    if (name === 'task') return task(b)
    if (name === 'run-now') {
      check(!!b.id, 'Choose an automation.')
      return tick(b.id)
    }
    if (name === 'stop') {
      if (active && !active.scheduled) active.control.abort()
      return {}
    }
    if (name === 'connect') {
      if (b.provider === 'buffer') {
        const newKey = b.clear ? '' : clean(b.key, 2000) || bufferKey
        const loaded = newKey ? await new BufferClient(newKey, request).channels() : []
        bufferKey = newKey
        channels = loaded
      } else if (b.provider === 'grok') cloudKey = b.clear ? '' : clean(b.key, 2000) || cloudKey
      else check(false, 'Unknown service.')
      return {}
    }
    if (name === 'routine') {
      check(
        modes.includes(b.mode) &&
          b.mode !== 'auto' &&
          clean(b.text) &&
          Array.isArray(b.selection) &&
          b.selection.every((n) => Object.hasOwn(networks, n)),
        'Add a task and choose the tool to run.',
      )
      return save('routines', {
        text: clean(b.text),
        mode: b.mode,
        selection: b.selection,
        frequency: b.frequency,
        day: b.day,
        at: b.at,
        next: nextTime(b),
        enabled: true,
      })
    }
    if (name === 'toggle') {
      const r = get('routines', b.id)
      return save('routines', { ...r, enabled: !r.enabled, next: nextTime(r) })
    }
    if (name === 'edit-site') {
      const site = get('sites', b.id)
      return save('sites', { ...site, copy: validateCopy(b.copy) })
    }
    if (name === 'new-post') {
      check(Object.hasOwn(networks, b.network), 'Choose a network.')
      return save('posts', {
        network: b.network,
        state: 'draft',
        text: clean(b.text, 40000),
        privacy: 'private',
        category: '22',
        kind: b.network === 'youtube' ? 'video' : 'image',
      })
    }
    if (name === 'delete') {
      check(collections.includes(b.kind), 'Invalid list.')
      const item = get(b.kind, b.id)
      check(!pending.has(item.id) && !(active && b.kind === 'chats'), 'Wait for the active task to finish.')
      db.prepare('DELETE FROM items WHERE id=?').run(item.id)
      return {}
    }
    if (name === 'edit-post') {
      const p = get('posts', b.id)
      check(p.state === 'draft' && !pending.has(p.id), 'Only drafts can be edited.')
      const changes = { short: !!b.short }
      for (const k of ['text', 'kind', 'media', 'title', 'privacy', 'category', 'kids', 'board'])
        changes[k] = clean(b[k], k === 'text' ? 40000 : 2048)
      check(changes.text, 'Add some text first.')
      return save('posts', { ...p, ...changes })
    }
    if (name === 'schedule') {
      const p = get('posts', b.id)
      check(
        !pending.has(p.id) && p.state === 'draft' && p.updated === b.revision && b.approve === true,
        'Review the latest draft first.',
      )
      const channel = channels.find((c) => c.id === b.channel)
      const input = preparePost(p, channel, b.when)
      pending.add(p.id)
      save('posts', { ...p, state: 'sending' })
      try {
        const target = channel.organization + ' / ' + channel.name
        const receipt = await new BufferClient(bufferKey, request).schedule(input)
        return save('posts', {
          ...p,
          state: 'queued',
          receipt,
          target,
          reminder: input.schedulingType === 'notification',
        })
      } catch (e) {
        const definite = e.public && e.message.startsWith('Buffer: ')
        save('posts', { ...p, state: definite ? 'draft' : 'unknown' })
        check(false, definite ? e.message : 'Delivery unconfirmed. Check Buffer before making another post.')
      } finally {
        pending.delete(p.id)
      }
    }
    check(false, 'Unknown action.')
  }

  const server = http.createServer(async (req, res) => {
    const local = 'http://' + host + ':' + server.address().port
    const path = req.url.split('?')[0]
    const send = (status, data, mime = 'application/json') => {
      res.writeHead(status, {
        'Content-Type': mime + '; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': path.startsWith('/site/')
          ? "default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; frame-ancestors 'self'; base-uri 'none'"
          : security,
      })
      res.end(mime === 'application/json' ? JSON.stringify(data) : data)
    }
    try {
      if (req.headers.host !== local.slice(7) || (req.headers.origin && req.headers.origin !== local))
        return send(403, { error: 'Local access only.' })
      if (req.method === 'GET' && Object.hasOwn(assets, path)) {
        const [file, mime] = assets[path]
        return send(200, readFileSync(new URL('./public/' + file, import.meta.url)), mime)
      }
      if (req.method === 'GET' && /^\/site\/[a-f0-9-]+$/.test(path)) {
        const page = get('sites', path.slice(6))
        if (req.url.endsWith('?download'))
          res.setHeader('Content-Disposition', 'attachment; filename="index.html"')
        return send(200, html(page), 'text/html')
      }
      if (!path.startsWith('/api/')) return send(404, { error: 'Not found.' })
      if (req.headers['x-orbit'] !== '1') return send(403, { error: 'Use the Orbit app.' })
      if (req.method === 'GET' && path === '/api/state') return send(200, await state())
      check(req.method === 'POST' && req.headers['content-type'] === 'application/json', 'Expected JSON.')
      let data = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        data += chunk
        check(data.length < 100000, 'Request too large.')
      }
      const parsed = JSON.parse(data)
      check(parsed && typeof parsed === 'object', 'Invalid request.')
      return send(200, await action(path.slice(5), parsed))
    } catch (e) {
      if (!e.public) console.error('Request failure', e.name, e.code || '')
      send(e.public ? 400 : 500, {
        error: e.public ? e.message : 'Request failed. Check the connection and try again.',
      })
    }
  })
  server.on('close', () => db.close())
  return { server, tick, models }
}

async function main() {
  if (process.argv.includes('--stop')) {
    try {
      const response = await fetch(address + '/api/shutdown', {
        method: 'POST',
        headers: { 'X-Orbit': '1', 'Content-Type': 'application/json' },
        body: '{}',
      })
      const result = await response.json()
      console.log(result.stopped ? 'Orbit stopped.' : result.error)
      if (!result.stopped) process.exitCode = 1
    } catch {
      console.log('Orbit is not running.')
    }
    return
  }
  mkdirSync(base, { recursive: true })
  const app = createApp({ database: join(base, 'orbit.sqlite') })
  function open() {
    if (process.argv.includes('--open') && process.platform === 'win32') {
      spawn('rundll32.exe', ['url.dll,FileProtocolHandler', address], {
        detached: true,
        windowsHide: true,
        stdio: 'ignore',
      }).unref()
    }
  }
  app.server.on('error', async (e) => {
    if (e.code === 'EADDRINUSE') {
      try {
        const r = await fetch(address + '/api/state', {
          headers: { 'X-Orbit': '1' },
          signal: AbortSignal.timeout(3500),
        })
        if ((await r.json()).networks) {
          open()
          return
        }
      } catch {}
    }
    console.error('Unable to start Orbit on ' + address, e.code)
    process.exitCode = 1
  })
  app.server.listen(port, host, async () => {
    console.log('Orbit is running at ' + address)
    let ready = false
    try {
      ready = (await fetch(ollama + '/api/version', { signal: AbortSignal.timeout(1800) })).ok
    } catch {}
    if (!ready) {
      const env = { ...process.env, OLLAMA_NO_CLOUD: '1', OLLAMA_HOST: '127.0.0.1:11434' }
      for (const name of ['XAI_API_KEY', 'GROK_API_KEY', 'BUFFER_API_KEY']) delete env[name]
      const proc = spawn('ollama', ['serve'], { env, windowsHide: true, stdio: 'ignore' })
      proc.on('error', () => console.warn('Install Ollama and pull ' + model + ' to enable local tasks.'))
      proc.unref()
      for (let i = 0; i < 12 && !(await app.models()); i++) await delay(500)
    }
    open()
    const processDue = () => app.tick().catch(() => console.warn('Unable to check routines.'))
    setInterval(processDue, 30000).unref()
    processDue()
  })
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
