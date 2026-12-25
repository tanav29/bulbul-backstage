## Sarvam AI

Before writing or changing code that calls Sarvam AI, read
https://docs.sarvam.ai/api/developer-tools/build-with-ai.md and follow its
"Instructions for AI agents".
Look up every endpoint, parameter and model ID in the docs (append `.md` to a
page URL, or use the sarvam-docs MCP server) instead of relying on memory.
Use the official `sarvamai` SDK and read the key from `SARVAM_API_KEY`.

## Project map for agents

Read only files relevant to the task; use `rg` before opening large files.
Avoid `node_modules`, `dist`, lockfiles, generated data and the full voice
catalog unless needed. `plan.md` is the roadmap; `README.md` is the user guide.

- UI and recording: `src/App.tsx`, `src/Workspace.tsx`, `src/components/`.
- Speech validation and voices: `src/lib/pro.js`, `src/data/voices.js`.
- Audio: `src/lib/audio.ts`; styling: `src/styles.css`.
- API: `server/index.mjs`; script storage and MCP: `server/script-*.mjs`.
- Verify relevant changes with `npm test` and `npm run build`.
