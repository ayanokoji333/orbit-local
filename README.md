<p align="center"><img src="public/orbit.svg" width="72" alt=""></p>
<h1 align="center">Orbit</h1>
<p align="center"><strong>Turn one brief into a landing page and a social campaign on your own computer.</strong></p>
<p align="center">
  <a href="https://github.com/ayanokoji333/orbit-local/actions/workflows/ci.yml"><img src="https://github.com/ayanokoji333/orbit-local/actions/workflows/ci.yml/badge.svg?branch=main" alt="Tests"></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-24%2B-327b50" alt="Node.js 24 or newer"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-7047da" alt="MIT license"></a>
</p>
<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/guide.md">User guide</a> ·
  <a href="research/ARCHITECTURE.md">Architecture</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

![Orbit workspace with a task composer and shortcuts for websites, social posts and automations](docs/images/workspace.png)

Orbit runs in your browser with a local Node.js server, SQLite and [Ollama](https://ollama.com/). You can create and revise a page, draft posts for 17 networks and schedule recurring work without an API key. You decide which drafts leave your computer.

## Quick start

Install [Node.js 24 or newer](https://nodejs.org/en/download) and [Ollama](https://ollama.com/download). Start Ollama, then run these commands in a terminal.

```sh
git clone https://github.com/ayanokoji333/orbit-local.git
cd orbit-local
ollama pull gemma3:1b
node server.mjs
```

Open **[http://127.0.0.1:4780](http://127.0.0.1:4780)**. The app uses built-in Node.js modules, so you can skip `npm install`. After the initial model download, local generation works offline.

On Windows, you can also download the [source ZIP](https://github.com/ayanokoji333/orbit-local/archive/refs/heads/main.zip), extract it and double-click **Start Orbit.cmd** after installing Node.js and pulling the model. Use **Stop Orbit.cmd** or `node server.mjs --stop` to stop Orbit.

## Try it with one brief

> Build a website for Juniper, a forest hiking club in the Alps. Use a forest green theme and draft launch posts for Instagram, X and LinkedIn.

| Edit the landing page | Review the social drafts |
| --- | --- |
| [![Edited Juniper landing page in Orbit](docs/images/website.png)](docs/images/website.png) | [![Instagram, X and LinkedIn drafts in Social studio](docs/images/social-studio.png)](docs/images/social-studio.png) |

1. In **Websites**, edit the text, colors and button destination. Download the responsive page as one HTML file that you can host yourself.
2. In **Social studio**, check each draft, add media and copy it or review a Buffer schedule. Publishing requires a separate confirmation for the profile and time.
3. In **Automations**, try “Every weekday at 9 am, draft an Instagram tip for new hikers.” The server must be running to generate drafts. Use **Run now** to test a schedule.

## What stays local

| Feature | Data flow |
| --- | --- |
| Default generation | Ollama serves Gemma 3 1B locally. Chats, websites, schedules and drafts are saved in a local SQLite database. |
| Optional Grok API | When you choose Grok and confirm, Orbit sends relevant context to xAI. API charges may apply. |
| Optional Buffer | Connect supported profiles for scheduling, metrics and comment review. Buffer receives posts you approve for scheduling. |

The [user guide](docs/guide.md) covers network support, configuration, data locations and troubleshooting. Hosted integrations were tested with simulated responses. Live capabilities depend on your accounts and permissions. Keep this single-user server on your own computer.

## Development

```sh
npm run check
```

This checks browser JavaScript syntax and runs the offline tests. GitHub Actions runs the same checks on Windows and Linux. See [CONTRIBUTING.md](CONTRIBUTING.md) for a separate development workspace.

Orbit is an independent project. Its [architecture notes](research/ARCHITECTURE.md) describe the public Grok sources and the SDK analysis performed with [REA](https://github.com/morluto/rea). Local generation uses Ollama. The reference files under `research/` are optional reading.

## License

Orbit is released under the [MIT License](LICENSE). The unmodified [Grok-1 reference files](research/grok-1/) retain xAI’s [Apache 2.0 license](research/grok-1/LICENSE.txt). Model weights and API keys are excluded.
