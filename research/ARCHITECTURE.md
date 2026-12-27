# Grok architecture and the local reconstruction

## What the source establishes

Grok covers several different systems. The released neural networks, the chat and X prompts, the public coding agent and the customer API client answer different questions. The production grok.com backend and the exact deployment of the live @grok account were not available in these releases. No private server code, user accounts or network sessions were inspected.

### Model layer

| Public artifact | Evidence |
| --- | --- |
| [Grok-1 release](https://github.com/xai-org/grok-1) | 314B-parameter mixture-of-experts Transformer, 64 layers, model width 6,144, 48 query heads and eight key/value heads. Two of eight experts are selected per token. The vocabulary has 131,072 entries and context is 8,192 tokens. |
| [Grok-2 configuration](https://huggingface.co/xai-org/grok-2/blob/main/config.json) | 64 hidden layers, width 8,192, 64 attention heads and eight key/value heads. Two of eight experts are selected per token. |
| [Grok-2 serving instructions](https://huggingface.co/xai-org/grok-2) | The published example uses a checkpoint of roughly 500 GB with tensor parallelism across eight GPUs, each with over 40 GB of memory. |

The local [run.py](grok-1/run.py) specifies the Grok-1 model and sharding configuration. In [model.py](grok-1/model.py), `RotaryEmbedding` handles position information, `KVMemory` stores attention state and `MoELayer` calls the router and selects the highest scoring experts. The [runners](grok-1/runners.py) and [checkpoint reader](grok-1/checkpoint.py) cover generation and parameter loading. The released model code alone cannot produce a deployed assistant.

The eight text files under `grok-1/` are unmodified upstream files. [The manifest](grok-1-sources.json) records their Git blob identifiers. The [Apache 2.0 license](grok-1/LICENSE.txt) is included. Large model weights and the tokenizer binary are omitted. This reference folder is independent of Orbit and its Python requirements are unnecessary for the app.

Orbit defaults to Gemma 3 1B served by Ollama. Local inference has different quality, knowledge and tool capabilities from Grok. For optional hosted Grok inference, Orbit uses xAI's [Responses API with structured output](https://docs.x.ai/developers/model-capabilities/text/structured-outputs) and requests `store: false`.

### Assistant and tools

- [xAI's prompt repository](https://github.com/xai-org/grok-prompts) separates conversational assistant behavior, the X bot and post analysis. Those templates refer to capabilities provided by a host. They do not implement retrieval, memory or publishing. Orbit uses new task-specific instructions.
- [Grok Build](https://github.com/xai-org/grok-build) publishes an agent runtime in Rust. The inspected source revision file recorded `559751fdcec02d413e4c57c8832ab275e4f44980`. The repository separates a terminal interface, shell runtime, tools and workspace. Its [agent module](https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-agent/src/lib.rs) exposes agent construction, prompt context, tool selection and context compaction. The [permissions guide](https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-pager/docs/user-guide/22-permissions-and-safety.md) describes how actions are reviewed.
- Orbit uses a smaller, explicit set of operations. Model text cannot run a shell, take over the desktop, choose social credentials or submit an outbound post. A local program selects the tool, validates the model output and performs the permitted operation.

### REA findings

The [REA CLI](https://github.com/morluto/rea) inspected the distributed JavaScript for the [official Grok SDK](https://github.com/xai-org/xai-sdk-ts). The target was `@grok/sdk@0.2.17/dist`. The first pass parsed all 70 selected files with zero parse failures. The tool recorded 45,340 syntax nodes and unresolved semantic information in 10 sources. The structure pass yielded 89 graph nodes and 229 edges. [The exported graph](sdk-graph.json) includes the artifact digest, coverage, limitations and resolved import pairs. Raw tool outputs contain machine-specific paths and stay outside version control.

| REA import path | Interpretation checked against the public SDK |
| --- | --- |
| `client.js → resources/responses.js` | The client exposes response generation as a distinct API resource. |
| `resources/responses.js → http.js, response.js, stream.js` | The response resource delegates HTTP transport, completed response handling and stream processing. |
| `stream.js → sse.js, partial-json.js` | Stream parsing and incremental structured content are separate client responsibilities. |

These are static dependencies. They cannot establish what happens inside the hosted model service. Orbit uses ordinary JSON responses and a direct HTTP adapter, so it does not need the SDK or REA at runtime.

To reproduce the static inspection on Windows, run these commands in a separate temporary directory with Node.js and npm installed. The last command produces a large result.

```powershell
npm.cmd install --ignore-scripts --omit=optional --no-audit --no-fund rea-agents@7.2.0 node-win-x64@24.22.1 @grok/sdk@0.2.17
node_modules\node-win-x64\bin\node.exe node_modules\rea-agents\scripts\rea.mjs analyze-javascript-application node_modules\@grok\sdk\dist --json > rea.json
node_modules\node-win-x64\bin\node.exe node_modules\rea-agents\scripts\rea.mjs analyze-javascript-application node_modules\@grok\sdk\dist --semantic-analysis structure-only --detail complete --json --filter-output normalized_result > structure.json
```

## Local data flow

```text
Browser on 127.0.0.1:4780
  ├─ Task or recurring job → explicit mode or intent rules
  │    ├─ Ollama /api/chat on 127.0.0.1:11434
  │    └─ optionally, confirmed Grok /v1/responses request
  │         ↓
  │    Local validation and SQLite transaction
  │    ├─ Conversation or copy-ready reply
  │    ├─ Website fields → escaped HTML → local preview or file
  │    └─ Per-network drafts → editable review
  ├─ User-selected profile → Buffer activity and metrics
  └─ Approved draft revision + profile + time → Buffer createPost
```

The scheduler claims a due job by updating its next run before generation. It serializes inference and never submits an external post. A manual run leaves the planned time alone. Explicit scheduling checks the latest saved draft revision, network, account, timing and media. An interrupted or unconfirmed request is marked for manual verification. Review the actual Buffer queue before resending.

## What was verified

- REA ran on the SDK, and the local Grok-1 files matched the upstream Git blob identifiers.
- Real Ollama inference produced a website and drafts across 17 networks. A browser run generated a website plus three drafts, edited a draft, persisted state across restart and ran an Instagram draft automation.
- The offline test suite covers dispatch, structured outputs, export escaping, schedule calculations, account matching, provider boundaries and repeat submission.
- Buffer and hosted Grok were checked with simulated responses only. The workspace had no keys. No production account was queried, no external scheduling mutation ran and no content was published.
