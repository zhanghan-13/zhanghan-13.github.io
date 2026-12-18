# ZhangHan

个人博客：**https://www.bugdesigner.cn**

Astro 静态页面 + React / shadcn/ui 交互组件，使用 GitHub Actions 自动发布到 GitHub Pages。无需自建服务器。保留已确认的个人介绍、卡片文章列表、按月写作统计、归档、关于页、左侧吸顶目录、图片预览、代码高亮和明暗主题。

## 本地运行

使用 Node.js 24（最低 22.22）：

```sh
npm ci
npm run dev
```

开发地址见终端输出，默认 http://localhost:4321。`npm test` 运行统计、字数和评论计数测试；`npm run build` 检查类型、生成静态网站，并验证内部链接、图片与历史代码内容。

## 写文章

```sh
npm run new-post -- my-article "文章标题"
```

在 `src/content/posts/my-article.md` 写 Markdown 正文。填写标题、日期、摘要、分类和标签。发布时把 `draft: true` 改为 `draft: false`。草稿不会出现在构建、搜索、RSS 或统计里。推送到 `main` 后，Actions 自动检查并发布。

```yaml
---
id: my-article
title: 文章标题
date: "2026-10-18"
publishedAt: "2026-10-18T20:45:31+08:00"
updatedAt: "2026-10-19T01:03:00+08:00"
excerpt: 文章摘要
category: 后端
tags: [Java, Redis]
draft: false
---
```

时间统一使用北京时间。手动发布时将 `date` 设为首发当天，`publishedAt` 填首次发布时间，首次发布省略 `updatedAt`。日后修改标题或正文并发布时只更新 `updatedAt`，归档和统计始终使用首发日期。仅知道日期的旧文保留 `date`，可在之后修订时单独添加 `updatedAt`。时间都需要加引号，使用上例的时区和秒数格式。

图片放在 `public/images/`，正文引用 `![图片说明](/images/example.png)`。代码块使用 Markdown 围栏并标注语言，如 `java`、`typescript` 或 `bash`。字数从全文自动计算，包含可见代码，中文汉字和英文/数字词各计一。目录按正文标题生成。所有本地图片支持点击预览。

`id` 同时决定 `/posts/<id>/` 地址、浏览量和评论标识，请在发布后保持不变。不要提交密码、令牌等隐私数据；此仓库为公开网站源码。

## 写作统计与浏览量

写作统计页顶部汇总截至北京时间当天已发布的文章，累计字数取各篇正文字数之和。桌面端的小方格按年分行，从左到右显示 1 至 12 月的发文量，最多展示最近四年。选择年份只影响下方的年度统计和每月文章。

文章浏览量由 [Vercount](https://github.com/EvanNotFound/vercount) 保存。构建时只读查询已发布文章的浏览量，写入静态页面和 `/view-counts.json`。单篇查询失败时沿用上次发布的数字，没有记录时只显示“浏览量”。只有查询结果为零时才显示“0 次浏览”。

GitHub Actions 计划在每小时第 17 分钟重新构建和部署博客，没发新文章也会刷新浏览量。定时构建回退后仍缺少浏览数时，保留当前线上版本。推送到 `main` 和手动运行仍可随时发布。

当 `main` 最近一次提交和仓库最近一次推送都已满 30 天，下一次成功的定时部署会把本次已校验的浏览量快照保存到 `stats/views-YYYY-MM-DD.json`（北京时间），由 `github-actions[bot]` 提交到 `main`。每次提交后重新计时。只有归档任务有仓库内容写权限，使用内置的 `GITHUB_TOKEN` 推送，无需个人令牌。

打开页面时，浏览量取发布记录和当前浏览器缓存中的较大值，显示后保持不变。列表只查询靠近视口的文章。查到更大的数字时，浏览器把它按文章 ID 存到本地，供下次打开页面使用。禁用本地存储时仍显示发布时的数字。

仅正式站点的文章详情页首次可见时按规范地址记录一次，刷新页面会再计一次，切换标签页和跳转章节不会重复计数。本地预览的浏览器不访问计数服务。

浏览器向 `events.vercount.one` 发送公开文章地址，去掉查询参数和章节锚点。请求不带凭据和来源页，不设置访客标识。统计的是页面浏览次数，无法据此推算独立读者数或还原接入前的访问记录。

## 评论

使用 Giscus，读者通过 GitHub 账号登录。评论保存在公开仓库 [zhanghan-13/blog-comments](https://github.com/zhanghan-13/blog-comments) 的 Announcements 分类。网站本身不保存访问者凭据，无需自建服务器或配置个人访问令牌。

文章按 `post/<id>` 绑定讨论。GitHub Actions 只在构建步骤使用内置只读令牌获取完整讨论列表，将已发布文章的评论数（含回复）写入静态页面和 `/comment-counts.json`。如果读取失败，沿用上次发布的已知数字。本地构建无需令牌。

浏览器匿名刷新计数，同页文章共用一份列表，跨页缓存五分钟。遇到限流时优先显示本页最近一次成功获取的数字，其次使用构建时的数字，等 GitHub 指定的恢复时间过后再请求。

只有完整列表或 Giscus 确认没有评论时才显示 `0 条评论`。没有可用计数或 Giscus 提示旧计数已失效时，只显示“评论”。计数请求失败不影响评论框。Giscus 的回复元数据只覆盖已加载内容，不能用来计算总数。

## 内容与维护

初始迁入 50 篇旧博客文章（2023-09-25 至 2025-02-14）、157 张正文图片、153 个代码块，历史 taxonomy 为 7 分类与 91 标签。历史正文保留清洗后的 HTML，放在 Markdown 文件中，`legacySlug` 标识原文迁移；不要给新 Markdown 文章添加该字段。

2026-10-18 从 8 张 Halo 分类页历史快照补回了 40 篇文章的分类，50 篇现已全部归类。按原文 `/archives/<id>` 精确匹配，并与 WordPress 原文面包屑分类交叉核对；没有根据标题推断分类。`scripts/recovered-categories.json` 保存逐篇归属、快照链接与文件哈希，迁移脚本会用它补齐旧导出中缺失的分类。

- `src/layouts/SiteLayout.astro`：网站框架、SEO 与导航。
- `src/components/ProfileIntro.tsx`：个人介绍、头像和社交链接。
- `src/index.css`：已确认设计样式与主题。
- `src/lib/giscus.ts`：评论仓库配置与真实计数。
- `.github/workflows/deploy.yml`：自动构建和部署。
- `scripts/migration-report.json`：首次迁移核对记录。

GitHub 仓库 Settings → Pages 的发布来源应为 GitHub Actions，自定义域名为 `www.bugdesigner.cn`，证书签发后开启 Enforce HTTPS。DNS 中 `www` 的 CNAME 指向 `zhanghan-13.github.io`。Actions 发布不依赖源码里的 CNAME 文件。每次发布的状态在 Actions 的 Deploy website 中查看，失败不会替换当前在线版本。

资料：[Astro GitHub Pages 部署](https://docs.astro.build/en/guides/deploy/github/)、[shadcn/ui](https://ui.shadcn.com)、[Giscus](https://giscus.app/zh-CN)。
