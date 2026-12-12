# Lingqi Anime · 零柒番剧

[Open the app](https://lingqi-anime.tarokiki.chatgpt.site/) · [Run locally](#run-locally) · [简体中文](README.md) · [GPL-3.0](LICENSE)

![Lingqi Anime illustrated cover](docs/assets/readme-cover.jpg)

Discover a show on Bangumi, choose a playable source and return to the episode where you left off. Lingqi is an independent browser adaptation inspired by Kazumi. The interface is primarily in Simplified Chinese.

## Follow a show

1. Search by title or browse a season. Save a show to your watchlist.
2. Select an episode, then a source. A matching episode list confirms catalog access only. Playback depends on the stream and your browser.
3. Resume from history or change sources. Guest progress stays on this device. Email accounts support synchronization of selected personal records.

![Seasonal discovery and continue watching](docs/assets/homepage.jpg)

| Task | What to expect |
| --- | --- |
| Playback | HTML5 and HLS, speed, subtitles, shortcuts, picture-in-picture and optional WebGPU upscaling |
| Keep track | Per-episode progress, backlog, watch status and aliases |
| Watch offline | Device storage for downloads, resumable transfers and offline comments. D1 never stores the video. |
| Manage sources | KazumiRules sync, custom rule tests and JSON backups |

## Run locally

Install **Node.js ≥ 22.13** and **pnpm 11.25.0**, then run:

```sh
git clone https://github.com/clickyotter/lingqi-anime.git
cd lingqi-anime
pnpm install --frozen-lockfile
pnpm dev
```

Ordinary local development defaults to `http://localhost:5173`; follow the URL printed by your terminal. Full account and playback functionality also requires local D1 migrations and runtime secrets. Deploy your own copy with your own Site identity and database; see [Development and deployment](docs/architecture.md#development-and-deployment).

Useful checks:

```sh
node scripts/check-web.mjs
node scripts/check-player.cjs
node scripts/check-source-order.cjs
pnpm exec tsc --noEmit
pnpm build
```

## Architecture

```mermaid
flowchart TB
  subgraph Client["User device"]
    UI["React UI and HTML5 / HLS player"]
    Local["Local storage · Service Worker / IndexedDB"]
    UI <-->|"Offline video, danmaku and progress"| Local
  end
  subgraph Edge["Site services · Vinext / Cloudflare Workers"]
    API["API · Accounts, search, rules and resolution"]
    Proxy["Signed media proxy · HLS / Range"]
    DB["D1 · Personal records, rules and public cache"]
    API <-->|"Account-scoped records, public cache"| DB
    API -->|"Issue media tickets"| Proxy
  end
  subgraph Upstream["Upstream services"]
    Meta["Bangumi · Catalogue, ratings and discussions"]
    Rules["KazumiRules · Active rule index"]
    Sources["Third-party sources · Search, episodes and media"]
    Danmaku["Danmaku providers"]
  end
  UI <-->|"HTTPS"| API
  UI -->|"Request video"| Proxy
  API --> Meta
  API --> Rules
  API --> Sources
  API --> Danmaku
  Proxy -->|"Validate URLs, stream on demand"| Sources
```

- The **browser** owns the UI, playback and local offline library, including guest records and pending sync operations.
- The **Worker** handles upstream requests, rule parsing, authentication and the bounded media proxy. Remote scripts are not executed in the application context.
- **D1** stores accounts, personal records, shared rules and public cache entries. Private records are authorized separately from shared cache data. Video files are not stored in D1; R2 is currently unused.

See [Architecture and deployment](docs/architecture.md) for data flows, configuration and security boundaries.

## Availability and browser limits

A source marked as having episodes has a matching directory; this does not guarantee that every episode plays. Third-party sites can time out, require human verification or change their APIs. The application does not bypass CAPTCHAs or DRM. Native browser downloads and the in-site offline library have different format, resume and page-lifecycle behavior; see the [Offline notes](docs/resume-share-and-personal-tools.md).

WebGPU, Cast, AirPlay and picture in picture depend on the browser and device. Dandanplay requires credentials authorized for your own deployment; email verification and password recovery require a configured mail sender. Application rate limits, caching and request validation complement hosting-provider protection; network-layer DDoS defense remains a provider responsibility. See the [Technical reference](docs/architecture.md) for configuration and remaining limitations.

## Documentation

Most detailed feature notes below are currently in Chinese; the architecture and deployment reference is bilingual.

| Document | Contents |
| --- | --- |
| [Architecture and deployment](docs/architecture.md) | Stack, storage boundaries, D1, configuration and security |
| [Email accounts](docs/email-accounts.md) | Registration verification, legacy verification, recovery and mail setup |
| [Danmaku integration](docs/danmaku.md) | Providers, authorized credentials and availability limits |
| [Offline, resume and sharing](docs/resume-share-and-personal-tools.md) | Local downloads, resumable transfers, danmaku and sharing |
| [Sources, backlog and capacity](docs/playback-backlog-capacity-v131.md) | Meaning of playback statistics, pending episodes and storage estimates |
| [Recent upstream adaptations](docs/kazumi-update-2026-11-13.md) | Kazumi feature and rule adaptation notes |
| [Upstream feature comparison](docs/upstream-feature-review.md) | Historical native/Web comparison; see recent adaptation notes for subsequent progress |
| [Brand assets](docs/assets/README.md) | Original icon, illustrated cover and screenshot provenance |

## Credits and license

Licensed under [GPL-3.0](LICENSE). Thanks to [Predidit/Kazumi](https://github.com/Predidit/Kazumi) and its contributors for the product inspiration and upstream implementation, and to [KazumiRules](https://github.com/Predidit/KazumiRules) for open rules (with its [MIT license](LICENSE-KazumiRules) retained). Lingqi Anime is an independent browser adaptation, not an official Kazumi product.

Metadata and ratings come from [Bangumi](https://bgm.tv). Anime artwork and related content belong to their respective owners. Anime4K-WebGPU is MIT-licensed and hls.js is Apache-2.0-licensed; other dependencies and distributed assets retain their respective licenses. The new icon and README illustration were created for this project; see [Brand assets](docs/assets/README.md).

Found a bug or have a feature idea? [Open an issue](https://github.com/clickyotter/lingqi-anime/issues). For playback reports, include the title, episode, source and error message; leave out account credentials and signed media URLs.
