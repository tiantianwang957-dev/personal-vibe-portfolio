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

- 首页使用原始个人照片，展示产品、AI 与内容运营能力及竞赛、校园经历。
- 摄影运营使用原创作品与后台数据，通过 HTML 拼贴呈现四张带标题的画面；各篇笔记的数据独立展示。
- 口袋公园使用原报告中提取的原图，双图排版不预先压缩成小截图。
- AIGC 与海信交互演示使用静音、自动循环的 MP4，呈现 GIF 式播放效果；保留原 GIF／静态图作为封面。离开可见区域后暂停，并尊重系统减少动态效果设置。
- 宽屏保留左文右图，窄屏自动上下排版；支持滚轮、拖动和左右方向键切换画廊，标题显示在图外。
- 使用率平台页面是基于真实业务经历重构的脱敏演示，不包含生产数据和内部代码。
- 简历 PDF 在公开信息复核完成前不进入仓库。

## 已知依赖告警

截至 2026-11-18，npm 审计对构建工具链间接依赖 `picomatch@4.0.7` 报告高危 ReDoS 告警，注册表暂无更高修复版本。该依赖只用于本地构建与测试，不进入 GitHub Pages 静态产物；后续发布前继续复查并在修复版可用时升级。
