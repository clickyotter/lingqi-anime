# 零柒番剧 · Lingqi Anime

[打开零柒番剧](https://lingqi-anime.tarokiki.chatgpt.site/) · [本地运行](#本地运行) · [部署指南](docs/architecture.md) · [English](README.en.md) · [GPL-3.0](LICENSE)

![零柒番剧插画封面](docs/assets/readme-cover.jpg)

从 Bangumi 找到新番，选一条能播放的线路，再从昨晚暂停的位置接着看。零柒番剧是受 Kazumi 启发的独立浏览器客户端，支持游客使用。

## 从选片到续看

1. 按片名搜索或浏览当季作品，打开详情页加入追番。
2. 选择集数与片源。先看目录匹配，再确认这一集是否真的能起播。可以根据本机的起播记录切换来源。
3. 从历史记录返回原进度。游客记录留在本机，邮箱账号可同步追番、播放进度、别名与弹幕偏好。

![真实首页，展示季度推荐与逐集续看](docs/assets/homepage.jpg)

| 想做什么 | 对应能力 |
| --- | --- |
| 看得舒服 | HTML5 / HLS、字幕、倍速、画中画、快捷键、定时暂停和可选的 WebGPU 超分 |
| 记住进度 | 逐集记录、跨源续播、已放送待看集数和追番状态 |
| 留到离线看 | 原生下载或站内离线库，分片续传与本机容量检查。视频文件保存在设备上。 |
| 管理来源与讨论 | KazumiRules 同步、自定义规则测试、JSON 备份、弹幕导入和分集讨论 |

## 本地运行

准备 **Node.js ≥ 22.13** 与 **pnpm 11.25.0**，然后执行：

```sh
git clone https://github.com/clickyotter/lingqi-anime.git
cd lingqi-anime
pnpm install --frozen-lockfile
pnpm dev
```

普通本地开发默认使用 `http://localhost:5173`，以终端输出为准。完整账户与播放功能还需要本地 D1 迁移和运行时密钥；生产部署需绑定你自己的 Site 与数据库，具体步骤见 [开发与部署](docs/architecture.md#development-and-deployment)。

常用验证：

```sh
node scripts/check-web.mjs
node scripts/check-player.cjs
node scripts/check-source-order.cjs
pnpm exec tsc --noEmit
pnpm build
```

## 系统架构

```mermaid
flowchart TB
  subgraph Client["用户设备"]
    UI["React 界面与 HTML5 / HLS 播放器"]
    Local["本机存储 · Service Worker / IndexedDB"]
    UI <-->|"离线视频、弹幕与进度"| Local
  end
  subgraph Edge["站点服务 · Vinext / Cloudflare Workers"]
    API["API · 账户、搜索、规则与播放解析"]
    Proxy["签名媒体代理 · HLS / Range"]
    DB["D1 · 个人记录、规则与公共缓存"]
    API <-->|"分账户读写、公共缓存"| DB
    API -->|"签发媒体票据"| Proxy
  end
  subgraph Upstream["上游服务"]
    Meta["Bangumi · 目录、评分与讨论"]
    Rules["KazumiRules · 有效规则索引"]
    Sources["第三方片源 · 搜索、分集与媒体"]
    Danmaku["弹幕服务"]
  end
  UI <-->|"HTTPS"| API
  UI -->|"请求视频"| Proxy
  API --> Meta
  API --> Rules
  API --> Sources
  API --> Danmaku
  Proxy -->|"校验地址、按需流式读取"| Sources
```

- **浏览器**负责界面、播放和本机离线库，匿名记录及待同步队列也留在本机。
- **Worker**负责上游请求、规则解析、账户鉴权和受限媒体代理；不在应用上下文执行远端脚本。
- **D1**保存账户、个人记录、共享规则和公共缓存；私人记录与公共缓存分开授权，视频文件不写入 D1，当前未使用 R2。

详细数据流、部署配置和安全边界见 [架构与部署说明](docs/architecture.md)。

## 使用边界

片源检测中的「有分集」表示找到了目录，不等于每集都能播放。第三方站点可能超时、要求人工验证或调整接口；本站不会绕过验证码或 DRM。原生下载与站内离线库是两种不同方式，支持的格式、续传与页面关闭后的行为见 [离线说明](docs/resume-share-and-personal-tools.md)。

WebGPU、Cast、AirPlay 与画中画依赖浏览器及设备。弹弹play 需要部署者申请本站获授权的凭证；邮箱验证与密码找回需要配置真实邮件发送服务。应用提供限流、缓存和请求校验，网络层 DDoS 防护仍由托管平台承担。配置与其余限制见 [技术说明](docs/architecture.md)。

## 文档导航

| 文档 | 内容 |
| --- | --- |
| [架构与部署](docs/architecture.md) | 技术栈、存储边界、D1、配置与安全 |
| [邮箱账号](docs/email-accounts.md) | 注册验证、旧账号补验、密码找回与邮件配置 |
| [弹幕接入](docs/danmaku.md) | 服务商配置、授权凭证和可用性限制 |
| [离线、续传与分享](docs/resume-share-and-personal-tools.md) | 本机下载、断点恢复、弹幕与分享 |
| [选源、待看与容量](docs/playback-backlog-capacity-v131.md) | 真实起播统计、待看集数和存储估算的含义 |
| [近期上游适配](docs/kazumi-update-2026-11-13.md) | Kazumi 功能与规则适配记录 |
| [上游能力对照](docs/upstream-feature-review.md) | 原生能力与 Web 适配的对照基线；后续进展见近期适配文档 |
| [品牌素材](docs/assets/README.md) | 原创图标、插画封面与截图来源 |

## 致谢与许可

项目使用 [GPL-3.0](LICENSE) 许可。感谢 [Predidit/Kazumi](https://github.com/Predidit/Kazumi) 与贡献者提供的产品灵感和上游实现，以及 [KazumiRules](https://github.com/Predidit/KazumiRules) 的开放规则（保留 [MIT 许可](LICENSE-KazumiRules)）。零柒番剧是独立浏览器适配项目，不代表 Kazumi 官方。

元数据与评分来自 [Bangumi](https://bgm.tv)；番剧封面与相关内容版权归各自权利人所有。Anime4K-WebGPU 使用 MIT 许可，hls.js 使用 Apache-2.0 许可；其他依赖与分发素材保留各自许可。新图标与 README 插画为本项目制作，设计说明见 [品牌素材](docs/assets/README.md)。

发现问题或想提出功能建议？欢迎 [提交 Issue](https://github.com/clickyotter/lingqi-anime/issues)。反馈播放问题时请提供作品、集数、片源和错误提示，勿附带账号凭证或签名媒体链接。
