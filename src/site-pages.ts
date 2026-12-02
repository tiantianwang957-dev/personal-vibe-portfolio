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
  return `<article class="home-honors"><div class="record-heading"><h3>认真做过，也留下回响。</h3><button type="button" data-open-honors>全部荣誉 <span aria-hidden="true">↗</span></button></div>
    <ul>${awards
      .slice(0, 6)
      .map(
        ([name, rank]) =>
          `<li><span>${name}</span><strong>${rank}</strong></li>`,
      )
      .join("")}</ul></article>
    <article class="home-interests"><h3>自媒体，不止一种内容。</h3><p>求职与实习的探索、摄影作品、追星与喜欢的音乐。把经历记下来，也让同频的人找到我。</p><div class="interest-tags"><span>求职</span><span>实习</span><span>摄影</span><span>追星</span></div><p class="home-campus">学生会宣传部长 · 辩论协会外联部部长</p></article>`;
}

export function renderHonorsDialog(): string {
  return `<dialog class="case-dialog honors-dialog" data-honors-dialog aria-labelledby="honors-title"><div class="dialog-shell"><header><div><p>一路积累的足迹</p><h2 id="honors-title">获奖与荣誉</h2></div><button type="button" class="photography-close" data-close-honors aria-label="关闭获奖与荣誉">关闭 ×</button></header><div class="honors-list">${awards.map(([name, rank, note]) => `<article><span aria-hidden="true">✳</span><div><h3>${name}</h3><p>${note}</p></div><strong>${rank}</strong></article>`).join("")}</div></div></dialog>`;
}

const internships = [
  {
    company: "京东 · 汽车",
    role: "产品经理实习生 · B 端养车产品与 AI 提效",
    time: "2026.09—2026.11",
    intro:
      "负责养车 B 端经营管理与 AI 提效产品建设，推进门店经营诊断、知识库、使用率运营平台与电子报价权限设计。",
    points: [
      [
        "AI 经营诊断与知识库",
        "主导诊断 App 与知识库建设，设计 4 级权限、6 大模块、31 项功能，推动 V2.0 上线。以 Prompt 优化和“提取—比对—去重—重试”工作流，将业务经验转化为可下发任务，动作提取准确率 70% → 90%。",
      ],
      [
        "产品使用率运营平台",
        "独立推进从 0 到 1 建设，梳理指标、周期、排名与缺数规则，统一战区、督导、门店三级数据。设计分层看板、异常定位、责任匹配及周期推送，连接触达、整改、审核与复盘，覆盖 41 名业务及产品负责人，预约邀约率 54% → 69%。",
      ],
      [
        "B 端权限与业务风控",
        "梳理管理员、店长、技师及多角色代签场景，设计全国、城市、门店三级权限与规则优先级；明确包含／排除、批量配置、单店例外及冲突校验，输出业务流程、交互方案与验收规则。",
      ],
    ],
  },
  {
    company: "京东 · 家装",
    role: "产品经理实习生 · AI 客服与用户增长",
    time: "2026.01—2026.08",
    intro:
      "围绕家装营销转化与 AI 客服，推进需求分析、产品方案、跨团队协同及功能落地。",
    points: [
      [
        "销售转化链路设计",
        "调研一线业务，拆解“探需—报价—邀约”链路，设计 AI 探需、知识库、智能报价、用户画像与话术推荐五大模块。协同评审、字段映射与上线，以 A/B 测试迭代策略，导购人均月服务量 400 → 600 条。",
      ],
      [
        "用户画像与双 Agent",
        "分析 5000 份用户交互档案与原声，抽象画像结构及标签；搭建画像分析 Agent 与话术策略 Agent，通过样本训练、Prompt 调优与业务验证，支持动态画像、差异化话术和下一步跟进。",
      ],
      [
        "知识与报价工作流",
        "设计“知识检索—联动提问—话术推荐／报价输出”流程，搭建话术、产品、QA 三类知识库；结合长文本 RAG、20+ 套结构化 Prompt 和字段映射推进报价插件上线。",
      ],
    ],
  },
  {
    company: "新浪微博",
    role: "策略运营 · 用户增长与内容生态",
    time: "2025.07—2025.12",
    intro:
      "围绕活动参与、话题传播和创作者供给，协同市场、公关及 KOL 资源推进执行与复盘。",
    points: [
      [
        "活动增长",
        "负责“e 法之光”活动方案、参与路径与增长策略，按内容触达、活动进入、用户参与、互动关注拆解节点。联动 28 位百万粉丝头部博主，话题阅读 2000 万+，进入热搜第 3 位。",
      ],
      [
        "内容与创作者运营",
        "联合产出 50 篇原创内容，跟踪 UV、互动与粉丝增长，持续调整选题及分发；分层梳理创作者需求，推进 120 位潜在 KOL 合作，沉淀可复用资源池。",
      ],
    ],
  },
  {
    company: "北京中科希望股份有限公司",
    role: "市场营销 · 活动运营与用户增长",
    time: "2024.07—2024.12",
    intro: "面向职业教育用户，开展用户研究、校园活动组织与增长复盘。",
    points: [
      [
        "研究与活动落地",
        "分析行业竞品与 3000+ 条用户反馈，形成 5 份市场洞察报告；独立推进 3 所高校的 10 场活动，协调讲师、场地与推广资源，累计触达 10,000+ 目标用户。",
      ],
      [
        "漏斗与流程优化",
        "围绕“触达—报名—到场—留存”搭建指标体系，定位流失环节并推进 3 项流程优化，沉淀活动 SOP 与数据反馈机制。",
      ],
    ],
  },
];

