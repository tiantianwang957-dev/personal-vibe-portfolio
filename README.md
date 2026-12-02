# 王湉甜｜个人 Vibe Coding 作品集

中文个人作品集，使用 Vite、TypeScript、HTML 与 CSS 构建。保留首页、项目经历、运营经历、简历四个入口，完整案例在弹窗中阅读。

在线地址：<https://tiantianwang957-dev.github.io/personal-vibe-portfolio/>

## 本地运行

```powershell
npm install
npm run dev
```

## 验证

```powershell
npm run format:check
npm run typecheck
npm run test
npm run build
```

## 内容边界

- 首页与个人介绍合为同一页，用原始个人照片、作品照片和能力便签组成创作工作台，展示产品、AI 与内容运营能力及竞赛、校园经历。
- 摄影运营使用原创作品与后台数据，通过 HTML 拼贴呈现四张带标题的画面；各篇笔记的数据独立展示。
- 口袋公园使用原报告中提取的原图，双图紧凑排列；第一张放大展示导航与公园详情的循环预览。运行 `scripts/build-park-preview.ps1` 可从两张原图重建 MP4、GIF 和封面，没有改写界面内容。
- AIGC 与海信交互演示使用静音、自动循环的 MP4，呈现 GIF 式播放效果；保留原 GIF／静态图作为封面。离开可见区域后暂停，并尊重系统减少动态效果设置。
- 宽屏保留左文右图，窄屏自动上下排版；仅显示当前 Tab。鼠标位于图片区域时，滚轮切换该组图片；左右方向键优先切换鼠标所在或屏幕上可见的图片，无需先点击图片。案例间仍使用页面翻页按钮。图片标题显示在图外。
- `src/gallery-controls.test.ts` 在 DOM 环境中验证滚轮、触控板小步输入、窄窗口、多画廊、方向键、弹窗与快捷键保护。
- 使用率平台页面是基于真实业务经历重构的脱敏演示，不包含生产数据和内部代码。
- 简历 PDF 在公开信息复核完成前不进入仓库。

## 依赖检查

2026-12-02 执行 `npm audit`：0 项告警。构建与测试依赖不进入 GitHub Pages 静态产物，发布前继续复查。
