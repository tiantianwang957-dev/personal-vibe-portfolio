import {
  internships,
  resumeProjects,
  type ResumeTopic,
} from "./data/resume.ts";
import { escapeHtml, renderEmphasis } from "./text-emphasis.ts";

/** Shared content for the two public editions. No contact details or internal files. */
export type SiteEdition = "career" | "life";

const awards = [
  ["飞书 AI 先锋未来人才大赛", "全国铜奖", "海信全链路售后服务闭环引擎"],
  [
    "青砺基层 · 社会治理专项挑战赛",
    "特等奖、一等奖",
    "把城市与社区问题转化为具体方案",
  ],
  ["安永 ESG 案例大赛", "一等奖", "案例研究与团队协作"],
  ["京彩大创", "二等奖", "创新创业项目实践"],
  ["北京市企业模拟竞赛 · 决策赛道", "一等奖", "经营分析与决策"],
  ["大学生 ESG 创新创业比赛", "一等奖", "研究、方案与路演表达"],
  ["GMC 国际企业管理挑战赛", "二等奖", "企业经营模拟"],
  ["科研创新奖学金", "3 项", "持续研究与创新实践"],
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
  return `<dialog class="case-dialog honors-dialog" data-honors-dialog aria-labelledby="honors-title"><div class="dialog-shell"><header><div><p>一路积累的足迹</p><h2 id="honors-title">获奖与荣誉</h2></div><button type="button" class="photography-close" data-close-honors aria-label="关闭获奖与荣誉">关闭 ×</button></header><div class="honors-list">${awards.map(([name, rank, note]) => `<article><span aria-hidden="true">✳</span><div><h3>${name}</h3><p>${note}</p></div><strong>${rank}</strong></article>`).join("")}</div></div></dialog>`;
}

function renderResumeTopics(topics: readonly ResumeTopic[]): string {
  return `<div class="resume-topics">${topics.map(({ title, bullets }) => `<section class="resume-topic"><h5>${escapeHtml(title)}</h5><ul class="resume-bullets">${bullets.map(({ text, keywords = [], results = [] }) => `<li>${renderEmphasis(text, [...keywords.map((text) => ({ text, tone: "forest" as const })), ...results.map((text) => ({ text, tone: "orange" as const }))])}</li>`).join("")}</ul></section>`).join("")}</div>`;
}

export function renderResumePage(): string {
  return `<div class="dossier-header"><div><p class="hero-label">经历与能力</p><h2>王湉甜<span>产品 × AI × 运营</span></h2></div><p>实习、项目与个人实践</p></div>
  <div class="dossier-layout"><aside class="dossier-sidebar"><section><h3>教育背景</h3><strong>首都经济贸易大学</strong><p>工商管理实验班 · 本科<br />2023.09—2027.06</p></section><section><h3>能力组合</h3><dl><dt>产品</dt><dd>需求分析、PRD、原型设计<br />用户研究、A/B 测试</dd><dt>AI</dt><dd>Prompt、RAG、Agent 工作流<br />AIGC、Vibe Coding</dd><dt>运营</dt><dd>内容与活动、创作者生态<br />私域与用户增长</dd><dt>数据与工具</dt><dd>SQL、Excel、SPSS、指标体系<br />Axure／墨刀、PS／AI、Premiere</dd></dl></section><section><h3>证书</h3><p>大学英语六级<br />全国计算机等级考试二级</p></section></aside>
  <div class="dossier-body"><section class="dossier-section"><h3>实习经历</h3>${internships.map((job) => `<article class="resume-entry"><header><div><h4>${escapeHtml(job.company)}</h4><p>${escapeHtml(job.role)}</p></div><time>${job.time}</time></header>${renderResumeTopics(job.topics)}</article>`).join("")}</section>
  <section class="dossier-section"><h3>项目与个人实践</h3>${resumeProjects.map(({ id, title, time, topics }) => `<article class="resume-entry resume-project"><header><h4>${escapeHtml(title)}</h4><button type="button" data-jump-case="${id}">查看作品 ↗</button></header><p class="resume-period">${escapeHtml(time)}</p>${renderResumeTopics(topics)}</article>`).join("")}</section>
  <section class="dossier-section resume-awards" aria-labelledby="resume-awards-title"><h3 id="resume-awards-title">获奖与荣誉</h3><ul>${awards.map(([name, rank]) => `<li><strong>${rank}</strong><span>${name}</span></li>`).join("")}</ul></section></div></div>`;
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
  return `<header class="life-heading"><p class="hero-label">生活里的我</p><h2>朋友们叫我<span>咸咸</span>。</h2><p>在读工商管理，做过产品和运营。<br />平时喜欢摄影、跳舞、听陶喆，偶尔追追现场。也爱在小红书分享实习经历和日常。</p></header>
  ${renderSocialAccounts()}
  <div class="life-grid"><article class="life-card life-photo"><div><span class="life-category">摄影</span><h3>这些是我拍的。</h3><p>喜欢拍人像，毕业季会背着相机跑校园。拍摄、修图、发笔记都自己来，也一直在接约拍。</p><button type="button" data-open-photography>打开我的摄影作品集 ↗</button></div><img src="./media/photography/portrait-collection.jpg" alt="校园、节日、自然光与室内人像摄影作品合集" loading="lazy" width="1279" height="1706" /></article>
  <article class="life-card life-music"><span class="life-category">音乐 · 追星</span><div class="record-art" aria-hidden="true"><span>陶喆</span></div><h3>喜欢陶喆，<br />喜欢看现场。</h3><p>听歌、跳舞、追星，是我做项目和实习之外的日常。这些内容大多发在“咸咸呀”。</p><a class="life-text-link" href="https://xhslink.cn/o/6iCzGiX2utT" target="_blank" rel="noopener noreferrer">去看看我的日常 ↗</a></article>
  <article class="life-card life-method"><span class="life-category">性格与做事</span><h3>ENFP，爱聊天，也爱折腾。</h3><p>想试的事情不少：做产品、用 AI 搭东西、拍照、写内容。这个网站就是其中一件，边做边改，也把以前做过的项目整理在这里。</p><button type="button" data-view="projects">看我做过的项目 ↗</button></article>
  <article class="life-card life-content"><span class="life-category">自媒体运营</span><h3>发内容，也会看数据。</h3><p>选题、拍摄和发布之外，我也会看封面点击、观看时长和互动，琢磨下次怎么做。这些尝试和复盘放在运营经历里。</p><button type="button" data-jump-case="photography">看看我的账号运营经历 ↗</button></article></div>`;
}

export function renderEdition(html: string, edition: SiteEdition): string {
  let result = html
    .replace('data-edition="career"', `data-edition="${edition}"`)
    .replace("<!-- HOME_RECORDS -->", renderHomeRecords())
    .replace(
      "<!-- PROFILE_PAGE -->",
      edition === "life" ? renderLifePage() : renderResumePage(),
    )
    .replace("<!-- HONORS_DIALOG -->", renderHonorsDialog());
  if (edition === "life") {
    result = result
      .replace("王湉甜｜作品与履历", "王湉甜｜作品与日常")
      .replace(
        'data-view="resume">简历</button>',
        'data-view="resume">个人简介</button>',
      )
      .replace(
        'class="stage-panel resume-panel dossier-page"',
        'class="stage-panel resume-panel life-page"',
      )
      .replace(
        '<a class="edition-link" href="./life.html">生活与创作 ↗</a>',
        '<button class="edition-link" type="button" data-view="resume">生活里的我 ↗</button>',
      );
  }
  return result;
}
