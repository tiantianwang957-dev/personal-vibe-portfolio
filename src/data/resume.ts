/** Resume headings follow the supplied product and operations resumes. */
export interface ResumeBullet {
  text: string;
  keywords?: readonly string[];
  results?: readonly string[];
}

export interface ResumeTopic {
  title: string;
  bullets: readonly ResumeBullet[];
}

export interface ResumeExperience {
  company: string;
  role: string;
  time: string;
  topics: readonly ResumeTopic[];
}

export const internships: readonly ResumeExperience[] = [
  {
    company: "京东 · 汽车",
    role: "产品经理实习生 · B 端养车产品与 AI 提效",
    time: "2026.09—2026.11",
    topics: [
      {
        title: "AI 经营诊断与知识库",
        bullets: [
          {
            text: "主导诊断 App 与知识库建设，设计 4 级权限、6 大模块、31 项功能，推动 V2.0 上线。",
            keywords: ["主导", "诊断 App 与知识库"],
            results: ["4 级权限", "6 大模块", "31 项功能", "V2.0 上线"],
          },
          {
            text: "优化 Prompt 与“提取—比对—去重—重试”工作流，将业务经验转为门店任务；动作提取准确率 70% → 90%。",
            keywords: ["优化 Prompt", "门店任务"],
            results: ["70% → 90%"],
          },
        ],
      },
      {
        title: "AI 使用率运营平台",
        bullets: [
          {
            text: "从 0 到 1 独立搭建平台，通过 Vibe Coding 将产品规则与原型落成可交互的 Web 页面。",
            keywords: ["独立搭建平台", "Vibe Coding"],
            results: ["从 0 到 1"],
          },
          {
            text: "统一指标、周期、排名与缺数规则，设计三级看板、异常定位、责任匹配及 4 类京 ME 卡片。",
            keywords: ["统一指标", "异常定位", "责任匹配"],
            results: ["三级看板", "4 类京 ME 卡片"],
          },
          {
            text: "打通触达、整改、审核与复盘，覆盖 41 名业务及产品负责人；预约邀约率 54% → 69%。",
            keywords: ["触达、整改、审核与复盘"],
            results: ["41 名", "54% → 69%"],
          },
        ],
      },
      {
        title: "B 端权限与业务风控",
        bullets: [
          {
            text: "梳理管理员、店长、技师的代签场景，设计全国—城市—门店三级权限，明确“门店优先”的规则。",
            keywords: ["代签场景", "门店优先"],
            results: ["三级权限"],
          },
          {
            text: "补齐包含／排除、批量配置、单店例外与冲突校验，输出业务流程、交互方案及验收规则。",
            keywords: ["单店例外", "冲突校验", "业务流程、交互方案及验收规则"],
          },
        ],
      },
    ],
  },
  {
    company: "京东 · 家装",
    role: "产品经理实习生 · AI 客服与用户增长",
    time: "2026.01—2026.08",
    topics: [
      {
        title: "用户转化 AI 产品设计",
        bullets: [
          {
            text: "调研一线业务，拆解探需—报价—邀约链路，设计 AI 探需、知识库、智能报价、用户画像与话术推荐五大模块。",
            keywords: ["拆解", "探需—报价—邀约"],
            results: ["五大模块"],
          },
          {
            text: "协同方案评审、字段映射与功能上线，用 A/B 测试迭代策略；导购人均月服务量 400 → 600 条。",
            keywords: ["方案评审", "功能上线", "A/B 测试"],
            results: ["400 → 600 条"],
          },
        ],
      },
      {
        title: "AI 用户画像与双 Agent 转化",
        bullets: [
          {
            text: "分析 5000 份用户交互档案与原声，提炼需求、意向与画像标签。",
            keywords: ["画像标签"],
            results: ["5000 份"],
          },
          {
            text: "搭建画像分析 Agent＋话术策略 Agent，通过样本训练、Prompt 调优及业务验证，输出差异化话术与下一步跟进动作。",
            keywords: [
              "画像分析 Agent＋话术策略 Agent",
              "Prompt 调优",
              "下一步跟进动作",
            ],
          },
        ],
      },
      {
        title: "AI Agent 流程搭建",
        bullets: [
          {
            text: "搭建话术、产品、QA 三类知识库，结合长文本 RAG 与 20+ 套结构化 Prompt，串联检索、提问和推荐。",
            keywords: ["长文本 RAG", "检索、提问和推荐"],
            results: ["三类知识库", "20+ 套"],
          },
          {
            text: "完成报价字段映射与系统对接，推动报价插件上线，连接知识检索与报价输出。",
            keywords: ["字段映射", "系统对接"],
            results: ["报价插件上线"],
          },
        ],
      },
    ],
  },
  {
    company: "新浪微博",
    role: "策略运营 · 用户增长与内容生态",
    time: "2025.07—2025.12",
    topics: [
      {
        title: "活动增长与参与转化",
        bullets: [
          {
            text: "负责“e 法之光”活动方案与参与路径，按内容触达—活动进入—用户参与—互动关注设计节点。",
            keywords: ["活动方案", "参与路径", "设计节点"],
          },
          {
            text: "联动 28 位百万粉丝头部博主；话题阅读 2000 万+，进入热搜第 3 位。",
            results: ["28 位", "2000 万+", "热搜第 3 位"],
          },
        ],
      },
      {
        title: "内容运营与指标迭代",
        bullets: [
          {
            text: "联合产出 50 篇原创内容，覆盖普法漫画、案例解析与专家访谈。",
            keywords: ["普法漫画", "案例解析", "专家访谈"],
            results: ["50 篇"],
          },
          {
            text: "跟踪 UV、互动与粉丝增长，依据用户反馈调整选题和分发；粉丝增长 10%，互动量提升 15%。",
            keywords: ["调整选题和分发"],
            results: ["10%", "15%"],
          },
        ],
      },
      {
        title: "创作者生态与资源运营",
        bullets: [
          {
            text: "分层梳理创作者需求，协同市场、公关及高校资源，推进 120 位潜在 KOL 合作。",
            keywords: ["分层梳理", "推进"],
            results: ["120 位"],
          },
          {
            text: "沉淀创作者资源池，将内容表现与用户反馈用于后续选人和资源配置。",
            keywords: ["创作者资源池", "选人和资源配置"],
          },
        ],
      },
    ],
  },
  {
    company: "北京中科希望股份有限公司",
    role: "市场营销 · 活动运营与用户增长",
    time: "2024.07—2024.12",
    topics: [
      {
        title: "用户洞察与人群策略",
        bullets: [
          {
            text: "分析竞品与 3000+ 条用户反馈，输出 5 份市场洞察报告，提炼核心需求场景。",
            keywords: ["核心需求场景"],
            results: ["3000+ 条", "5 份市场洞察报告"],
          },
          {
            text: "据此明确目标人群、活动选题与渠道组合，将调研结论用于运营策略。",
            keywords: ["目标人群", "活动选题", "渠道组合"],
          },
        ],
      },
      {
        title: "触达报名与活动运营",
        bullets: [
          {
            text: "独立推进 3 所高校的 10 场活动，统筹讲师邀约、场地协调、推广资源和现场流程。",
            keywords: ["独立推进", "统筹"],
            results: ["3 所高校", "10 场活动"],
          },
          {
            text: "整合高校与渠道推广资源，累计触达 10,000+ 目标用户。",
            keywords: ["高校与渠道推广资源"],
            results: ["10,000+"],
          },
        ],
      },
      {
        title: "到场留存与漏斗迭代",
        bullets: [
          {
            text: "围绕触达—报名—到场—留存搭建指标体系，逐环节定位流失卡点。",
            keywords: ["搭建指标体系", "定位流失卡点"],
          },
          {
            text: "推进 3 项流程优化，沉淀活动 SOP 与数据反馈机制。",
            keywords: ["活动 SOP", "数据反馈机制"],
            results: ["3 项流程优化"],
          },
        ],
      },
    ],
  },
];

