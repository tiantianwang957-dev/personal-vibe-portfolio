import {
  internships,
  resumeProjects,
  type ResumeTopic,
} from "./data/resume.ts";
import { escapeHtml, renderEmphasis } from "./text-emphasis.ts";
import { renderImage } from "./image-markup.ts";

/** Shared content for the two public editions. No contact details or internal files. */
export type SiteEdition = "career" | "life";

export function renderHomeIntro(edition: SiteEdition): string {
  const github = `<a class="studio-github" href="https://github.com/tiantianwang957-dev" target="_blank" rel="noopener noreferrer"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.65 7.65 0 0 1 8 3.86c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>GitHub 主页 <span aria-hidden="true">↗</span></a>`;
  if (edition === "career")
    return `<div class="studio-intro">
    <p class="studio-greeting"><span aria-hidden="true">✳</span> 产品与运营作品集</p>
    <h1><span>王湉甜</span></h1>
    <h2>产品 <span class="studio-underline">× AI ×</span> 运营</h2>
    <p class="studio-bio">在<strong>京东做产品</strong>，在<strong>新浪微博做策略运营</strong>。做过 AI 售后服务、使用率平台和 AIGC 文创项目，负责需求分析、产品设计，也用 <strong>Vibe Coding 从 0 到 1 搭建 Demo</strong>。</p>
    <p class="studio-school">首都经济贸易大学 · 工商管理本科 · 2027 届</p>
    <div class="studio-actions"><button class="primary-button" type="button" data-view="projects">查看项目作品 <span aria-hidden="true">↗</span></button><button class="secondary-button" type="button" data-view="resume">查看完整简历 <span aria-hidden="true">→</span></button>${github}</div>
    <a class="edition-link" href="./life.html">生活与创作 ↗</a>
  </div>`;
  return `<div class="studio-intro">
    <p class="studio-greeting"><span aria-hidden="true">✳</span> 欢迎来逛逛</p>
    <h1><span>咸咸</span></h1>
    <p class="studio-bio">喜欢<strong>拍人像、跳舞、听陶喆</strong>，也爱追星看现场。拍过的照片、做过的项目，还有平时想记录的事，都收在这里。</p>
    <p class="studio-school">北京 · ENFP · 相机和小红书都没闲着</p>
    <div class="studio-actions"><button class="primary-button" type="button" data-open-photography>看看我拍的照片 <span aria-hidden="true">↗</span></button><button class="secondary-button" type="button" data-view="resume">日常与小红书 <span aria-hidden="true">→</span></button>${github}</div>
    <button class="edition-link" type="button" data-view="projects">我做过的项目 ↗</button>
  </div>`;
}

const awards = [
  ["飞书 AI 先锋未来人才大赛", "全国铜奖"],
  ["青创北京挑战杯", "市级特等奖"],
  ["全国企业模拟挑战赛", "全国二等奖"],
  ["全国大学生创新创业比赛", "市级二等奖"],
  ["北京市企业管理模拟挑战赛 · 决策赛道", "一等奖"],
  ["北京十号线 AI 邀请赛 · 创新组", "二等奖"],
  ["京彩大创", "市级、校级三等奖"],
  ["挑战杯", "校级二等奖"],
  ["安永 ESG 案例比赛", "一等奖"],
  ["ESG 大学生创新比赛", "一等奖"],
  ["GMC 国际企业管理挑战赛", "二等奖"],
  ["大科创", "优秀结项"],
  ["北京市大学生创新创业训练", "市级项目"],
  ["科研创新奖学金", "3 项"],
] as const;

export function renderHomeRecords(): string {
  return `<article class="home-honors"><div class="record-heading"><h3>比赛与获奖</h3><button type="button" data-open-honors>全部荣誉 <span aria-hidden="true">↗</span></button></div>
    <ul>${awards
      .slice(0, 6)
      .map(
        ([name, rank]) =>
          `<li><span>${name}</span><strong>${rank}</strong></li>`,
      )
      .join("")}</ul></article>
    <article class="home-interests"><h3>我也在经营三个小红书账号。</h3><p>一个聊求职、实习和校园生活，一个发摄影作品，一个记录跳舞和追星日常。</p><div class="interest-tags"><span>求职</span><span>实习</span><span>摄影</span><span>追星</span></div><p class="home-campus">学生会宣传部长 · 辩论协会外联部部长</p></article>`;
}

export function renderHonorsDialog(): string {
  return `<dialog class="case-dialog honors-dialog" data-honors-dialog aria-labelledby="honors-title"><div class="dialog-shell"><header><div><h2 id="honors-title">获奖与项目成果</h2></div><button type="button" class="photography-close" data-close-honors aria-label="关闭获奖与项目成果">关闭 ×</button></header><div class="honors-list">${awards.map(([name, rank]) => `<article><span aria-hidden="true">✳</span><div><h3>${name}</h3></div><strong>${rank}</strong></article>`).join("")}</div></div></dialog>`;
}

