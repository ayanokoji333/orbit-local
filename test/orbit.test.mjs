import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { generate, fields, route, brandIn, run } from '../agent.mjs'
import { createApp, nextTime } from '../server.mjs'
import { html, validateCopy } from '../site.mjs'
import { networks, preparePost, chooseNetworks, supported, BufferClient } from '../social.mjs'

const copy = { ...Object.fromEntries(fields.map((f) => [f, 'Hello'])), color: 'ink' }
const reply = (data) => new Response(JSON.stringify(data))
const channel = { id: 'acct1', service: 'twitter', name: 'A', type: 'profile', organizationId: 'org' }
test('auto dispatch, explicit modes and brand hints', () => {
  assert.equal(route('build a website and draft a LinkedIn post', 'auto'), 'launch')
  assert.equal(route('make it green', 'auto', {}), 'site')
  assert.equal(route('write an instagram reply', 'auto'), 'reply')
  assert.equal(route('how do websites work', 'auto'), 'chat')
  assert.equal(route('draft a post', 'site'), 'site')
  assert.equal(brandIn('Design a website for Luma, an architecture studio'), 'Luma')
  assert.equal(brandIn('Make a site for Blue Sky Studios in Mumbai'), 'Blue Sky Studios')
  assert.equal(brandIn('A site for my business'), undefined)
  assert.deepEqual(chooseNetworks('announce on X and Twitter'), ['twitter'])
  assert.deepEqual(chooseNetworks('Instagram, facebook, LinkedIn'), ['instagram', 'linkedin', 'facebook'])
  assert.deepEqual(chooseNetworks('all major networks'), Object.keys(networks))
})
test('local generation has no cloud key and never contacts publishing tools', async () => {
  const calls = []
  const request = async (url, opts) => {
    calls.push(url)
    assert.equal(opts.headers.Authorization, undefined)
    const { format } = JSON.parse(opts.body)
    return reply({
      message: {
        content: JSON.stringify(
          Object.fromEntries(format.required.map((k) => [k, format.properties[k].enum?.[0] || 'Example'])),
        ),
      },
    })
  }
  const result = await run({
    text: 'website for Nova, and posts on all social platforms',
    request,
    key: 'secret',
  })
  assert.equal(result.posts.length, 17)
  assert.equal(result.site.copy.brand, 'Nova')
  assert.ok(calls.every((url) => url === 'http://127.0.0.1:11434/api/chat'))
  assert.ok(result.posts.every((p) => p.state === 'draft'))
})
test('Grok requires a key and parses only user-facing text', async () => {
  await assert.rejects(generate({ provider: 'grok', messages: [] }), /key/)
  const text = await generate({
    provider: 'grok',
    messages: [],
    key: 'demo',
    request: async (url, opts) => {
      assert.equal(url, 'https://api.x.ai/v1/responses')
      assert.equal(opts.headers.Authorization, 'Bearer demo')
      assert.equal(JSON.parse(opts.body).store, false)
      return reply({ output: [{ type: 'message', content: [{ type: 'output_text', text: 'Hello' }] }] })
    },
  })
  assert.equal(text, 'Hello')
})
test('website export escapes untrusted text and blocks executable links', () => {
  const result = html({ brief: 'site', copy: { ...copy, brand: '<script>evil()</script>' } })
  assert.doesNotMatch(result, /<script>/)
  assert.match(result, /&lt;script&gt;/)
  assert.throws(() => validateCopy({ ...copy, link: 'javascript:alert(1)' }))
  assert.match(
    html({ brief: 'studio', copy: { ...copy, link: 'https://example.com/' } }),
    /href="https:\/\/example.com\//,
  )
})
test('weekly and weekday rollover use local calendar time', () => {
  const fri = new Date(2026, 11, 25, 9, 0)
  const next = (frequency) => new Date(nextTime({ frequency, day: 5, at: '09:00' }, fri))
  assert.equal(next('weekdays').getDay(), 1)
  assert.equal(next('daily').getDay(), 6)
  assert.equal(next('weekly').getDate(), 1)
  assert.equal(next('weekly').getMonth(), 0)
  assert.throws(() => nextTime({ frequency: 'daily', at: '25:20' }))
})
test('validate each supported channel, account, video, reminder and timing rules', () => {
  for (const key of supported) {
    const input = preparePost(
      {
        text: 'Draft',
        network: key,
        media: 'https://example.org/file',
        kind: key === 'youtube' ? 'video' : 'image',
        title: 'Studio',
        board: 'board',
        category: '22',
        kids: 'no',
        privacy: 'private',
      },
      { ...channel, service: key, type: 'page' },
    )
    assert.equal(input.schedulingType, 'automatic')
    assert.equal(input.mode, 'addToQueue')
    if (key === 'youtube') assert.equal(input.metadata.youtube.privacy, 'private')
  }
  const p = { text: 'Hello', network: 'instagram' }
  const c = { ...channel, service: 'instagram', hasActiveMemberDevice: true }
  assert.throws(() => preparePost(p, channel), /profile/)
  assert.throws(() => preparePost(p, c), /media/)
  assert.equal(preparePost({ ...p, media: 'https://example.org/p.jpg' }, c).schedulingType, 'notification')
  assert.throws(() => preparePost({ ...p, network: 'twitter' }, channel, '2000-01-02T00:00:00Z'), /future/)
  assert.throws(() => preparePost({ ...p, network: 'twitter', text: 'a'.repeat(281) }, channel), /length/)
  assert.throws(() => preparePost({ ...p, network: 'reddit' }, { ...channel, service: 'reddit' }))
})
test('activity reads use the selected profile and cannot send replies', async () => {
  const buf = new BufferClient('test', async (url, opts) => {
    const {
      query,
      variables: { input },
    } = JSON.parse(opts.body)
    assert.ok(!query.includes('mutation'))
    assert.equal(input.organizationId, 'org')
    if (input.engagementType) {
      assert.deepEqual(input.channelIds, [channel.id])
      return reply({
        data: {
          engagementInboxByChannelIds: {
            edges: [{ node: { text: 'OK' } }, { node: { text: 'Me', isOwnEngagement: true } }],
          },
        },
      })
    }
    assert.deepEqual(input.filter.channelIds, ['acct1'])
    return reply({ data: { posts: { edges: [{ node: { text: 'Post' } }] } } })
  })
  assert.deepEqual(await buf.activity(channel, 'comments'), [{ text: 'OK' }])
  assert.deepEqual(await buf.activity(channel, 'posts'), [{ text: 'Post' }])
  assert.deepEqual(await buf.activity(channel, 'queue'), [{ text: 'Post' }])
})
async function setup(t, request, worker) {
  const app = createApp({ request, worker })
  app.server.listen(0, '127.0.0.1')
  await once(app.server, 'listening')
  t.after(() => app.server.close())
  const base = 'http://127.0.0.1:' + app.server.address().port
  const api = (name, body, headers = {}) =>
    fetch(base + '/api/' + name, {
      method: body ? 'POST' : 'GET',
      headers: { 'X-Orbit': '1', 'Content-Type': 'application/json', ...headers },
      body: body ? JSON.stringify(body) : undefined,
    })
  return { api, base, ...app }
}
test('browser boundaries, durable task objects and editable self-contained export', async (t) => {
  const { api, base } = await setup(
    t,
    async () => reply({ models: [] }),
    async () => ({ content: 'Done', site: { copy, brief: 'test' }, posts: [] }),
  )
  assert.equal((await fetch(base + '/api/state')).status, 403)
  assert.equal((await api('state', null, { Origin: 'https://external.example' })).status, 403)
  assert.equal((await api('task', { text: 'x', provider: 'grok' })).status, 400)
  const { chat } = await (await api('task', { text: 'website' })).json()
  const state = await (await api('state')).json()
  assert.equal(state.chats[0].id, chat)
  const id = state.sites[0].id
  await api('edit-site', { id, copy: { ...copy, brand: 'My Site' } })
  const file = await fetch(base + '/site/' + id + '?download')
  assert.match(file.headers.get('content-disposition'), /index.html/)
  assert.match(await file.text(), /My Site/)
  assert.equal((await fetch(base + '/server.mjs')).status, 404)
})
test('external scheduling needs an explicit, current, single-use confirmation', async (t) => {
  let sent = 0
  const { api } = await setup(t, async (url, opts) => {
    if (url.endsWith('/api/tags')) return reply({ models: [] })
    const { query, variables } = JSON.parse(opts.body)
    assert.equal(url, 'https://api.buffer.com')
    if (query.includes('organizations'))
      return reply({ data: { account: { organizations: [{ name: 'Test', id: 'org' }] } } })
    if (query.includes('Profiles')) return reply({ data: { channels: [channel] } })
    sent++
    assert.equal(variables.input.text, 'Example')
    return reply({ data: { createPost: { post: { id: 'scheduled', status: 'scheduled' } } } })
  })
  await api('connect', { provider: 'buffer', key: 'mock_secret' })
  assert.doesNotMatch(await (await api('state')).text(), /mock_secret/)
  const post = await (await api('new-post', { network: 'twitter', text: 'Example' })).json()
  const approval = { id: post.id, channel: channel.id, revision: post.updated }
  assert.equal((await api('schedule', approval)).status, 400)
  assert.equal((await api('schedule', { ...approval, approve: true, revision: 'old' })).status, 400)
  assert.equal(sent, 0)
  assert.equal((await api('schedule', { ...approval, approve: true })).status, 200)
  assert.equal((await api('schedule', { ...approval, approve: true })).status, 400)
  assert.equal(sent, 1)
})
test('recurring tasks run locally, keep the next scheduled slot and start fresh conversations', async (t) => {
  const { api } = await setup(
    t,
    async () => reply({ models: [] }),
    async (args) => {
      assert.equal(args.provider, 'local')
      assert.equal(args.history.length, 0)
      assert.ok(!args.text.includes('{{date}}'))
      return { mode: 'chat', content: 'OK', posts: [] }
    },
  )
  const rule = await (
    await api('routine', {
      text: 'Plan for {{date}}',
      frequency: 'daily',
      at: '18:30',
      mode: 'chat',
      selection: [],
    })
  ).json()
  for (let i = 0; i < 2; i++) {
    const result = await (await api('run-now', { id: rule.id })).json()
    assert.equal(result.last, 'Completed')
  }
  const state = await (await api('state')).json()
  assert.equal(state.chats.length, 2)
  assert.equal(state.routines[0].next, rule.next)
  const paused = await (await api('toggle', { id: rule.id })).json()
  assert.equal(paused.enabled, false)
})