const projectSummaries = [
  [
    "hisense",
    "海信 AI 全链路售后服务闭环",
    "2026.07—2026.10 · 项目负责人兼 AI 产品经理",
    "统筹 3 人团队，从业务调研、五大模块设计、跨角色交互到 Demo 与路演完整交付；以 VOC 诊断、AI 工牌与闭环回访连接问题理解、履约和结果反馈。获全国铜奖。",
  ],
  [
    "aigc",
    "AIGC 数字设计与非遗文创",
    "2024.12—2025.09 · 产品 Owner／项目负责人",
    "定义创意输入、模型生成、编辑预览与实物交付流程，输出信息架构、PRD 与原型；协调模型能力、MVP 验证、供应商打样与发货，孵化 10+ 款实体文创。",
  ],
  [
    "pocket-park",
    "口袋公园 APP 产品开发",
    "2023.11—2024.05 · 项目负责人",
    "分析 1500+ 份市民问卷，结合 3D 建模形成需求与改造方案；设计 LBS 社交、绿色积分与社区共治原型，推进 3 个社区试点。",
  ],
  [
    "photography",
    "自媒体与摄影账号运营",
    "持续创作 · 独立创作者",
    "从账号定位、选题拍摄到修图、剪辑与发布，独立完成百余篇原创笔记。结合封面点击、观看留存与互动诊断持续复盘，连接作品展示、用户沟通与摄影服务。",
  ],
];

export function renderResumePage(): string {
  return `<div class="dossier-header"><div><p class="hero-label">经历与能力</p><h2>王湉甜<span>产品 × AI × 运营</span></h2></div><p>把复杂问题拆清楚，<br />把方案推进到落地。</p></div>
  <div class="dossier-layout"><aside class="dossier-sidebar"><section><h3>教育背景</h3><strong>首都经济贸易大学</strong><p>工商管理实验班 · 本科<br />2023.09—2027.06</p></section><section><h3>能力组合</h3><dl><dt>产品</dt><dd>需求分析、PRD、原型设计、用户研究、A/B 测试</dd><dt>AI</dt><dd>Prompt、RAG、Agent 工作流、AIGC 产品设计</dd><dt>运营</dt><dd>内容、活动、创作者生态、私域与用户增长</dd><dt>数据与工具</dt><dd>SQL、Excel、SPSS、指标体系、Axure／墨刀、PS／AI、Premiere</dd></dl></section><section><h3>证书</h3><p>大学英语六级<br />全国计算机等级考试二级</p></section><button class="dossier-honors" type="button" data-open-honors>查看获奖与荣誉 ↗</button></aside>
  <div class="dossier-body"><section class="dossier-section"><h3>实习经历</h3>${internships.map((job) => `<article class="resume-entry"><header><div><h4>${job.company}</h4><p>${job.role}</p></div><time>${job.time}</time></header><p class="resume-intro">${job.intro}</p><ul>${job.points.map(([title, body]) => `<li><strong>${title}</strong><p>${body}</p></li>`).join("")}</ul></article>`).join("")}</section>
  <section class="dossier-section"><h3>项目与个人实践</h3>${projectSummaries.map(([id, title, time, body]) => `<article class="resume-entry resume-project"><header><h4>${title}</h4><button type="button" data-jump-case="${id}">查看作品 ↗</button></header><p class="resume-period">${time}</p><p>${body}</p></article>`).join("")}</section></div></div>`;
}

export function renderLifePage(): string {
  return `<header class="life-heading"><p class="hero-label">关于我，还有这些。</p><h2>认真做事，<br /><span>也认真喜欢。</span></h2><p>我是王湉甜。做产品、写内容，也拿起相机。<br />这里放着我的作品，也放着作品之外的我。</p></header>
  <div class="life-grid"><article class="life-card life-photo"><div><span class="life-category">摄影</span><h3>用镜头，收集日常。</h3><p>校园、四季人像、不同光线下的神态。喜欢观察，也喜欢把那些值得记住的瞬间留下来。</p><button type="button" data-open-photography>打开我的摄影作品集 ↗</button></div><img src="./media/photography/portrait-collection.jpg" alt="校园、节日、自然光与室内人像摄影作品合集" loading="lazy" width="1279" height="1706" /></article>
  <article class="life-card life-music"><span class="life-category">音乐 · 追星</span><div class="record-art" aria-hidden="true"><span>陶喆</span></div><h3>喜欢陶喆，<br />也喜欢音乐带来的连接。</h3><p>追星、听歌、分享喜欢的事，都是我的日常兴趣。喜欢本身，也值得被记录。</p></article>
  <article class="life-card life-content"><span class="life-category">自媒体</span><h3>一个账号，<br />可以有很多种表达。</h3><div class="interest-tags"><span>求职探索</span><span>实习记录</span><span>摄影作品</span><span>追星日常</span></div><p>把正在经历的事情写下来，把拍到的作品分享出去。内容背后，是我对生活持续的观察。</p><button type="button" data-jump-case="photography">看看我的内容运营实践 ↗</button></article>
  <article class="life-card life-method"><span class="life-category">我的做事方式</span><h3>好奇之后，<br />再往前做一步。</h3><ol><li><strong>先观察</strong><span>从用户、内容和真实场景里找到问题。</span></li><li><strong>再动手</strong><span>用原型、AI、文字或影像把想法做出来。</span></li><li><strong>持续调整</strong><span>接住反馈，让下一次尝试更完整。</span></li></ol><button type="button" data-view="projects">看看这些想法做成了什么 ↗</button></article></div>`;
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
