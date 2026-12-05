# 天之外 · 网站

App 里的「天之外」现在是一个**独立站点**，通过 Web 容器加载。这样做的直接收益：
**安装包从 18.3 MB 降到 7.6 MB**（39 张望远镜影像 10.5 MB 不再打进包里），
而且内容可以随时更新，不用重新发版。

## 目录结构

```
website/
├── index.html              入口（顶栏 + 路由容器 + 星空画布）
├── assets/
│   ├── css/app.css         深空风格样式
│   ├── js/
│   │   ├── app.js          路由与全部页面视图
│   │   ├── sky.js          天文近似算法（行星/月相/升落/暮光）
│   │   └── data.js         站点内容（由 build_data 生成）
│   └── img/                39 张天体影像，WebP 两档（1200 / 400）
└── README.md
```

## 页面

| 路由 | 内容 |
|---|---|
| `#/` | 首页：此刻月相、月亮高度、可见行星、推荐天体、最新文章 |
| `#/catalog` | 天体库：6 分类 / 38 天体，分类筛选 + 全文搜索 |
| `#/object/:id` | 天体详情：大图、数据、引语、正文、上下篇、收藏 |
| `#/tonight` | 今晚可见：月相、天文暮光、七颗行星的高度/方位/升中落、可改经纬度 |
| `#/events` | 天象日历：8 大流星雨 + 未来 6 个月的新月/满月 |
| `#/guide` | 观测指南：能不能看、器材清单、拍摄参数、安全礼仪 |
| `#/gallery` | 深空影像墙（瀑布流） |
| `#/articles` `#/article/:id` | 6 篇科普长文 |
| `#/glossary` | 26 条天文术语，可搜索 |
| `#/apod` | NASA 每日天文图（失败自动降级为本站推荐） |

## 本地预览

```bash
# 任意静态服务器都行，别直接双击 index.html（ES module 会被 file:// 拦住）
node tools/static_server.js website 8777
# 打开 http://127.0.0.1:8777
```

## 一键部署（脚本）

```powershell
# 1. 生成令牌：gitee.com → 设置 → 私人令牌（勾 projects 权限）
$env:GITEE_TOKEN = '你的令牌'

# 2. 在仓库根目录运行
.\scripts\deploy-gitee.ps1 -User 你的gitee用户名 -Repo tju-schedule
```

脚本会自动：建仓库（已存在则跳过）→ `git subtree split` 把 `website/` 拆成独立历史 →
推到 Gitee 的 `master`。**只有两步必须你本人做**：实名认证、在网页上点「启动服务」
（Gitee 没开放这两个 API）。

部署完把 `https://<用户名>.gitee.io/<仓库名>/` 填进 App：设置 → 天之外（独立站点）。

## 部署到 Gitee Pages（手动）

1. 在 gitee.com 新建一个仓库（例如 `tju-schedule`），把 **`website/` 里的内容**推到仓库根目录
   （或保留 `website/` 目录，Pages 里把「部署目录」填成 `website`）；
2. 仓库页 → **服务 → Gitee Pages** → 选择分支（通常是 `master`）、部署目录 → **启动服务**；
   - 首次需要实名认证，Gitee 免费版每次更新要手动点「更新」；
3. 拿到形如 `https://<用户名>.gitee.io/<仓库名>/` 的地址；
4. 打开 App → 设置 → **天之外（独立站点）** → 填入这个地址 → 保存；
5. 进「天之外」验证首页能打开、图片能加载。

> 也可以在仓库里保留 `website/`，把 Pages 的部署目录设成 `website`，
> 这样 App 代码和站点在同一个仓库里，改站点内容不影响 App。

## 内容怎么改

- **天体**：改 `entry/src/main/ets/pages` 里的原始数据已经不现实了（页面已删）。
  现在正文数据都在 `assets/js/data.js`，直接改这个文件即可；新图放进 `assets/img/`。
- **文章 / 术语 / 流星雨 / 指南**：同一个文件里的 `articles` / `glossary` / `showers` / `guides`。
- 天体数量统计（首页「38 个」）会自动跟着数据变。

## 体积与性能

- 缩略图 19 KB/张、详情大图 168 KB/张；列表页只加载缩略图并懒加载；
- 首屏（HTML+CSS+JS）约 90 KB；
- 无外部依赖、无 CDN、无字体文件，断网时浏览器缓存仍可浏览已访问过的页面。
