export const networks = {
  instagram: ['Instagram', 2200, 'photo caption with a hook'],
  twitter: ['X', 280, 'one punchy tweet under 220 characters'],
  linkedin: ['LinkedIn', 3000, 'professional takeaway, with a specific example'],
  youtube: ['YouTube', 5000, 'brief video description with a reason to watch'],
  facebook: ['Facebook', 5000, 'friendly community update'],
  tiktok: ['TikTok', 2200, 'very short video hook and caption'],
  threads: ['Threads', 500, 'conversational observation with a question'],
  pinterest: ['Pinterest', 500, 'searchable description of a visual pin'],
  bluesky: ['Bluesky', 300, 'personal observation under 220 characters'],
  mastodon: ['Mastodon', 500, 'community update with descriptive hashtags'],
  googlebusiness: ['Google Business', 1500, 'local business update without phone numbers'],
  substack: ['Substack', 10000, 'short newsletter note'],
  reddit: ['Reddit', 40000, 'informative discussion starter'],
  whatsapp: ['WhatsApp', 4096, 'concise update for an opted-in group'],
  telegram: ['Telegram', 4096, 'short channel announcement'],
  discord: ['Discord', 2000, 'casual server announcement'],
  snapchat: ['Snapchat', 250, 'one short story caption'],
}
export const supported = [
  'instagram',
  'twitter',
  'linkedin',
  'youtube',
  'facebook',
  'tiktok',
  'threads',
  'pinterest',
  'bluesky',
  'mastodon',
  'googlebusiness',
  'substack',
]
export function check(condition, message) {
  if (!condition) throw Object.assign(new Error(message), { public: true })
}

export function chooseNetworks(prompt, selection = []) {
  if (selection.length) {
    check(
      selection.every((k) => Object.hasOwn(networks, k)),
      'Select a listed network.',
    )
    return [...new Set(selection)]
  }
  if (
    /\b(all|every)\s+((major|my|the|social)\s+)*(networks?|channels?|platforms?|socials?|accounts?)\b/i.test(
      prompt,
    )
  )
    return Object.keys(networks)
  const names = Object.keys(networks).filter((k) =>
    new RegExp('\\b' + networks[k][0] + '\\b', k === 'twitter' ? '' : 'i').test(prompt),
  )
  if (/\b(twitter|tweets?)\b/i.test(prompt)) names.push('twitter')
  if (/\binsta(gram)?\b/i.test(prompt)) names.push('instagram')
  return names.length ? [...new Set(names)] : ['instagram', 'twitter', 'linkedin']
}

export function preparePost(post, channel, when) {
  const key = post.network
  check(
    channel && channel.service === key && supported.includes(key),
    'Choose a connected Buffer profile for this network.',
  )
  const text = post.text.trim()
  check(text && text.length <= networks[key][1], 'Check the caption length for this network.')
  const reminder =
    (key === 'facebook' && channel.type === 'group') || (key === 'instagram' && channel.type === 'profile')
  check(!reminder || channel.hasActiveMemberDevice, 'Enable Buffer mobile reminders for this profile first.')
  const input = {
    channelId: channel.id,
    text,
    assets: [],
    aiAssisted: true,
    needsApproval: false,
    schedulingType: reminder ? 'notification' : 'automatic',
    mode: when ? 'customScheduled' : 'addToQueue',
  }
  if (when) {
    check(Date.parse(when) > Date.now() + 30000, 'Choose a future time at least a minute from now.')
    input.dueAt = new Date(when).toISOString()
  }
  const video = post.kind === 'video'
  if (post.media) {
    let url
    try {
      url = new URL(post.media)
    } catch {}
    check(
      url?.protocol === 'https:' && !url.username && !url.password,
      'Use a public HTTPS file URL without login details.',
    )
    input.assets = [{ [video ? 'video' : 'image']: { url: url.href } }]
  }
  if (['instagram', 'tiktok', 'pinterest', 'youtube'].includes(key))
    check(post.media, 'This network needs a public media URL.')
  if (key === 'facebook') input.metadata = { facebook: { type: 'post' } }
  if (key === 'instagram')
    input.metadata = { instagram: { type: video ? 'reel' : 'post', shouldShareToFeed: true } }
  if (key === 'pinterest') {
    check(post.board?.trim(), 'Add the Pinterest board service ID.')
    input.metadata = { pinterest: { boardServiceId: post.board.trim() } }
  }
  if (key === 'googlebusiness') {
    check(!video || !post.media, 'Google Business posts support images only.')
    input.metadata = { google: { type: 'whats_new' } }
  }
  if (key === 'youtube') {
    check(
      video && post.title?.trim() && post.title.length <= 100 && !/[<>]/.test(text + post.title),
      'Provide a video and a title of up to 100 characters. Remove angle brackets.',
    )
    check(['private', 'public', 'unlisted'].includes(post.privacy), 'Select YouTube visibility.')
    check(/^(1|2|10|15|17|19|20|22|23|24|25|26|27|28|29)$/.test(post.category), 'Select a YouTube category.')
    check(['yes', 'no'].includes(post.kids), 'Select the intended YouTube audience.')
    input.metadata = {
      youtube: {
        title: post.title,
        privacy: post.privacy,
        categoryId: post.category,
        madeForKids: post.kids === 'yes',
        type: post.short ? 'short' : 'regularVideo',
      },
    }
  }
  return input
}