export const resumeProjects: readonly {
  id: string;
  title: string;
  time: string;
  topics: readonly ResumeTopic[];
}[] = [
  {
    id: "hisense",
    title: "海信 AI 全链路售后服务闭环",
    time: "2026.07—2026.10 · 项目负责人兼 AI 产品经理",
    topics: [
      {
        title: "业务洞察与方案规划",
        bullets: [
          {
            text: "拆解用户、客服、工长与工程师的服务任务，围绕重复描述、信息断层及多次上门规划五模块闭环。",
            keywords: ["服务任务", "五模块闭环"],
          },
          {
            text: "统筹 3 人团队，协调方案、Demo 测试与路演交付；项目获全国铜奖。",
            keywords: ["统筹", "路演交付"],
            results: ["3 人团队", "全国铜奖"],
          },
        ],
      },
      {
        title: "产品交互与功能落地",
        bullets: [
          {
            text: "设计报修、追问建单、审核、派单、履约与回访六个节点，输出 PRD、页面原型与迭代规划。",
            keywords: ["设计", "PRD、页面原型与迭代规划"],
            results: ["六个节点"],
          },
          {
            text: "推进五大模块在比赛 Demo 环境部署联调，明确 AI 建议、系统执行与人工确认的边界。",
            keywords: ["部署联调", "AI 建议、系统执行与人工确认"],
            results: ["五大模块"],
          },
        ],
      },
      {
        title: "AI Agent 设计与实现",
        bullets: [
          {
            text: "搭建 VOC 诊断与 AI 工牌双 Agent，串联需求追问、结构化建单与风险识别。",
            keywords: ["VOC 诊断与 AI 工牌", "结构化建单", "风险识别"],
            results: ["双 Agent"],
          },
          {
            text: "补齐异常续办、人工复核与证据留痕，让用户确认与服务结果进入下一轮诊断。",
            keywords: ["异常续办", "人工复核", "证据留痕"],
          },
        ],
      },
    ],
  },
  {
    id: "aigc",
    title: "AIGC 数字设计与非遗文创",
    time: "2024.12—2025.09 · 产品 Owner／项目负责人",
    topics: [
      {
        title: "产品方案与落地",
        bullets: [
          {
            text: "设计创意输入—模型生成—编辑预览—效果交付流程，输出信息架构、PRD 与交互原型。",
            keywords: ["设计", "信息架构、PRD 与交互原型"],
          },
          {
            text: "协调模型能力与研发协作，迭代自然语言输入、在线编辑及 3D／AR 预览。",
            keywords: ["模型能力", "自然语言输入", "3D／AR 预览"],
          },
        ],
      },
      {
        title: "MVP 与商业验证",
        bullets: [
          {
            text: "推进 MVP 发布与测试，将用户反馈转成产品调整，衔接设计确认、供应商打样与发货。",
            keywords: ["MVP 发布与测试", "设计确认、供应商打样与发货"],
          },
          {
            text: "孵化 10+ 款实体文创，验证从线上设计到实物交付的流程。",
            keywords: ["线上设计到实物交付"],
            results: ["10+ 款"],
          },
        ],
      },
    ],
  },
  {
    id: "pocket-park",
    title: "口袋公园 APP 产品开发",
    time: "2023.11—2024.05 · 项目负责人",
    topics: [
      {
        title: "用户研究与产品落地",
        bullets: [
          {
            text: "清洗分析 1500+ 份市民问卷，结合 3D 建模输出用户画像与改造方案。",
            keywords: ["用户画像", "改造方案"],
            results: ["1500+ 份", "3D 建模"],
          },
          {
            text: "设计 LBS 社交、绿色积分与社区共治功能原型，推进 3 个社区试点。",
            keywords: ["LBS 社交", "绿色积分", "社区共治"],
            results: ["3 个社区试点"],
          },
        ],
      },
    ],
  },
  {
    id: "photography",
    title: "自媒体与摄影账号运营",
    time: "持续创作 · 独立创作者",
    topics: [
      {
        title: "定位与增长",
        bullets: [
          {
            text: "从 0 到 1 搭建摄影账号，独立完成定位、选题、拍摄、修图、剪辑与发布，产出百余篇原创笔记。",
            keywords: ["独立完成"],
            results: ["从 0 到 1", "百余篇原创笔记"],
          },
          {
            text: "按封面点击、观看留存与互动复盘内容，连接作品展示、用户沟通与约拍服务。",
            keywords: ["封面点击、观看留存与互动", "约拍服务"],
          },
          {
            text: "代表笔记曝光 68.05 万、观看 20.55 万，新增 67 位粉丝。",
            results: ["68.05 万", "20.55 万", "67 位"],
          },
        ],
      },
    ],
  },
];
