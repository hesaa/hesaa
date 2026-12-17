---
title: "Wisp — Native WhatsApp Desktop Client"
date: "Nov 2026"
tags: ["Go", "SQLite", "Win32", "MCP"]
excerpt: "Native Windows WhatsApp client in Go that skips the browser runtime, runs multiple accounts side by side, and uses ~10.9x less RAM than WhatsApp Web."
description: "Lightweight native Windows WhatsApp client in Go with multi-account support, local SQLite history, and a built-in MCP server."
url: "https://github.com/hesaa/wisp"
category: personal
gallery:
  - src: "/images/wisp-chat.png"
    alt: "Wisp main chat window with multi-account rail"
    caption: "Multi-account rail, chat list, reactions, mentions, and inline media"
  - src: "/images/wisp-media.png"
    alt: "Wisp built-in media viewer"
    caption: "Built-in media viewer with Copy, Save as, and Open with actions"
  - src: "/images/wisp-privacy.png"
    alt: "Wisp Privacy & Security settings"
    caption: "Per-account privacy controls, disappearing timer, and PIN app lock"
---

Keeping WhatsApp Web open in a browser tab shouldn't cost 500–600+ MB of RAM and nine background web workers — and juggling separate WhatsApp accounts shouldn't require multiple browser profiles.

I built **Wisp** to fix both. It's a native Windows desktop client written in Go (distributed as a single `23.5 MB` `.exe` on disk) that connects directly to WhatsApp's multi-device protocol, keeps multiple accounts on one left-hand rail, stores your chats locally in SQLite, and sits quietly in the system tray when you close the window.

## Why No Electron or WebView2

Most desktop chat clients are a Chromium tab wrapped in a binary. Wisp drops the browser runtime altogether and talks directly to Windows:

- **Direct Win32 UI (`lxn/walk`):** Chat bubbles, scrolling, and text layout render with GDI, while Direct2D/DirectWrite loads lazily only when a message contains color emoji. Inline video playback uses Windows Media Foundation directly.
- **Local-First Storage (`modernc.org/sqlite`):** Chats, contacts, settings, and linked-device keys live locally in `wisp.db` and `session.db` with an on-disk media cache — zero CGO dependencies and instant startup.
- **Multi-Account Side by Side:** Link personal and work numbers in one single-instance window and switch between them from the account rail without spawning separate app instances.

## Measured Footprint vs. WhatsApp Web

Measured side by side on the same Windows 11 x64 machine (8 logical cores) via Windows Performance Counters:

![Wisp vs WhatsApp Web live Windows CPU and RAM comparison](/images/wisp-benchmark.svg)

- **10.9× less RAM active, 174× less in the tray:** `wisp.exe` holds `48.1 MB` Private Working Set (`73.2 MB` total Working Set) when active and trims down to `3.0 MB` Private Working Set (`8.6 MB` total) in the tray — compared to `523.8 MB` Private Working Set (`617.6 MB` total) for a settled `web.whatsapp.com` browser tab alone, before even counting the browser's main and GPU processes.
- **Zero idle CPU:** Wisp idles at `0%` CPU across `25` threads with zero web workers, while the `web.whatsapp.com` tab ran `32` threads and `9` dedicated web workers (peaking past `636–674 MB` RAM and `107` browser CPU during sync).

## Privacy & Built-In MCP Server

Because Wisp owns the protocol and UI layer, it includes controls WhatsApp Web doesn't offer:

- **App Lock & Presence Control:** Optional PIN lock hides your chats on startup, tray restore, or Windows lock while keeping accounts connected in the background — masking notification previews and taking your online status offline. Includes **Appear offline**, **Ghost typing**, private read receipts, local disappearing-message cleanup, and Mark-of-the-Web tagging on downloaded files.
- **Built-In Media & Messaging:** Inline viewer for photos, stickers, animated WebP/GIFs, and videos, plus GIPHY search, link previews, `@` mention resolution, contact/group details, and edit/forward/delete support.
- **AI Assistant Bridge (`wisp-mcp`):** Exposes a standalone Model Context Protocol server (`15.7 MB` on disk) so AI tools can search contacts, read chat history, inspect images, and send or delete messages — enforced by a mandatory two-step confirmation before anything leaves your machine.

## Connecting `wisp-mcp`

Turn on **Settings › MCP › Enable MCP** inside Wisp (which starts the local authenticated loopback bridge and lets you copy the ready-to-paste config directly), then point any stdio MCP client — Antigravity, Claude Desktop, Cursor, etc. — at `wisp-mcp.exe`:

```json
{
  "mcpServers": {
    "wisp": {
      "command": "C:\\path\\to\\wisp-mcp.exe"
    }
  }
}
```

Or register it with Claude Code from the CLI:

```powershell
claude mcp add wisp -- "C:\path\to\wisp-mcp.exe"
```

Keep `wisp.exe` running in the background while the AI client uses the tools; `wisp-mcp.exe` discovers the local bridge automatically via `%LOCALAPPDATA%\Wisp\mcp.json` with no extra flags or API keys needed.

## Known Limitations

- **Windows only (for now):** Targets Windows 10 and 11 (x64) via native Win32 APIs.
- **No calls or status posting:** Voice/video calls are not supported, and you can view statuses but not post them.
- **Inline GIFs:** GIFs show a static thumbnail in the chat list and animate when opened in the media viewer.
- **App lock scope:** The PIN lock hides the window, masks notifications, and pulls presence offline — it does not encrypt `wisp.db` or `session.db` on disk.
- **Selection & naming edge cases:** Selection highlights on RTL/shaped scripts (Arabic, Hebrew, Indic) may sit slightly off the text; old imported mentions only resolve for known directory contacts, and hidden-number (LID) group members without a known name appear as `Unknown`.
- **Embedded GIPHY key:** If you compile a personal GIPHY key into `wisp.exe`, it can be extracted from the binary — don't redistribute builds containing your own key.

## Tech Stack

- Go 1.26 with `whatsmeow` (WhatsApp multi-device protocol)
- Pure-Go SQLite (`modernc.org/sqlite`)
- Win32 GUI (`lxn/walk`), GDI, Direct2D/DirectWrite, and Windows Media Foundation
- Model Context Protocol (`wisp-mcp`)
