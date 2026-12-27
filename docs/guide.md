# Using Orbit

Start with the [installation instructions](../README.md#quick-start). Orbit uses Ollama by default. The hosted Grok API and Buffer are optional.

## Open Orbit

- Open [Orbit on this PC](http://127.0.0.1:4780/) while the server is running.
- After a restart, double-click **Start Orbit.cmd**. It starts Ollama if necessary, launches Orbit and opens your browser. Keep the server window running while you want local automations.
- Double-click **Stop Orbit.cmd** to shut down Orbit. This leaves Ollama running. Closing a browser tab does not stop the server.

The command line equivalents on all platforms are `node server.mjs` and `node server.mjs --stop`. The double-click launchers are for Windows. Node may print an experimental SQLite warning.

## Try a task

> Make a website for Luma, a Mumbai architecture studio. Use a dark theme and write launch posts for Instagram, X and LinkedIn.

Open **Websites** to review, edit, open or download a single-file HTML page. Each generated version has its own local URL. The button links to the offerings section until you set a destination in **Edit page**. Reply in the original thread to request a revision. The builder uses a responsive page template with generated copy, themes and artwork. It does not deploy websites, create backend applications or host them on the public internet.

> Create a campaign for all major networks about our new pottery classes. No prices or dates.

Open **Social studio** to edit individual drafts and add a media URL. Use **Write manually** for original copy. The paperclip imports the contents of small text files into the prompt. Prompts have a 5,000-character limit. The local model is small. Review factual claims, names, links and dates before using the result. If Auto chooses the wrong action, select a specific tool in the composer.

> Every weekday at 9 am, draft a short Instagram tip for my design studio.

Confirm the schedule in **Automations**. You can choose daily, weekdays or a day of the week, use `{{date}}` in the instructions and test with **Run now**. The scheduler checks every 30 seconds using this computer's local time. It runs one job at a time and catches up once per missed schedule. It only generates local output. A scheduled Buffer post already accepted by Buffer can still go out after Orbit stops.

## Connect accounts

**Connections → Buffer** accepts an API key from [Buffer](https://developers.buffer.com/guides/getting-started.html). Link the actual profiles in Buffer first. Load profiles in Orbit, choose **Social studio → Review**, select a profile and optional future time, then use **Review schedule**. Check the final content, account, media and delivery method. Only the final approval sends the post. An empty time selects the next available queue slot. Manage or cancel accepted items in Buffer. Deleting a local copy does not cancel the remote item.

| Capability | Networks |
| --- | --- |
| Drafting and Buffer integration | Instagram, X, LinkedIn, YouTube, Facebook, TikTok, Threads, Pinterest, Bluesky, Mastodon, Google Business and Substack |
| Copy-ready drafts | Reddit, WhatsApp, Telegram, Discord and Snapchat |

Live features depend on your connected profiles, network support, permissions and plan. Use a publicly accessible HTTPS media URL for Instagram, YouTube, TikTok and Pinterest. YouTube also needs a video title, category, audience and visibility. Pinterest needs a board service ID. Some profiles only support a mobile reminder and require you to finish publishing. See [Buffer scheduling](https://developers.buffer.com/guides/posts-and-scheduling.html) and [network requirements](https://developers.buffer.com/guides/character-limits.html).

**Social studio → Profile activity** requests up to 20 recent results per profile and view. It can load published posts with available metrics, scheduled items and comments. Buffer marks the [comment inbox query](https://developers.buffer.com/reference.html) experimental. A selected comment becomes an editable prompt for a local reply. Check and copy the reply to the original platform. Orbit does not send DMs or automatically respond to comments.

**Connections → Grok API** accepts an optional [xAI API key](https://console.x.ai/). Choose the cloud model in the composer. You are prompted before a task sends its brief, relevant recent history and page content to the paid API. A launch or multi-network task may make several model requests. Scheduled generation always uses the local model.

## Data and configuration

Orbit saves chats, drafts, generated pages and schedules in `%LOCALAPPDATA%\OrbitLocal\orbit.sqlite` on Windows. Where `LOCALAPPDATA` is unset, the default is `~/OrbitLocal/orbit.sqlite`. These records are plain local data. Treat the database and any backups as private. The app binds to 127.0.0.1 and assumes a trusted single-user computer. Other programs on this machine can reach local services. Keep the server off shared networks.

Keys entered in Connections stay in the running server's memory. You can clear them or stop Orbit. Environment keys reload on restart. Do not paste keys into task prompts. Prompts and media URLs are stored with their local records. Review any text supplied by other people before using it.

| Optional environment variable | Default |
| --- | --- |
| `ORBIT_MODEL` | `gemma3:1b` on the local Ollama server at 127.0.0.1:11434 |
| `ORBIT_PORT` | `4780` |
| `ORBIT_DIR` | Database folder described above |
| `XAI_API_KEY` or `GROK_API_KEY` | Unset |
| `XAI_MODEL` | `grok-4.7` |
| `BUFFER_API_KEY` | Unset |

To change the local model, choose an installed Ollama chat model with [structured output](https://docs.ollama.com/capabilities/structured-outputs) support. Stop Orbit, set `$env:ORBIT_MODEL` to the installed model name in PowerShell and run `node server.mjs`. Check available models with `ollama list`. The first response can be slower while the model loads.

## Source and verification

- Read [Architecture and evidence](../research/ARCHITECTURE.md) for the public Grok source, REA results and limits of the reconstruction.
- Run `node --test` for the offline tests. These use a temporary in-memory database and mocked service responses.
- `server.mjs` implements the local API, database and scheduler. `agent.mjs` routes tasks and handles inference. `site.mjs` renders HTML. `social.mjs` validates post metadata and integrates Buffer. `public/` is the browser UI.

## Troubleshooting

| Symptom | What to try |
| --- | --- |
| Ollama offline | Check that `ollama list` includes the selected model. Run `ollama pull gemma3:1b` for the default, then refresh Connections. |
| Address already in use | Open the running instance or set a different `ORBIT_PORT`. Use the same port when running the stop command. |
| Empty Buffer profile list | Verify the profiles in Buffer, check key permissions and choose **Load profiles**. Only supported profiles appear. |
| A delivery is unconfirmed | Check the Buffer queue for that account before retrying. A network interruption can hide a successful response. |