export class BufferClient {
  constructor(key, request = fetch) {
    this.key = key
    this.request = request
  }
  async call(query, variables = {}) {
    check(this.key, 'Add a Buffer key under Connections first.')
    const response = await this.request('https://api.buffer.com', {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.key },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({ query, variables }),
    })
    check(response.ok, 'Buffer returned HTTP ' + response.status + '. Check your connection and API key.')
    const value = await response.json()
    check(!value.errors?.length, 'Buffer: ' + String(value.errors?.[0]?.message).slice(0, 300))
    return value.data
  }
  async channels() {
    const { account } = await this.call('query { account { organizations { id name } } }')
    const result = []
    for (const org of account.organizations) {
      const response = await this.call(
        `query Profiles($input: ChannelsInput!) {
        channels(input: $input) { id name service type hasActiveMemberDevice }
      }`,
        { input: { organizationId: org.id } },
      )
      for (const ch of response.channels)
        if (supported.includes(ch.service))
          result.push({ ...ch, organization: org.name, organizationId: org.id })
    }
    return result
  }
  async activity(channel, view) {
    check(channel, 'Choose a connected account.')
    const scope = { organizationId: channel.organizationId, channelIds: [channel.id] }
    if (view === 'comments') {
      const data = await this.call(
        `query Inbox($input: EngagementInboxByChannelIdsInput!){
        engagementInboxByChannelIds(first:20,input:$input){
          edges { node { ... on Comment { text publishedAt publicUrl isOwnEngagement isDeleted } } }
        }
      }`,
        { input: { ...scope, engagementType: 'comment' } },
      )
      return data.engagementInboxByChannelIds.edges
        .map((e) => e.node)
        .filter((c) => c.text && !c.isOwnEngagement && !c.isDeleted)
    }
    check(view === 'posts' || view === 'queue', 'Select posts, queue or comments.')
    const stats = view === 'posts' ? 'metrics {name value}' : ''
    const data = await this.call(
      `query Latest($input: PostsInput!){
      posts(first:20,input:$input){
        edges { node { text status dueAt sentAt externalLink ${stats} } }
      }
    }`,
      {
        input: {
          organizationId: scope.organizationId,
          filter: { channelIds: scope.channelIds, status: [view === 'posts' ? 'sent' : 'scheduled'] },
        },
      },
    )
    return data.posts.edges.map((e) => e.node)
  }
  async schedule(input) {
    const { createPost } = await this.call(
      `mutation Schedule($input: CreatePostInput!) {
      createPost(input:$input) {
        ... on PostActionSuccess {post {id dueAt status}}
        ... on MutationError {message}
      }
    }`,
      { input },
    )
    check(
      createPost?.post?.id,
      'Buffer: ' +
        String(createPost?.message || 'No post confirmation. Check your queue before trying again.').slice(
          0,
          350,
        ),
    )
    return createPost.post
  }
}
