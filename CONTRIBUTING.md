# Contributing to Orbit

Use Node.js 24 or newer. The server and test suite use Node's built-in modules. Run `npm run check` to check browser syntax and run the tests. No API key, model download or package installation is needed for this command.

## Local development

1. Create a branch from `main`. Keep each change focused on one behavior.
2. Use a separate data directory and port when testing. For example, run the following in PowerShell from the repository root.

   ```powershell
   $env:ORBIT_DIR = "$PWD/.local/dev"
   $env:ORBIT_PORT = "4781"
   node server.mjs
   ```

3. Open [the development server](http://127.0.0.1:4781/). Use fictional briefs and accounts. For inference, install the model in the [quick start](README.md#quick-start).
4. Add regression tests under `test/`. Mock hosted services. Keep actions that send data or schedule posts behind explicit review.
5. Run `npm run check` and `git diff --check` before submitting a pull request. Describe what changed and how you verified it. For visual changes, include a screenshot with fictional data.

Keep personal conversations, access tokens, media links, databases, archives and raw analysis logs out of commits and issue reports. The upstream files under `research/grok-1/` are preserved verbatim so their hashes remain verifiable.
