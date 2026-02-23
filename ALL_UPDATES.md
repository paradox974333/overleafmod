# VibeDocx — All Updates Documentation

## Architecture Overview

```mermaid
graph TB
    subgraph Frontend
        UI[VibeDocx UI]
        CM[CodeMirror 6 Editor]
        PP[PDF Preview]
        Chat[AI Chat Panel]
        WS_C[Socket.IO Client]
    end

    subgraph Backend
        API["/api/agent/chat"]
        CompileAPI["/api/compile"]
        AL[Agent Loop]
        MCP[MCP Executor - 30 tools]
        TS[Tenant Store]
        WS_S[Socket.IO Server]
        LC[LaTeX Compiler - pdflatex]
    end

    subgraph LLM["LLM Providers"]
        NV[NVIDIA NIM - Kimi K2.5]
        OR[OpenRouter]
        GM[Gemini]
    end

    UI --> CM
    UI --> PP
    UI --> Chat
    Chat -->|POST| API
    PP -->|POST| CompileAPI
    API --> AL
    AL -->|Tool Calls| MCP
    MCP -->|Read/Write| TS
    AL -->|After Edit| WS_S
    WS_S -->|doc:update| WS_C
    WS_C -->|Sync| CM
    CompileAPI --> LC
    AL --> NV
    AL --> OR
    AL --> GM
```

---

## Changes Summary

### 1. Rename: Vibe Docs → VibeDocx
- Updated branding in TopNavBar, system prompt, LLM config headers, default LaTeX template

### 2. Color Restoration
All components now use the original Neuragent dark theme via Tailwind tokens:

| Token | Color | Used For |
|-------|-------|----------|
| `bg-background-primary` | `#0a0a0a` | Main backgrounds |
| `bg-background-secondary` | `#141414` | Cards, panels |
| `bg-background-tertiary` | `#1e1e1e` | Hover states, tertiary |
| `bg-panel-dark` | `#1a1a1a` | Toolbars |
| `border-panel-border` | `#2a2a2a` | All borders |
| `text-text-primary` | `#ffffff` | Primary text |
| `text-text-secondary` | `#9ca3af` | Secondary text |
| `text-purple-primary` | `#8b5cf6` | Accents, active states |

### 3. Right Panel UI Restoration
Matched the original Neuragent screenshot:
- 👋 wave emoji as centerpiece
- "To get started, you can try asking one of these:" text
- 4 card-style sample question buttons with colored icons (purple, blue, green)
- Full-width cards with rounded corners and dark bg
- Chat input at bottom with sparkle icon

### 4. NVIDIA NIM Integration (Kimi K2.5)

| Setting | Value |
|---------|-------|
| Provider | `nvidia` |
| Base URL | `https://integrate.api.nvidia.com/v1` |
| Model | `moonshotai/kimi-k2.5` |
| API Format | OpenAI-compatible |
| Env Variable | `NVIDIA_API_KEY` |

**Architecture**: The agent loop uses a unified `runOpenAICompatibleLoop()` function that works with both NVIDIA NIM and OpenRouter, eliminating code duplication. Provider routing:

```
nvidia  → runOpenAICompatibleLoop (NVIDIA base URL)
openrouter → runOpenAICompatibleLoop (OpenRouter base URL)
gemini  → runGeminiLoop (Google SDK)
```

### 5. WebSocket Real-Time Sync