function renderResumeTopics(topics: readonly ResumeTopic[]): string {
  return `<div class="resume-topics">${topics.map(({ title, bullets }) => `<section class="resume-topic"><h5>${escapeHtml(title)}</h5><ul class="resume-bullets">${bullets.map(({ text, keywords = [], results = [] }) => `<li>${renderEmphasis(text, [...keywords.map((text) => ({ text, tone: "forest" as const })), ...results.map((text) => ({ text, tone: "orange" as const }))])}</li>`).join("")}</ul></section>`).join("")}</div>`;
}

export function renderResumePage(): string {
  return `<div class="dossier-header"><div><p class="hero-label">经历与能力</p><h2>王湉甜<span>产品 × AI × 运营</span></h2></div><p>实习、项目与个人实践</p></div>
  <div class="dossier-layout"><aside class="dossier-sidebar"><section><h3>教育背景</h3><strong>首都经济贸易大学</strong><p>工商管理实验班 · 本科<br />2023.09—2027.06</p></section><section><h3>能力组合</h3><dl><dt>产品</dt><dd>需求分析、PRD、原型设计<br />用户研究、A/B 测试</dd><dt>AI</dt><dd>Prompt、RAG、Agent 工作流<br />AIGC、Vibe Coding</dd><dt>运营</dt><dd>内容与活动、创作者生态<br />私域与用户增长</dd><dt>数据与工具</dt><dd>SQL、Excel、SPSS、指标体系<br />Axure／墨刀、PS／AI、Premiere</dd></dl></section><section><h3>证书</h3><p>大学英语六级<br />全国计算机等级考试二级</p></section></aside>
  <div class="dossier-body"><section class="dossier-section"><h3>实习经历</h3>${internships.map((job) => `<article class="resume-entry"><header><div><h4>${escapeHtml(job.company)}</h4><p>${escapeHtml(job.role)}</p></div><time>${job.time}</time></header>${renderResumeTopics(job.topics)}</article>`).join("")}</section>
  <section class="dossier-section"><h3>项目与个人实践</h3>${resumeProjects.map(({ id, title, time, topics }) => `<article class="resume-entry resume-project"><header><h4>${escapeHtml(title)}</h4><button type="button" data-jump-case="${id}">查看作品 ↗</button></header><p class="resume-period">${escapeHtml(time)}</p>${renderResumeTopics(topics)}</article>`).join("")}</section>
  <section class="dossier-section resume-awards" aria-labelledby="resume-awards-title"><h3 id="resume-awards-title">获奖与项目成果</h3><ul>${awards.map(([name, rank]) => `<li><strong>${rank}</strong><span>${name}</span></li>`).join("")}</ul></section></div></div>`;
}

// These are screenshot snapshots supplied by the owner, not live platform totals.
const socialAccounts = [
  {
    theme: "daily",
    icon: "✎",
    category: "学习 · 实习 · 日常",
    name: "咸咸喜欢草莓🥛",
    followers: "145",
    appreciation: "880",
    description: "聊求职和实习，也发校园生活和日常碎碎念。",
    href: "https://xhslink.cn/o/9ogzrEqCeCT",
  },
  {
    theme: "photo",
    icon: "📷",
    category: "人像摄影 · 约拍",
    name: "📸咸咸最喜欢草莓🍓",
    followers: "981",
    appreciation: "3,479",
    description: "我拍的人像都放在这里，毕业照、校园写真，也接约拍。",
    href: "https://xhslink.cn/o/4dPvUjZ4bcR",
  },
  {
    theme: "music",
    icon: "♫",
    category: "跳舞 · 追星日常",
    name: "咸咸呀",
    followers: "270",
    appreciation: "1.4 万",
    description: "发跳舞和追星日常，喜欢陶喆，也喜欢看现场。",
    href: "https://xhslink.cn/o/6iCzGiX2utT",
  },
] as const;

function renderSocialAccounts(): string {
  return `<section class="life-accounts" aria-labelledby="life-accounts-title"><div class="accounts-heading"><div><span class="life-category">在小红书找到我</span><h3 id="life-accounts-title">三个账号，各发各的。</h3></div><p>想看哪一面，就去哪个账号逛逛。</p></div><div class="account-grid">${socialAccounts.map((account) => `<a class="account-card account-${account.theme}" href="${account.href}" target="_blank" rel="noopener noreferrer" aria-label="打开小红书：${account.name}（新标签页）"><div class="account-top"><span class="account-icon" aria-hidden="true">${account.icon}</span><span class="account-category">${account.category}</span><span class="account-arrow" aria-hidden="true">↗</span></div><h4>${account.name}</h4><p>${account.description}</p><dl><div><dt>获赞与收藏</dt><dd>${account.appreciation}</dd></div><div><dt>粉丝</dt><dd>${account.followers}</dd></div></dl><span class="account-link">去我的主页 <span aria-hidden="true">↗</span></span></a>`).join("")}</div><p class="account-snapshot">数据来自账号截图，非实时更新。</p></section>`;
}

