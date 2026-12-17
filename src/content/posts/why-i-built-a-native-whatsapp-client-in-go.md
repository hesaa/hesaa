---
title: "Why I Built a Native WhatsApp Client in Go"
date: "Dec 2026"
tags: ["Go", "Performance", "Win32"]
excerpt: "WhatsApp Web cost over 520 MB of RAM and nine web workers in a single tab. Here is how I built a native Win32 client in Go that runs in 48 MB active and 3 MB in the tray."
description: "Building Wisp, a native Windows WhatsApp client in Go that replaces an embedded browser with Win32, GDI, and SQLite."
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

Opening `web.whatsapp.com` in a single browser tab shouldn't feel like launching an IDE. When I measured a settled WhatsApp Web tab on Windows, that single renderer process was holding `523.8 MB` of Private Working Set RAM (peaking past `636–674 MB` during sync), running `32` threads and `9` dedicated web workers, and accumulating over two minutes of CPU time — before even counting the browser's main and GPU processes.

On top of that, running multiple WhatsApp accounts meant juggling separate browser profiles. So I built [Wisp](/projects/wisp/) ([github.com/hesaa/wisp](https://github.com/hesaa/wisp)), a native Windows desktop client written in Go that skips the browser runtime altogether.

## Dropping the Browser Runtime

Most desktop messaging apps ship Chromium via Electron or WebView2. Wisp takes the opposite path and compiles to a single `23.5 MB` `.exe` on disk:

- **Protocol & Storage:** Connects directly to WhatsApp's multi-device protocol using `whatsmeow`, and stores chats, settings, and linked-device keys locally in pure-Go SQLite (`modernc.org/sqlite`) with zero CGO dependencies.
- **Native Win32 UI:** The interface is built on Win32 (`lxn/walk`) with GDI for chat layout and scrolling. Direct2D/DirectWrite (`d2d1.dll` and `dwrite.dll`) only loads lazily the first time a message contains color emoji, and inline video playback calls Windows Media Foundation directly.
- **Multi-Account Rail:** Personal and work accounts run side by side inside one single-instance process instead of spawning separate windows or profiles.

## Chasing Down the ~95 MB Mystery

Even without Chromium, my earlier build still sat at `~94 MB` Private Working Set while open and `~47 MB` in the tray. For a native Go app, that raised an obvious question: where was nearly `100 MB` going?

Inspecting the running process and code explained the split:

- **Go's Heap Ceiling:** `main.go` set `debug.SetMemoryLimit(64 * 1024 * 1024)`, giving Go's garbage collector `64 MB` of headroom before aggressively reclaiming pages.
- **Non-Go Memory (~30 MB):** Direct2D/DirectWrite/WARP render targets, decoded `walk.Bitmap` caches (up to 64 avatars and 24 chat/link thumbnails in LRU caches), SQLite page caches, and Windows shell COM DLLs.

Two small changes cut that footprint almost in half:

1. **Lowered `debug.SetMemoryLimit` to `40 MB`:** Tightens the Go heap ceiling while leaving enough room for multi-account sync and SQLite without GC thrashing.
2. **Cleared UI Bitmap Caches on Hide (`trimUI`):** Whenever Wisp minimizes, locks, or closes to the tray, it stops running sticker animations, disposes the decoded avatar and thumbnail bitmaps from RAM, and then calls `debug.FreeOSMemory()` followed by Windows `SetProcessWorkingSetSize(-1, -1)`. Nothing is deleted from disk — visible items simply re-decode from the local cache when you bring the window back.

## The Live Comparison

Measured side by side on the same Windows 11 x64 machine (8 logical cores) via Windows Performance Counters:

![Wisp vs WhatsApp Web live Windows CPU and RAM comparison](/images/wisp-benchmark.svg)

- **Active Window:** `48.1 MB` Private Working Set (`73.2 MB` total Working Set) and `0%` idle CPU — **10.9× less RAM** than a settled `web.whatsapp.com` browser tab (`523.8 MB`).
- **Tray Idle:** `3.0 MB` Private Working Set (`8.6 MB` total Working Set) — **174× less RAM** than keeping WhatsApp Web open in the background.

## What Owning the Stack Unlocks

Skipping the browser didn't just save memory; owning both the protocol client and the Win32 layer made privacy and automation features straightforward to build:

- **App Lock & Presence:** An optional PIN lock hides chats immediately on minimize, lock, or tray restore while keeping sessions connected, masking notification text and pulling your online status offline. Features like **Appear offline**, **Ghost typing**, private read receipts, and local disappearing-message cleanup sit right in Settings.
- **Built-In MCP Bridge (`wisp-mcp`):** A companion `15.7 MB` binary exposes a Model Context Protocol server so AI assistants can search chats, read message history, inspect images, and prepare replies — with a mandatory two-step confirmation before anything is ever sent or deleted.

## Roadmap: Further Optimization & Cross-Platform

`48.1 MB` active and `3.0 MB` in the tray is already a big win over a browser tab, and there is still room to push Wisp further:

- **Releasing Direct2D/DirectWrite on Long Idle:** Right now `trimUI()` frees GDI bitmaps and Go heap pages when hidden. Releasing Direct2D/DirectWrite render-target resources after extended tray idle would shrink active-to-tray private commit even more.
- **Tighter Layout & Scroll Allocations:** Pooling temporary buffers in text layout and chat virtualization to keep GC pressure flat during rapid scrolling in large threads.
- **Cross-Platform (Linux & macOS):** Wisp's core — WhatsApp protocol (`whatsmeow`), pure-Go SQLite storage, media caching, and the `wisp-mcp` server — already has no Windows-only logic. Only the Win32 GUI (`lxn/walk`), tray, notification, and lock-screen hooks are OS-bound. Isolating those behind a clean platform UI interface would open the door to native Linux (GTK/Wayland) and macOS (AppKit) frontends sharing the exact same lightweight Go core without ever falling back to Electron.

Modern hardware makes it easy to treat half a gigabyte of RAM per chat app as normal. Building Wisp was a good reminder that when you skip the embedded browser and clean up graphics caches when the window isn't visible, a desktop client can feel instant when you use it and nearly invisible when you don't.