**Server** ([socketServer.ts](file:///Users/armaanpatnaik/Desktop/Neuragent/src/lib/socket/socketServer.ts)):
- Socket.IO server at path `/api/socketio`
- Tenant-based rooms (`tenant:{id}`)
- Events: `doc:update`, `doc:patch`, `doc:cursor`, `doc:compile`
- Helper functions: `emitDocumentUpdate()`, `emitCompileResult()`

**Client** ([useSocket.ts](file:///Users/armaanpatnaik/Desktop/Neuragent/src/hooks/useSocket.ts)):
- React hook: `useSocket(tenantId)`
- Returns: `isConnected`, `lastUpdate`, `sendPatch()`, `sendCursor()`
- Auto-joins tenant room on connect

**Integration**: After AI edits document via the chat API, `emitDocumentUpdate()` pushes the new content to all connected clients via WebSocket.

### 6. Server-Side LaTeX Compilation

**Compiler** ([latexCompiler.ts](file:///Users/armaanpatnaik/Desktop/Neuragent/src/lib/latex/latexCompiler.ts)):
- Uses system `pdflatex` binary
- Creates temp directory per build
- Runs pdflatex twice (for references/TOC)
- Extracts errors from log file
- Auto-cleans temp files

**API** ([/api/compile](file:///Users/armaanpatnaik/Desktop/Neuragent/src/app/api/compile/route.ts)):
- POST with `{ latex: "..." }` → returns `{ success, pdf (base64), errors }`
- Returns 501 if pdflatex not installed

**Preview Fallback** ([PdfPreview.tsx](file:///Users/armaanpatnaik/Desktop/Neuragent/src/components/editor/PdfPreview.tsx)):
1. Try server-side compile first (full LaTeX support)
2. If server returns 501, fall back to client-side `latex.js`
3. Shows "Server" or "Client" mode indicator

---

## File Change Index

### New Files
| File | Purpose |
|------|---------|
| [socketServer.ts](file:///Users/armaanpatnaik/Desktop/Neuragent/src/lib/socket/socketServer.ts) | Socket.IO server with tenant rooms |
| [useSocket.ts](file:///Users/armaanpatnaik/Desktop/Neuragent/src/hooks/useSocket.ts) | Client hook for real-time sync |
| [latexCompiler.ts](file:///Users/armaanpatnaik/Desktop/Neuragent/src/lib/latex/latexCompiler.ts) | pdflatex wrapper for server-side compile |
| [compile/route.ts](file:///Users/armaanpatnaik/Desktop/Neuragent/src/app/api/compile/route.ts) | LaTeX compile API endpoint |
| [socket/route.ts](file:///Users/armaanpatnaik/Desktop/Neuragent/src/app/api/socket/route.ts) | Socket.IO health check endpoint |

### Modified Files
| File | Changes |
|------|---------|
| [TopNavBar.tsx](file:///Users/armaanpatnaik/Desktop/Neuragent/src/components/layout/TopNavBar.tsx) | VibeDocx branding + Tailwind tokens |
| [RightPanel.tsx](file:///Users/armaanpatnaik/Desktop/Neuragent/src/components/layout/RightPanel.tsx) | Wave emoji, card-style questions, original colors |
| [LeftPanel.tsx](file:///Users/armaanpatnaik/Desktop/Neuragent/src/components/layout/LeftPanel.tsx) | Tailwind tokens |
| [LatexToolbar.tsx](file:///Users/armaanpatnaik/Desktop/Neuragent/src/components/editor/LatexToolbar.tsx) | Tailwind tokens |
| [LatexEditor.tsx](file:///Users/armaanpatnaik/Desktop/Neuragent/src/components/editor/LatexEditor.tsx) | Tailwind tokens, gutter colors |
| [PdfPreview.tsx](file:///Users/armaanpatnaik/Desktop/Neuragent/src/components/editor/PdfPreview.tsx) | Server-side compile + fallback + Tailwind tokens |
| [ChatInput.tsx](file:///Users/armaanpatnaik/Desktop/Neuragent/src/components/chat/ChatInput.tsx) | Original utility classes restored |
| [llm.ts](file:///Users/armaanpatnaik/Desktop/Neuragent/src/config/llm.ts) | NVIDIA NIM provider, VibeDocx branding |
| [agentLoop.ts](file:///Users/armaanpatnaik/Desktop/Neuragent/src/lib/agent/agentLoop.ts) | Unified OpenAI-compatible loop, NVIDIA routing |
| [tenantStore.ts](file:///Users/armaanpatnaik/Desktop/Neuragent/src/lib/tenant/tenantStore.ts) | latex.js compatible template, VibeDocx author |
| [chat/route.ts](file:///Users/armaanpatnaik/Desktop/Neuragent/src/app/api/agent/chat/route.ts) | WebSocket emit after agent edits |
| [.env](file:///Users/armaanpatnaik/Desktop/Neuragent/.env) | NVIDIA_API_KEY, LLM_PROVIDER=nvidia |

### Dependencies Added
- `socket.io` — WebSocket server
- `socket.io-client` — WebSocket client
- `node-latex` — LaTeX compilation helper

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `LLM_PROVIDER` | `nvidia` | Active LLM: `nvidia`, `openrouter`, or `gemini` |
| `NVIDIA_API_KEY` | — | NVIDIA NIM API key for Kimi K2.5 |
| `NVIDIA_MODEL` | `moonshotai/kimi-k2.5` | Model to use on NVIDIA NIM |
| `OPENROUTER_API_KEY` | — | OpenRouter API key (optional) |
| `GEMINI_API_KEY` | — | Google Gemini API key (fallback) |

---

## Setup Instructions

```bash
# 1. Install dependencies
npm install

# 2. Set environment variables (already configured in .env)
# NVIDIA_API_KEY is set for Kimi K2.5

# 3. Optional: Install pdflatex for server-side compilation
# macOS: brew install --cask mactex-no-gui
# Ubuntu: sudo apt install texlive-latex-base

# 4. Start dev server
npm run dev
```