export function renderLifePage(): string {
  return `<header class="life-heading"><p class="hero-label">生活里的我</p><h2>叫我<span>咸咸</span>就好。</h2><p>在北京读大学，工商管理专业。<br />爱拍照、跳舞、听陶喆，也爱分享。三个小红书账号分别放实习与校园生活、摄影作品、追星日常。</p></header>
  ${renderSocialAccounts()}
  <div class="life-grid"><article class="life-card life-photo"><div><span class="life-category">摄影</span><h3>这些是我拍的。</h3><p>喜欢拍人像，毕业季会背着相机跑校园。拍摄、修图、发笔记都自己来，也一直在接约拍。</p><button type="button" data-open-photography>打开我的摄影作品集 ↗</button></div>${renderImage("./media/photography/portrait-collection.jpg", "校园、节日、自然光与室内人像摄影作品合集", { deferred: true })}</article>
  <article class="life-card life-music"><span class="life-category">音乐 · 追星</span><div class="record-art" aria-hidden="true"><span>陶喆</span></div><h3>喜欢陶喆，<br />喜欢看现场。</h3><p>听歌、跳舞、追星，是我做项目和实习之外的日常。这些内容大多发在“咸咸呀”。</p><a class="life-text-link" href="https://xhslink.cn/o/6iCzGiX2utT" target="_blank" rel="noopener noreferrer">去看看我的日常 ↗</a></article>
  <article class="life-card life-method"><span class="life-category">关于我</span><h3>叫我咸咸就好。</h3><p>在北京读大学，工商管理专业，ENFP。做过产品和运营实习，也和团队一起做项目、参加比赛。最近在学着用 AI 把想法做成能实际操作的东西，这个网站也是自己一点点搭起来的。</p><p>平时喜欢拍照、跳舞、听陶喆，有机会就去看现场。这里除了实习和项目，也放着我拍过的照片、经营的账号，以及生活里喜欢的事。</p><button type="button" data-view="projects">看看我的项目 ↗</button></article>
  <article class="life-card life-content"><span class="life-category">自媒体</span><h3>我的三个小红书账号</h3><p>一个分享实习、求职和校园生活，记录自己的经历，也聊聊走过的弯路；一个专门放摄影作品，从毕业照到日常人像，也用来接约拍；还有一个留给追星、跳舞和现场记录。</p><p>三个账号的内容不太一样，都是我自己在更新。拍照、修图、写文案、发笔记之外，也会看看大家喜欢什么、问了什么，再想想下一篇发什么。运营经历里整理了其中一些笔记的数据和复盘。</p><button type="button" data-jump-case="photography">看看账号运营经历 ↗</button></article></div>`;
}

export function renderEdition(
  html: string,
  edition: SiteEdition,
  embed?: (path: string) => string,
): string {
  const awardPhoto = {
    src: "./media/profile/award-moment.jpg",
    alt: "王湉甜手持奖杯的获奖现场照片",
  };
  const lifePhoto = {
    src: "./media/profile/life-moments.jpg",
    alt: "王湉甜穿白色外套的两张生活照片",
  };
  const [primaryPhoto, secondaryPhoto] =
    edition === "career" ? [awardPhoto, lifePhoto] : [lifePhoto, awardPhoto];
  let result = html
    .replace('data-edition="career"', `data-edition="${edition}"`)
    .replace("<!-- HOME_INTRO -->", renderHomeIntro(edition))
    .replace(
      "<!-- HOME_PORTRAIT -->",
      renderImage(primaryPhoto.src, primaryPhoto.alt, {
        embed,
        priority: true,
        sizes: "(max-width: 600px) 48vw, 260px",
      }),
    )
    .replace(
      "<!-- HOME_SECONDARY_PHOTO -->",
      renderImage(secondaryPhoto.src, secondaryPhoto.alt, {
        embed,
        sizes: "(max-width: 600px) 36vw, (max-width: 1050px) 220px, 190px",
      }),
    )
    .replace("<!-- HOME_RECORDS -->", renderHomeRecords())
    .replace(
      "<!-- PROFILE_PAGE -->",
      edition === "life" ? renderLifePage() : renderResumePage(),
    )
    .replace("<!-- HONORS_DIALOG -->", renderHonorsDialog());
  if (edition === "life") {
    result = result
      .replace("王湉甜｜作品与履历", "咸咸｜作品与日常")
      .replace(
        'content="王湉甜的求职作品集：产品、AI 与运营经历，项目作品及简历"',
        'content="咸咸的个人主页：摄影、音乐、追星日常与我的作品"',
      )
      .replace(
        'data-view="resume">简历</button>',
        'data-view="resume">个人简介</button>',
      )
      .replace(
        'class="stage-panel resume-panel dossier-page"',
        'class="stage-panel resume-panel life-page"',
      )
      .replaceAll("王湉甜", "咸咸")
      .replace(
        'WTT <span aria-hidden="true">/</span>',
        '咸咸 <span aria-hidden="true">/</span>',
      )
      .replace('咸咸 <span aria-hidden="true">/</span> 咸咸', "咸咸的主页");
  }
  return result;
}
