const $ = (s) => document.querySelector(s)
const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const icons = {
  plus: 'M12 5v14M5 12h14',
  x: 'M6 6l12 12M6 18 18 6',
  send: 'M12 20V4m-7 7 7-7 7 7',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
  menu: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>',
  site: '<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M3 9h18M6 6.5h.2m2.8 0h.2M9 12v8"/>',
  social: 'M3 10v4q0 2 2 2h3l10 4V4L8 8H5q-2 0-2 2ZM8 8v8l2 5H6l-2-5m17-6v4',
  routine: 'M13 2 4 14h7l-1 8 10-13h-8z',
  chat: '<path d="M4 16a9 8 0 1 1 4 3L3 21z"/>',
  reply: 'M10 6 3 12l7 6v-4q7-1 11 5c0-7-3-10-11-10z',
  plug: 'm14 5 3-3m2 8 3-3m-11-3 9 9m-2-2-5 5a4 4 0 0 1-5-1l-1-1a4 4 0 0 1 0-5l5-4M8 15l-5 5',
  trash: 'M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M5 16H4q-2 0-2-2V5q0-2 2-2h10q2 0 2 2v1"/>',
  edit: 'M3 21l4-1 13-13a2 2 0 0 0-4-4L3 16zM14 5l5 5',
  down: 'm7 10 5 5 5-5',
  arrow: 'M6 18 18 6M7 6h11v11',
  save: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  auto: 'M12 2q1 9 10 10-9 1-10 10Q11 13 2 12 11 11 12 2ZM4 2v4M2 4h4',
  launch: 'M12 16c6-3 9-7 9-13-6 0-10 3-13 9zm-4-4-5-1 4-4h5m0 9 1 5 4-4v-5M7 17l-4 4m12-12h.2',
  history: 'M3 4v5h5M3 9a9 9 0 1 1 0 6M12 7v5l3 2',
  model: 'M12 3 3 8v9l9 5 9-5V8zM3 8l9 5 9-5m-9 5v9',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  check: 'm4 13 5 5 11-12',
  paper: 'M20 11 11 20a6 6 0 0 1-8-8l10-10a4 4 0 0 1 6 6L9 18a2 2 0 1 1-3-3l9-9',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
}
const icon = (name, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name].startsWith('<') ? icons[name] : `<path d="${icons[name]}"/>`}</svg>`
const btn = (action, label, ico = '', cls = '', id = '', title = '') =>
  `<button type="button" class="${cls}" data-action="${action}" data-id="${esc(id)}" title="${esc(title || label)}" aria-label="${esc(title || label)}">${ico ? icon(ico) : ''}${esc(label)}</button>`
const option = (v, label, current) =>
  `<option value="${esc(v)}" ${v === current ? 'selected' : ''}>${esc(label)}</option>`
const options = (obj, current) =>
  Object.entries(obj)
    .map(([k, v]) => option(k, v, current))
    .join('')
const stamp = (d) =>
  d
    ? new Date(d).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : ''
const find = (kind, id) => db[kind].find((v) => v.id === id)
const modes = {
  auto: 'Auto',
  chat: 'Chat',
  site: 'Website',
  social: 'Social posts',
  reply: 'Reply',
  launch: 'Website + posts',
}
const labels = {
  home: 'Workspace',
  sites: 'Websites',
  posts: 'Social studio',
  routines: 'Automations',
  connections: 'Connections',
}
const placeholders = {
  auto: 'Ask anything, build a website, or plan a campaign…',
  site: 'Describe your business, style and what the website should include…',
  social: 'What should the posts be about?',
  reply: 'Paste a comment and describe the tone of your reply…',
  chat: 'Ask Orbit anything…',
  launch: 'Describe the website and social campaign you want to launch…',
}
let db,
  page = 'home',
  chatId = '',
  mode = 'auto',
  selection = [],
  provider = 'local',
  draft = '',
  busy = false,
  error = '',
  toastTimer,
  filter = 'all'
const modal = $('#modal')
function toast(s) {
  clearTimeout(toastTimer)
  $('#notice').textContent = s
  $('#notice').hidden = false
  toastTimer = setTimeout(() => ($('#notice').hidden = true), 4200)
}
function failure(e) {
  const box = modal.open ? $('#dialog-error') : null
  if (box) box.textContent = e.message
  else toast(e.message)
}
function fit() {
  const box = $('#prompt')
  if (!box) return
  box.style.height = 'auto'
  box.style.height = Math.min(210, Math.max(60, box.scrollHeight)) + 'px'
}
function channelChoices(selected = []) {
  return `<div class="checks">${Object.entries(db.networks)
    .map(
      ([k, v]) =>
        `<label><input type="checkbox" name="net" value="${k}" ${selected.includes(k) ? 'checked' : ''}>${esc(v[0])}</label>`,
    )
    .join('')}</div>
    <div class="row">${btn('all', 'Select all', '', 'outline')}${btn('none', 'Clear', '', 'outline')}</div><p>Leave unchecked to use the networks in your prompt. Otherwise, the default is Instagram, X and LinkedIn.</p>`
}
function automation(brief = '', frequency = 'daily', at = '09:00') {
  show(
    'New automation',
    `<form id="rule"><label>Task<select name="mode">${options({ social: 'Create posts', site: 'Build website', launch: 'Website + posts', chat: 'Ask Orbit', reply: 'Draft reply' }, 'social')}</select></label>
    <label>Instructions<textarea name="text" placeholder="Write a fresh tip about product design for my audience…" rows="4" maxlength="5000" required></textarea></label>
    <div id="rule-net">${channelChoices()}</div>
    <div class="pair"><label>Repeat<select name="frequency" id="frequency">${options({ daily: 'Daily', weekdays: 'Weekdays', weekly: 'Weekly' })}</select></label>
    <label>Local time<input type="time" name="at" value="09:00" required></label></div>
    <label id="daylabel" hidden>Day<select name="day">${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d, i) => option(i, d, 1)).join('')}</select></label>
    <p>Use {{date}} for the current day. Runs locally while the server is active. Automatic publishing is off.</p><button class="primary">Create automation</button></form>`,
  )
  const fields = $('#rule').elements
  fields.text.value = brief
  fields.frequency.value = frequency
  fields.at.value = at
  $('#daylabel').hidden = frequency !== 'weekly'
  if (brief) {
    fields.mode.value =
      mode !== 'auto'
        ? mode
        : /\bwebsite|landing page/i.test(brief)
          ? 'site'
          : /\b(post|social|tweet|caption|campaign|linkedin|instagram)/i.test(brief)
            ? 'social'
            : 'chat'
    $('#rule-net').hidden = !['social', 'launch'].includes(fields.mode.value)
    for (const box of fields.net) box.checked = selection.includes(box.value)
  }
}
let activityItems = []
function activity() {
  if (!db.channels.length) {
    show(
      'Profile activity',
      `<p>Load profiles from your Buffer account to see scheduled posts, recent results and comments. Availability depends on the network and your account permissions.</p>${btn('connections', 'Open Connections', 'plug', 'primary')}`,
    )
    return
  }
  show(
    'Profile activity',
    `<form id="activity"><label>Profile<select name="channel">${db.channels.map((c) => option(c.id, c.organization + ' / ' + c.name + ' · ' + db.networks[c.service][0])).join('')}</select></label>
    <label>Show<select name="view">${options({ posts: 'Published posts and metrics', queue: 'Scheduled posts', comments: 'Recent comments (experimental)' })}</select></label>
    <button class="primary">Load activity</button></form><div id="results"></div>`,
  )
}
function activityCard(item, i) {
  const link = item.externalLink || item.publicUrl || ''
  const stats = (item.metrics || []).map((m) => esc(m.name) + ' ' + esc(m.value)).join(' · ')
  return `<article><small>${esc(item.status || 'Comment')} · ${esc(stamp(item.publishedAt || item.sentAt || item.dueAt))}</small>
    <div class="posttext">${esc(item.text)}</div><small>${stats}</small>
    <div class="row">${btn('use-activity', item.status ? 'Draft follow-up' : 'Draft reply', 'reply', 'outline', i)}
    ${/^https:\/\//i.test(link) ? `<a target="_blank" rel="noreferrer" href="${esc(link)}">Open original ↗</a>` : ''}</div></article>`
}
function editSite(s) {
  const names = [
    'Brand',
    'Headline',
    'Introduction',
    'First offering',
    'Description',
    'Second offering',
    'Description',
    'Third offering',
    'Description',
    'About',
    'Button label',
  ]
  const input = (k, i) =>
    `<label>${names[i]}${['intro', 'about'].includes(k) || k.endsWith('Detail') ? `<textarea name="${k}" rows="2" maxlength="1000" required>${esc(s.copy[k])}</textarea>` : `<input name="${k}" value="${esc(s.copy[k])}" maxlength="150" required>`}</label>`
  show(
    'Edit website',
    `<form id="page-edit" data-id="${s.id}"><label>Theme<select name="color">${db.colors.map((c) => option(c, c, s.copy.color)).join('')}</select></label>${db.fields.map(input).join('')}
    <label>Button destination<input name="link" value="${esc(s.copy.link)}" placeholder="HTTPS, mailto or tel link. Leave blank for offerings."></label><button class="primary">Save changes</button></form>`,
  )
}
function review(p) {
  const k = p.network
  const available = db.channels.filter((c) => c.service === k)
  const yt = k === 'youtube'
  show(
    'Review · ' + db.networks[k][0],
    `<form id="post-edit" data-id="${p.id}">
    <label>Post text<textarea rows="6" name="text" required maxlength="40000">${esc(p.text)}</textarea></label>
    <small id="chars">${p.text.length} / ${db.networks[k][1]}</small>
    ${
      db.supported.includes(k)
        ? `<label>Public media URL<input type="url" name="media" placeholder="https://…" value="${esc(p.media)}"></label>
    <label>Media format<select name="kind">${yt ? option('video', 'Video') : options({ image: 'Image', video: 'Video' }, p.kind)}</select></label>`
        : ''
    }
    ${k === 'pinterest' ? `<label>Board service ID<input name="board" value="${esc(p.board)}"></label>` : ''}
    ${
      yt
        ? `<label>Video title<input name="title" maxlength="100" value="${esc(p.title)}"></label>
    <div class="pair"><label>Visibility<select name="privacy">${options({ private: 'Private', unlisted: 'Unlisted', public: 'Public' }, p.privacy)}</select></label>
    <label>Category<select name="category">${options({ 1: 'Film & animation', 2: 'Autos', 10: 'Music', 15: 'Animals', 17: 'Sports', 19: 'Travel', 20: 'Gaming', 22: 'People & blogs', 23: 'Comedy', 24: 'Entertainment', 25: 'News', 26: 'How-to', 27: 'Education', 28: 'Science & tech', 29: 'Nonprofits' }, p.category)}</select></label></div>
    <label>Made for kids?<select name="kids">${options({ '': 'Select audience', yes: 'Yes', no: 'No' }, p.kids)}</select></label>
    <label class="inline"><input type="checkbox" name="short" ${p.short ? 'checked' : ''}>YouTube Short</label>`
        : ''
    }
    ${
      available.length
        ? `<hr><label>Buffer profile<select name="channel"><option value="">Select a profile</option>${available.map((c) => option(c.id, c.organization + ' / ' + c.name)).join('')}</select></label>
      <label>Schedule in local time<input name="when" type="datetime-local"></label><small>Leave the time empty to use the next open Buffer slot.</small>`
        : db.supported.includes(k)
          ? `<p>To schedule this post, connect a matching Buffer profile in Connections. You can also save or copy it now.</p>`
          : '<p>Copy this draft to post it directly on the platform.</p>'
    }
    <div class="row bottom"><button class="outline" value="save">Save draft</button>${btn('copy-edit', 'Copy', 'copy', 'outline')}
      ${available.length ? '<button class="primary" value="schedule">Review schedule</button>' : ''}</div></form>`,
  )
}
function confirmSchedule(post, channel, when) {
  const reminder =
    (channel.service === 'instagram' && channel.type === 'profile') ||
    (channel.service === 'facebook' && channel.type === 'group')
  const details = [
    ['Account', channel.organization + ' / ' + channel.name],
    ['Network', db.networks[post.network][0]],
    ['Time', when ? new Date(when).toLocaleString() : 'Next available Buffer slot'],
    [
      'Delivery',
      reminder
        ? 'Mobile reminder only. Finish posting in the Buffer app.'
        : 'Automatic publishing via Buffer',
    ],
    ['Media', post.media ? post.kind + ' · ' + post.media : 'No media'],
  ]
  if (post.network === 'youtube')
    details.push([
      'Video',
      post.title +
        ' · ' +
        post.privacy +
        ' · ' +
        (post.short ? 'Short' : 'Regular') +
        ' · Category ' +
        post.category +
        ' · Made for kids? ' +
        post.kids,
    ])
  if (post.network === 'pinterest') details.push(['Board', post.board])
  show(
    'Confirm schedule',
    `<article class="posttext">${esc(post.text)}</article>${details.map(([k, v]) => `<p><strong>${esc(k)}</strong><br>${esc(v)}</p>`).join('')}
  <form id="schedule" data-id="${post.id}" data-channel="${esc(channel.id)}" data-when="${esc(when)}" data-revision="${esc(post.updated)}">
  <p>This sends the reviewed post to Buffer. Manage or cancel queued posts in Buffer.</p>
  <div class="row">${btn('edit-post', 'Back', '', 'outline', post.id)}<button class="primary">${reminder ? 'Approve reminder' : 'Approve and schedule'}</button></div></form>`,
  )
}
async function submitTask() {
  if (busy || !draft.trim()) return
  if (
    mode === 'auto' &&
    /\b(every (day|weekday|week)|daily|weekly|weekdays)\b/i.test(draft) &&
    /\b(schedule|automate|remind|every (day|week|weekday)|run daily|run weekly)\b/i.test(draft)
  ) {
    const frequency = /weekday/i.test(draft) ? 'weekdays' : /week/i.test(draft) ? 'weekly' : 'daily'
    const clock = draft.match(/\bat (\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i)
    let at = '09:00'
    if (clock) {
      const hour = clock[3] ? (Number(clock[1]) % 12) + (/pm/i.test(clock[3]) ? 12 : 0) : Number(clock[1])
      if (hour < 24 && Number(clock[2] || 0) < 60)
        at = String(hour).padStart(2, '0') + ':' + (clock[2] || '00')
    }
    return automation(draft, frequency, at)
  }
  if (
    provider === 'grok' &&
    !confirm('Send this brief, recent chat and relevant website content to the paid Grok API?')
  )
    return
  const payload = { text: draft, provider, cloudConsent: provider === 'grok', selection, mode, chat: chatId }
  busy = true
  error = ''
  render()
  try {
    const result = await api('task', payload)
    await refresh()
    chatId = result.chat
    draft = ''
    selection = []
    mode = 'auto'
  } catch (e) {
    error = e.message
  } finally {
    busy = false
    render()
    $('#prompt')?.focus()
  }
}
async function submit(form, button) {
  const data = new FormData(form)
  const obj = Object.fromEntries(data)
  const id = form.dataset.id
  if (form.id === 'ask') return submitTask()
  if (form.id === 'activity') {
    $('#results').textContent = 'Loading…'
    $('#dialog-error').textContent = ''
    try {
      const items = await api('activity', obj)
      if (!form.isConnected) return
      activityItems = items.map((item) => ({
        ...item,
        network: db.channels.find((c) => c.id === obj.channel)?.service,
      }))
      $('#results').innerHTML =
        activityItems.map(activityCard).join('') || '<p>No matching activity found.</p>'
    } catch (e) {
      if (form.isConnected) $('#results').textContent = ''
      throw e
    }
    return
  }
  if (form.id === 'netform') {
    selection = data.getAll('net')
    modal.close()
    render()
    $('#prompt').focus()
    return
  }
  if (form.id === 'rule') {
    await api('routine', { ...obj, selection: data.getAll('net') })
    page = 'routines'
    chatId = ''
    toast('Automation created')
  }
  if (form.id === 'page-edit') await api('edit-site', { id, copy: obj })
  if (form.id === 'manual-post') {
    const post = await api('new-post', obj)
    await refresh()
    filter = 'all'
    render()
    review(post)
    return
  }
  if (form.id === 'post-edit') {
    if (button?.value === 'schedule' && !obj.channel) throw new Error('Choose a profile for this post.')
    const post = await api('edit-post', { ...obj, id })
    if (button?.value === 'schedule') {
      await refresh()
      render()
      confirmSchedule(
        post,
        db.channels.find((c) => c.id === obj.channel),
        obj.when ? new Date(obj.when).toISOString() : '',
      )
      return
    }
  }
  if (form.id === 'schedule') {
    try {
      await api('schedule', { ...form.dataset, approve: true })
      toast('Buffer accepted the request. Check your queue for status.')
    } catch (e) {
      modal.close()
      await refresh()
      render()
      throw e
    }
  }
  if (form.classList.contains('keyform')) {
    await api('connect', { provider: form.dataset.provider, key: obj.key })
    form.reset()
    toast('Connection settings updated')
  }
  modal.close()
  await refresh()
  render()
}
async function click(action, id) {
  if (action === 'activity') return activity()
  if (action === 'use-activity') {
    const item = activityItems[id]
    navigate('home', '', item.status ? 'social' : 'reply')
    provider = 'local'
    if (item.status) selection = [item.network]
    draft =
      (item.status ? 'Write a follow-up post to this update' : 'Draft a reply to this comment') +
      '\n\n' +
      item.text.slice(0, 4750)
    render()
    $('#prompt').focus()
    return
  }
  if (action === 'menu') {
    document.body.classList.toggle(innerWidth <= 760 ? 'mobile-open' : 'collapsed')
    return
  }
  if (action === 'close') {
    modal.close()
    return
  }
  if (action === 'new') return navigate('home')
  if (action === 'thread') return navigate('home', id)
  if (labels[action]) {
    await refresh()
    return navigate(action)
  }
  if (action === 'quick' || action === 'create') {
    const k = id || { sites: 'site', posts: 'social', routines: 'routine' }[page]
    if (k === 'routine') return automation()
    if (busy) return
    if (page !== 'home') navigate('home', '', k)
    mode = k
    render()
    $('#prompt').focus()
    if (k === 'social') return click('networks')
    return
  }
  if (action === 'stop') {
    await api('stop', {})
    return
  }
  if (action === 'attach') {
    if (!busy) $('#attachment').click()
    return
  }
  if (action === 'networks') {
    if (!busy)
      show(
        'Choose networks',
        `<form id="netform">${channelChoices(selection)}<button class="primary">Done</button></form>`,
      )
    return
  }
  if (['all', 'none'].includes(action)) {
    modal.querySelectorAll('[name="net"]').forEach((box) => (box.checked = action === 'all'))
    return
  }
  if (action === 'manual') {
    show(
      'Write a post',
      `<form id="manual-post"><label>Network<select name="network">${Object.entries(db.networks)
        .map(([k, v]) => option(k, v[0]))
        .join(
          '',
        )}</select></label><label>Post<textarea name="text" rows="5" required></textarea></label><button class="primary">Review</button></form>`,
    )
    return
  }
  if (action === 'preview') {
    const site = find('sites', id)
    show(
      site.copy.brand,
      `<iframe class="fullpreview" sandbox title="Website preview" src="/site/${id}"></iframe><div class="row bottom"><a href="/site/${id}" target="_blank" rel="noopener">Open full page ↗</a><a class="outline" href="/site/${id}?download">Download HTML</a>${btn('edit-site', 'Edit', 'edit', 'primary', id)}</div>`,
      true,
    )
    return
  }
  if (action === 'edit-site') return editSite(find('sites', id))
  if (action === 'edit-post') return review(find('posts', id))
  if (action.startsWith('copy-')) {
    const text =
      action === 'copy-edit'
        ? $('#post-edit textarea').value
        : action === 'copy-post'
          ? find('posts', id).text
          : find('chats', chatId).messages[id].content
    await navigator.clipboard.writeText(text)
    if (modal.open) $('#dialog-error').textContent = 'Copied'
    else toast('Copied')
    return
  }
  if (action.startsWith('del-')) {
    const kind = action.slice(4)
    if (
      !confirm(
        'Remove this local ' +
          { chats: 'conversation', posts: 'post', sites: 'website', routines: 'automation' }[kind] +
          '? Separately saved items and existing Buffer schedules are unaffected.',
      )
    )
      return
    await api('delete', { id, kind })
    if (chatId === id) chatId = ''
    filter = 'all'
  }
  if (action === 'toggle') await api('toggle', { id })
  if (action === 'run-now') {
    toast('Running the task locally…')
    const result = await api('run-now', { id })
    toast(result.last)
  }
  if (action === 'sync') await api('connect', { provider: 'buffer' })
  if (action === 'disconnect') await api('connect', { provider: id, clear: true })
  await refresh()
  render()
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]')
  if (el) click(el.dataset.action, el.dataset.id).catch(failure)
})
document.addEventListener('submit', async (e) => {
  e.preventDefault()
  const btn = e.submitter
  if (btn) btn.disabled = true
  try {
    await submit(e.target, btn)
  } catch (e) {
    failure(e)
  } finally {
    if (btn) btn.disabled = false
  }
})
document.addEventListener('input', (e) => {
  if (e.target.id === 'prompt') {
    draft = e.target.value
    fit()
  }
  if (e.target.closest('#post-edit') && e.target.name === 'text') {
    const p = find('posts', $('#post-edit').dataset.id)
    $('#chars').textContent = e.target.value.length + ' / ' + db.networks[p.network][1]
  }
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.id === 'prompt') {
    e.preventDefault()
    submitTask()
  }
})
document.addEventListener('change', async (e) => {
  const { id, value } = e.target
  if (id === 'mode') {
    mode = value
    selection = []
    render()
    $('#prompt').focus()
  }
  if (id === 'provider') {
    if (value === 'grok' && !db.cloud) {
      e.target.value = 'local'
      show(
        'Connect Grok',
        `<p>Use a Grok API key for optional cloud inference. Local tasks work without a key.</p>${btn('connections', 'Open Connections', 'plug', 'primary')}`,
      )
      return
    }
    provider = value
    render()
  }
  if (id === 'filter') {
    filter = value
    render()
  }
  if (id === 'frequency') $('#daylabel').hidden = value !== 'weekly'
  if (e.target.closest('#rule') && e.target.name === 'mode')
    $('#rule-net').hidden = !['social', 'launch'].includes(value)
  if (id === 'attachment') {
    const file = e.target.files[0]
    if (!file) return
    if (file.size > 20000 || !/\.(txt|csv|json|md)$/i.test(file.name))
      return toast('Choose a small text, Markdown, JSON or CSV file.')
    const combined = draft + '\n\n' + file.name + '\n' + (await file.text())
    if (combined.length > 5000) return toast('The prompt and attachment must fit in 5,000 characters.')
    draft = combined
    render()
    $('#prompt').focus()
  }
})
try {
  await refresh()
  render()
} catch (e) {
  $('#view').textContent = 'Could not open Orbit. Refresh after starting the local server.'
}
async function api(method, payload) {
  const r = await fetch('/api/' + method, {
    method: payload ? 'POST' : 'GET',
    headers: { 'X-Orbit': '1', 'Content-Type': 'application/json' },
    body: payload ? JSON.stringify(payload) : null,
  })
  const data = await r.json()
  if (!r.ok) throw new Error(data.error || 'Unable to finish this action.')
  return data
}
async function refresh() {
  db = await api('state')
  if (!db.cloud) provider = 'local'
}
function show(title, body, wide = false) {
  modal.className = wide ? 'wide' : ''
  modal.innerHTML = `<div class="modalhead"><h2>${esc(title)}</h2>${btn('close', '', 'x', 'small', '', 'Close')}</div><div class="modalbody">${body}<p role="alert" id="dialog-error"></p></div>`
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function navigate(dest, id = '', tool = 'auto') {
  if (busy) {
    toast('Wait for the current task or stop it first.')
    return
  }
  page = dest
  chatId = id
  mode = tool
  draft = ''
  selection = []
  error = ''
  filter = 'all'
  modal.close()
  document.body.classList.remove('mobile-open')
  render()
  if (dest === 'home' && innerWidth > 700) $('#prompt').focus()
}
function drawOrbit() {
  const canvas = $('#art')
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  ctx.translate(320, 205)
  ctx.rotate(-0.29)
  ctx.globalCompositeOperation = 'multiply'
  for (let i = 0; i < 138; i++) {
    const t = (i * Math.PI * 2) / 138
    ctx.beginPath()
    for (let j = 0; j <= 200; j++) {
      const a = (j * Math.PI) / 100
      const r = 119 + 46 * Math.cos(2 * a + t) + 12 * Math.sin(3 * a - t)
      const x = r * Math.cos(a) * 1.23 + 32 * Math.sin(t)
      const y = r * Math.sin(a) * 0.83 + 40 * Math.cos(t + 1)
      if (j === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.lineWidth = 1.35
    ctx.strokeStyle = `hsla(${249 + 23 * Math.sin(t)},92%,${65 + 12 * Math.sin(2 * t)}%,.40)`
    ctx.stroke()
  }
}
function render() {
  const chat = find('chats', chatId)
  $('#sidebar').innerHTML =
    `<div class="brand"><img src="/orbit.svg" alt="">Orbit${btn('menu', '', 'x', 'small mobile', '', 'Close menu')}</div>
    ${btn('new', 'New task', 'plus', 'primary new')}
    <nav>${[
      ['sites', 'site'],
      ['posts', 'social'],
      ['routines', 'routine'],
    ]
      .map(([key, ico]) => btn(key, labels[key], ico, page === key ? 'current' : ''))
      .join('')}</nav>
    <div class="recents"><div class="overline">Recent</div>
    ${db.chats.map((c) => `<div class="history ${chatId === c.id ? 'current' : ''}">${btn('thread', c.title, '', '', c.id)}${btn('del-chats', '', 'trash', 'small', c.id, 'Delete conversation')}</div>`).join('') || '<p>Your tasks will appear here.</p>'}</div>
    <div class="sidelow">${btn('connections', 'Connections', 'plug', page === 'connections' ? 'current' : '')}
    <div class="profile"><span>${icon('model', 18)}</span><div>Local workspace<small>Saved on this device</small></div></div></div>`
  $('#bar').innerHTML =
    `${btn('menu', '', 'menu', 'small', '', 'Toggle sidebar')}<span>${esc(chat?.title || labels[page])}</span>
    <button type="button" data-action="connections" class="status ${db.online ? '' : 'offline'}"><i></i>${db.online ? 'Local model ready' : 'Ollama offline'}</button>`
  const view = $('#view')
  view.className = page
  if (page === 'home') {
    const talking = chat || busy
    view.innerHTML = talking
      ? `<div id="thread"><div class="stack">${(chat?.messages || []).map(message).join('')}${busy ? `<div class="user bubble">${esc(draft)}</div><div class="working"><img src="/orbit.svg" alt="">${mode === 'site' ? 'Building your website' : mode === 'social' ? 'Writing your drafts' : 'Working on your task'}<span class="dots">…</span></div>` : ''}</div></div>${composer()}`
      : `<section class="welcome"><canvas id="art" width="640" height="410" aria-hidden="true"></canvas>
      <h1>What can I do for you?</h1>${composer()}
      <div class="suggestions">${[
        ['site', 'Build a website'],
        ['social', 'Create social posts'],
        ['routine', 'Set up automation'],
      ]
        .map(
          ([k, name]) =>
            `<button data-action="quick" data-id="${k}"><span class="tile ${k}">${icon(k, 21)}</span>${name}${icon('arrow', 15)}</button>`,
        )
        .join('')}</div></section>`
    drawOrbit()
    fit()
    if (talking) {
      const start = [...document.querySelectorAll('.user')].at(-1)
      if (start)
        $('#thread').scrollTop = Math.max(
          0,
          start.getBoundingClientRect().top - $('#thread').getBoundingClientRect().top - 24,
        )
    }
  } else {
    view.innerHTML = `<section class="library"><div class="title"><h1>${labels[page]}</h1>${page === 'connections' ? '' : btn('create', { sites: 'Build website', posts: 'Create posts', routines: 'New automation' }[page], 'plus', 'primary')}</div>${library()}</section>`
  }
}
function composer() {
  return `<div class="composer">
    ${error ? `<div class="error">${esc(error)}</div>` : ''}
    ${!db.online && provider === 'local' ? '<div class="error">Start Ollama with the local model installed, or choose Grok under Connections.</div>' : ''}
    <form id="ask">
    <textarea id="prompt" rows="2" aria-label="Task" maxlength="5000" ${busy ? 'disabled' : ''} placeholder="${esc(placeholders[mode])}">${busy ? '' : esc(draft)}</textarea>
    <div class="tools">
    <label class="picker">${icon(mode, 16)}<span>${modes[mode]}</span>${icon('down', 15)}<select id="mode" aria-label="Task type" ${busy ? 'disabled' : ''}>${options(modes, mode)}</select></label>
    ${['social', 'launch'].includes(mode) ? btn('networks', selection.length ? selection.length + ' selected' : 'Networks', 'globe', 'subtle') : btn('attach', '', 'paper', 'small', '', 'Attach a text file')}
    <label class="picker provider">${icon('model', 16)}${esc(provider === 'local' ? db.model : db.cloudModel)}${icon('down', 15)}
    <select id="provider" aria-label="Model" ${busy ? 'disabled' : ''}>${option('local', db.model + ' · Local', provider)}${option('grok', db.cloud ? db.cloudModel + ' · Cloud' : 'Connect Grok…', provider)}</select></label>
    ${busy ? btn('stop', '', 'stop', 'send', '', 'Stop task') : `<button class="send" aria-label="Send task" title="Send task">${icon('send', 22)}</button>`}
    </div></form>
    <input id="attachment" type="file" accept=".txt,.md,.csv,.json" hidden>
    </div>`
}
function message(m, i) {
  if (m.role === 'user') return `<div class="user bubble">${esc(m.content)}</div>`
  const site = find('sites', m.site)
  const posts = m.posts.map((id) => find('posts', id)).filter(Boolean)
  return `<div class="assistant"><div class="by"><img src="/orbit.svg" alt="">Orbit <small>${esc(m.provider === 'grok' ? db.cloudModel : db.model)}</small>${btn('copy-message', '', 'copy', 'small', i, 'Copy answer')}</div>
    <div class="bubble">${esc(m.content).replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')}</div>
    ${site ? siteCard(site) : ''}
    ${posts.length ? `<div class="cards">${posts.map(postCard).join('')}</div>` : ''}
    </div>`
}
function siteCard(s) {
  return `<article class="pagecard"><div class="preview"><iframe loading="lazy" sandbox title="Preview of ${esc(s.copy.brand)}" src="/site/${s.id}" tabindex="-1"></iframe></div>
    <div class="row"><strong>${esc(s.copy.brand)}</strong>${btn('preview', 'Preview', 'arrow', 'outline', s.id)}${btn('edit-site', '', 'edit', 'small', s.id, 'Edit page')}<a class="small" href="/site/${s.id}?download" title="Download HTML">${icon('save')}</a>${btn('del-sites', '', 'trash', 'small', s.id, 'Delete page')}</div></article>`
}
function postCard(p) {
  return `<article><div class="row"><strong>${esc(db.networks[p.network][0])}</strong><small class="badge ${p.state}">${p.state === 'queued' && p.reminder ? 'Reminder' : p.state}</small></div>
    <p class="posttext">${esc(p.text)}</p>
    ${p.receipt ? `<small>${esc(p.target)} · ${esc(stamp(p.receipt.dueAt))} · ${esc(p.receipt.status)}</small>` : ''}
    ${p.state === 'unknown' ? '<small>Check Buffer before reposting.</small>' : ''}
    <div class="row bottom">${p.state === 'draft' ? btn('edit-post', 'Review', 'edit', 'outline', p.id) : ''}${btn('copy-post', '', 'copy', 'small', p.id, 'Copy post')}${btn('del-posts', '', 'trash', 'small', p.id, 'Remove local draft')}</div></article>`
}
function library() {
  if (page === 'connections') return connections()
  const actions =
    page === 'posts'
      ? '<div class="row">' +
        btn('manual', 'Write manually', 'edit', 'outline') +
        btn('activity', 'Profile activity', 'history', 'outline') +
        '</div>'
      : ''
  if (!db[page].length) {
    const texts = {
      sites: 'Build a responsive website from a brief, then edit and download the HTML.',
      posts: 'Draft a campaign for multiple networks, review it and schedule it through Buffer.',
      routines: 'Run a local task on a daily or weekly schedule. Results stay here for review.',
    }
    return (
      actions +
      `<div class="empty">${icon({ sites: 'site', posts: 'social', routines: 'clock' }[page], 34)}<h2>No ${labels[page] === 'Social studio' ? 'posts' : labels[page].toLowerCase()} yet</h2><p>${texts[page]}</p></div>`
    )
  }
  if (page === 'sites') return `<div class="cards">${db.sites.map(siteCard).join('')}</div>`
  if (page === 'posts') {
    const keys = [...new Set(db.posts.map((p) => p.network))]
    return `<div class="row split"><select id="filter" aria-label="Filter network">${option('all', 'All networks', filter)}${keys.map((k) => option(k, db.networks[k][0], filter)).join('')}</select>${actions}</div>
      <div class="cards">${db.posts
        .filter((p) => filter === 'all' || p.network === filter)
        .map(postCard)
        .join('')}</div>`
  }
  return `<p>Runs on this PC while Orbit is open. Missed tasks run once when the server restarts. Results stay local.</p>${db.routines
    .map(
      (
        r,
      ) => `<article><div class="row"><strong>${modes[r.mode]}</strong><small class="badge">${r.enabled ? 'Active' : 'Paused'}</small></div><p>${esc(r.text)}</p>
    <small>${esc(r.frequency)} · ${esc(r.at)} ${r.enabled ? '· Next ' + stamp(r.next) : ''}</small><p>${esc(r.last)}</p>
    <div class="row">${r.chat && find('chats', r.chat) ? btn('thread', 'View result', 'arrow', 'outline', r.chat) : ''}${btn('run-now', 'Run now', 'routine', 'outline', r.id)}${btn('toggle', r.enabled ? 'Pause' : 'Resume', '', 'outline', r.id)}${btn('del-routines', '', 'trash', 'small', r.id, 'Delete automation')}</div></article>`,
    )
    .join('')}`
}
function connections() {
  return `<article><div class="row">${icon('model')}<strong>Ollama · ${esc(db.model)}</strong><small class="badge">${db.online ? 'Ready' : 'Offline'}</small></div>
    <p>Your default model runs on this PC. Chats and drafts are saved in the local Orbit database.</p>${btn('refresh', 'Refresh status', '', 'outline')}</article>
    ${['grok', 'buffer']
      .map((k) => {
        const cloud = k === 'grok',
          connected = cloud ? db.cloud : db.connected
        return `<article><div class="row">${icon(cloud ? 'auto' : 'social')}<strong>${cloud ? 'Grok API' : 'Buffer'}</strong><small class="badge">${connected ? 'Key loaded' : 'Optional'}</small></div>
      <p>${cloud ? 'Select Grok in the composer to send your brief, recent messages and relevant page content to xAI. API charges may apply.' : 'Connect your profiles in Buffer, then add an API key to schedule reviewed drafts. Buffer receives the text, attached media URL, account and schedule you approve.'}</p>
      <a href="${cloud ? 'https://console.x.ai/' : 'https://developers.buffer.com/'}" rel="noreferrer" target="_blank">Get an API key ↗</a>
      <form class="keyform row" data-provider="${k}"><input aria-label="${k} API key" type="password" name="key" autocomplete="off" placeholder="API key for this session" ${connected ? '' : 'required'}><button class="primary">${connected ? 'Update' : 'Connect'}</button>${connected ? btn('disconnect', 'Clear', '', 'outline', k) : ''}</form>
      ${!cloud && connected ? `${btn('sync', 'Load profiles', '', 'outline')}<p>${db.channels.map((c) => esc(c.organization + ' / ' + c.name + ' · ' + db.networks[c.service][0])).join('<br>') || 'No compatible profiles loaded.'}</p>` : ''}</article>`
      })
      .join(
        '',
      )}<p>Keys entered here stay in server memory until cleared or restarted. Never put passwords or tokens in a prompt.</p>`
}
