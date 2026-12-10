import { aigcTour, hisenseTour, usageTour, type FeatureTour } from "./showcase";
import { caseBriefs, type CaseBrief } from "./case-briefs";

export type Section = "projects" | "operations";

export interface GalleryItem {
  src: string;
  alt: string;
  caption: string;
  videoSrc?: string;
  secondarySrc?: string;
  tertiarySrc?: string;
  walkthrough?: FeatureTour;
  tour?: {
    intro: string;
    steps: Array<{ title: string; detail: string }>;
  };
  presentation?:
    | "photo-overview"
    | "photo-series"
    | "photo-performance"
    | "photo-diagnosis"
    | "photo-experiments"
    | "photo-content"
    | "photo-topics"
    | "weibo-event"
    | "weibo-portraits"
    | "weibo-creators"
    | "weibo-operations"
    | "park-tour"
    | "usage-design";
}

export interface PortfolioItem {
  id: string;
  section: Section;
  order: number;
  title: string;
  eyebrow: string;
  summary: string;
  role: string;
  period: string;
  metrics: string[];
  results: Array<{ value: string; label: string }>;
  brief: CaseBrief;
  href: string;
  accent: string;
  visualLabel: string;
  gallery?: GalleryItem[];
  externalUrl?: string;
  story: Array<{
    title: string;
    body: string;
    overview?: string;
    outcome?: {
      value: string;
      label: string;
      context: string;
      steps: string[];
    };
    emphasis?: Array<{
      text: string;
      tone: "forest" | "orange" | "mustard";
    }>;
  }>;
}

export const portfolioItems: PortfolioItem[] = [
  {
    id: "hisense",
    brief: caseBriefs.hisense,
    section: "projects",
    order: 1,
    title: "海信 AI 全链路售后服务闭环",
    eyebrow: "AI PRODUCT · SERVICE DESIGN",
    summary: "让 AI 参与诊断、派单与回访，直到用户确认解决。",
    role: "项目负责人兼 AI 产品经理",
    period: "2026.07—2026.10",
    metrics: ["全国铜奖", "2.3 次 → 1.2 次", "65% → 90%+"],
    results: [
      { value: "全国铜奖", label: "竞赛成果" },
      { value: "2.3 → 1.2 次", label: "平均上门次数" },
      { value: "65% → 90%+", label: "配件一次携带率" },
    ],
    href: "./cases/hisense.html",
    accent: "#2f6252",
    visualLabel: "AI 服务闭环 · 五模块演示",
    externalUrl: "https://dcniaqwtmoca.feishu.link/app/app_17c1qn917be",
    gallery: [
      {
        src: "./media/hisense/prediagnosis-poster.webp",
        alt: "海信售后服务演示：智能预诊、VOC 诊断与闭环回访",
        caption: "服务闭环演示｜预诊 → 诊断 → 回访",
        walkthrough: hisenseTour,
      },
      {
        src: "./media/hisense/five-modules.webp",
        alt: "五项核心功能总览：智能预诊、VOC 智能诊断、协同报修、AI 工牌服务与闭环回访",
        caption: "五项核心功能总览",
      },
      {
        src: "./media/hisense/voc-diagnosis-poster.webp",
        videoSrc: "./media/hisense/voc-diagnosis.mp4",
        alt: "VOC 智能诊断从用户表达生成结构化工单的方案展示",
        caption: "VOC 智能诊断",
      },
      {
        src: "./media/hisense/ai-badge.webp",
        alt: "AI 工牌授权记录、语音转写、风险分级、用户核实与工长处置流程",
        caption: "AI 工牌服务闭环",
      },
      {
        src: "./media/hisense/four-innovations.webp",
        alt: "服务主动化、诊断结构化、履约透明化、VOC 闭环化四项创新",
        caption: "四大创新｜主动服务与结果闭环",
      },
    ],
    story: [
      {
        title: "业务问题",
        body: "家电售后横跨设备、客服、工程师、备件、质检与回访，信息在多系统和多角色之间反复丢失。用户需要重复描述故障、等待转派，工程师也可能因诊断或备件不足多次上门。",
        overview:
          "设备、客服、工程师与备件数据割裂，用户反复描述，工程师也可能多次上门。",
        emphasis: [
          { text: "多系统和多角色", tone: "forest" },
          { text: "重复描述故障", tone: "orange" },
          { text: "数据割裂", tone: "orange" },
          { text: "用户反复描述", tone: "forest" },
          { text: "多次上门", tone: "mustard" },
        ],
      },
      {
        title: "核心判断",
        body: "我将项目目标从“完成一次 AI 问答”转向“用户确认问题真正解决”。AI 负责理解与推荐，业务系统负责执行，关键节点由人工确认；服务结果继续反哺诊断知识和调度规则。",
        overview:
          "终点不是工单关闭，而是用户确认解决；AI 建议、系统执行、人工确认。",
        emphasis: [
          { text: "用户确认问题真正解决", tone: "mustard" },
          { text: "用户确认解决", tone: "mustard" },
          { text: "AI 建议、系统执行", tone: "forest" },
          { text: "AI 负责理解与推荐", tone: "forest" },
          { text: "人工确认", tone: "orange" },
        ],
      },
      {
        title: "我的核心动作",
        body: "我首先梳理家庭用户、客服、工程师和工长的任务与决策点，再将服务链路拆成智能预诊、VOC 诊断、协同调度、AI 工牌和闭环回访五个模块。我继续补齐模块间的状态流转、异常续办、人工审核与证据留痕，并统一产品方案、Demo 流程、测试口径和路演叙事。",
        overview:
          "梳理四类角色任务，拆解五模块闭环，补齐异常续办与证据留痕，并统筹 Demo、测试和路演。",
        emphasis: [
          { text: "梳理", tone: "orange" },
          { text: "拆成", tone: "orange" },
          { text: "五个模块", tone: "forest" },
          { text: "四类角色任务", tone: "forest" },
          { text: "五模块闭环", tone: "forest" },
          { text: "统筹 Demo、测试和路演", tone: "orange" },
          { text: "异常续办", tone: "mustard" },
          { text: "统一", tone: "orange" },
        ],
      },
      {
        title: "作品价值",
        body: "这不是一个只回答问题的 AI 客服，而是覆盖故障发现、问题理解、资源准备、上门履约、用户确认与知识反哺的 AI 服务闭环。作品重点展示了我如何将服务设计、AI 责任边界、异常处理和跨团队交付组织成可演示、可验证的完整方案。",
        overview:
          "把服务设计、AI 责任边界与异常处理组织成可演示、可验证的完整服务闭环。",
        emphasis: [
          {
            text: "不是一个只回答问题的 AI 客服",
            tone: "orange",
          },
          { text: "AI 服务闭环", tone: "forest" },
          { text: "AI 责任边界", tone: "forest" },
          { text: "可演示、可验证", tone: "mustard" },
        ],
      },
      {
        title: "测试结果",
        body: "项目测试中平均上门次数由 2.3 次降至 1.2 次，配件一次携带率由 65% 提升至 90% 以上；方案测算年度节省约 1.3 亿元。",
      },
      {
        title: "复盘",
        body: "AI 产品必须同时设计异常续办、证据留痕、人工兜底和反馈闭环，不能只展示一次漂亮回答。",
      },
    ],
  },
  {
    id: "aigc",
    brief: caseBriefs.aigc,
    section: "projects",
    order: 2,
    title: "AIGC 数字设计与非遗文创｜AI 全维创意平台",
    eyebrow: "AIGC · CULTURAL CREATIVE",
    summary: "把创意输入、AI 设计、3D／AR 与实物交付连起来。",
    role: "产品 Owner／项目负责人",
    period: "2024.12—2025.09",
    metrics: ["MVP 原型", "AR 展示验证", "10+ 款实体产品"],
    results: [
      { value: "MVP", label: "产品原型" },
      { value: "AR", label: "展示验证" },
      { value: "10+ 款", label: "实体产品" },
    ],
    href: "./cases/aigc.html",
    accent: "#6f815f",
    visualLabel: "AI 设计 · AR 体验 · 实物交付",
    gallery: [
      {
        src: "./media/aigc/core-chain.webp",
        alt: "AI 全维创意平台核心链路，连接雕漆作品产品化、AI 数据模型、数字内容、运营渠道与上中下游",
        caption: "核心链路图",
      },
      {
        src: "./media/aigc/latest-brief-poster.jpg",
        videoSrc: "./media/aigc/latest-brief-hd.mp4",
        alt: "最新产品平台中选择参考方案并输入创意需求的操作演示",
        caption: "功能演示｜创意到 3D／AR",
        walkthrough: aigcTour,
      },
      {
        src: "./media/aigc/design-experience.jpg",
        alt: "文创路演原稿：AI 创意、VR 体验与 AR 产品展示的数字体验方案",
        caption: "数字体验｜从 AI 设计到 AR 展示",
      },
      {
        src: "./media/aigc/ip-products.jpg",
        alt: "文创路演原稿：传统雕漆纹样、IP 形象与产品系列",
        caption: "文创产品｜纹样、IP 与产品载体",
      },
      {
        src: "./media/aigc/audience-channels.jpg",
        alt: "文创路演原稿：青年用户、文化创作、教育及文旅等用户与渠道",
        caption: "用户与场景｜让文创进入日常生活",
      },
    ],
    story: [
      {
        title: "用户问题",
        body: "普通用户有创意，却不会专业建模，也看不懂材质、工艺与生产限制；设计、AR 展示和实物生产彼此割裂，灵感往往停在一张效果图。",
        emphasis: [
          { text: "不会专业建模", tone: "orange" },
          { text: "材质、工艺与生产限制", tone: "forest" },
          { text: "停在一张效果图", tone: "mustard" },
        ],
      },
      {
        title: "产品判断",
        body: "AIGC 的价值不只是生成更快，而是降低从想法到成品的决策门槛：用户能继续调整方案、提前看见效果，并在生产前确认可行性。",
        emphasis: [
          { text: "从想法到成品", tone: "forest" },
          { text: "继续调整方案", tone: "orange" },
          { text: "生产前确认可行性", tone: "mustard" },
        ],
      },
      {
        title: "我搭的产品链路",
        body: "我将自然语言创意、模板与纹样选择、颜色材质调整、AI 方案生成、3D／AR 预览和生产确认组织成连续流程，让用户从输入灵感一路走到可交付方案。",
        emphasis: [
          { text: "模板与纹样选择", tone: "forest" },
          { text: "颜色材质调整", tone: "orange" },
          { text: "3D／AR 预览", tone: "mustard" },
          { text: "可交付方案", tone: "forest" },
        ],
      },
      {
        title: "我的核心动作",
        body: "作为产品 Owner，我负责需求拆解、信息架构、核心流程、PRD 与交互原型；协同模型和提示词优化、组织测试迭代，并将供应商的材质、工艺与生产约束前置为产品规则，推进 MVP、AR 与 10+ 款实体产品验证。",
        emphasis: [
          { text: "需求拆解、信息架构、核心流程", tone: "orange" },
          { text: "模型和提示词优化", tone: "forest" },
          { text: "前置为产品规则", tone: "mustard" },
          { text: "10+ 款实体产品", tone: "forest" },
        ],
      },
    ],
  },
  {
    id: "usage-platform",
    brief: caseBriefs["usage-platform"],
    section: "projects",
    order: 3,
    title: "汽车产品使用率 AI 平台",
    eyebrow: "B2B PRODUCT · DATA OPERATIONS",
    summary: "把异常定位、责任触达、整改审核与复盘做进同一平台。",
    role: "产品经理",
    period: "2026.09—2026.11",
    metrics: ["使用率 70% → 95%", "邀约率 54% → 69%", "三级指标体系"],
    results: [
      { value: "70% → 95%", label: "产品使用率" },
      { value: "54% → 69%", label: "预约邀约率" },
      { value: "三级", label: "指标体系" },
    ],
    href: "./cases/usage-platform.html",
    externalUrl: "./demo/usage-platform-full/index.html",
    accent: "#1f5948",
    visualLabel: "完整交互演示 · 九个业务模块 · 全部数据已脱敏",
    gallery: [
      {
        src: "./media/usage-platform/demo-overview.png",
        alt: "汽车产品使用率平台运营总览，展示前三后三与全量指标",
        caption: "闭环演示｜异常、下钻与整改",
        walkthrough: usageTour,
      },
      {
        src: "./media/usage-platform/demo-metrics.png",
        alt: "汽车产品使用率平台指标管理页面",
        caption: "指标管理｜统一口径、规则与数据源",
        presentation: "usage-design",
        tour: {
          intro: "先统一规则，再比较表现",
          steps: [
            { title: "定义指标", detail: "周期、目标值与数据来源" },
            { title: "处理例外", detail: "缺数、异常方向与排名口径" },
            { title: "匹配对象", detail: "战区、督导与门店三级" },
          ],
        },
      },
      {
        src: "./media/usage-platform/demo-workflow.png",
        alt: "汽车产品使用率平台整改追踪与审批页面",
        caption: "数据与行动｜整改、审批与复盘",
        presentation: "usage-design",
        tour: {
          intro: "把整改做成可追踪的状态",
          steps: [
            { title: "明确责任", detail: "负责人、截止时间与待办" },
            { title: "保留审核", detail: "提交、退回补充与通过" },
            { title: "留下证据", detail: "原因、方案与处理记录" },
          ],
        },
      },
      {
        src: "./media/usage-platform/demo-push.png",
        alt: "汽车产品使用率平台消息推送管理页面",
        caption: "自动触达｜把异常推给对应责任人",
        presentation: "usage-design",
        tour: {
          intro: "让规则驱动触达",
          steps: [
            { title: "匹配角色", detail: "按责任范围分发异常" },
            { title: "控制重复", detail: "批次、回执与通知记录" },
            { title: "衔接动作", detail: "从消息进入整改任务" },
          ],
        },
      },
      {
        src: "./media/usage-platform/demo-usage.png",
        alt: "汽车产品使用率平台使用监控页面",
        caption: "使用监控｜追踪送达、查看与闭环",
        presentation: "usage-design",
        tour: {
          intro: "从 0 到 1，把平台做进工作流",
          steps: [
            { title: "业务建模", detail: "梳理指标、角色与任务状态" },
            { title: "Vibe Coding", detail: "页面搭建、交互联调与迭代" },
            { title: "迁移验收", detail: "旧流程迁移、使用漏斗与复盘" },
          ],
        },
      },
    ],
    story: [
      {
        title: "我接住的问题",
        body: "原流程能看见低使用率，却无法继续回答谁负责、为什么低、采取了什么动作、谁来审核，以及下个周期是否真的改善。",
        overview:
          "低使用率被看见后，责任人、原因、整改动作与审核结果仍然断开，难以追踪下一周期是否改善。",
        emphasis: [
          { text: "责任人、原因、整改动作与审核结果", tone: "forest" },
        ],
      },
      {
        title: "我搭的产品骨架",
        body: "我把 17 项指标、战区—督导—门店三级对象、五类角色和九个业务模块连成同一套事实与任务体系，让看板、推送、整改和审核不再各自为政。",
        overview:
          "连接 17 项指标、三级对象、五类角色与九个模块，让看板发现的异常能够进入推送、整改和审核。",
        emphasis: [
          { text: "17 项指标", tone: "orange" },
          { text: "三级对象", tone: "forest" },
          { text: "五类角色", tone: "forest" },
          { text: "九个模块", tone: "forest" },
        ],
      },
      {
        title: "我真正做的事情",
        body: "我从 0 到 1 梳理平台的指标定义、周期、缺数与排名规则，设计角色权限和异常状态机；通过 Vibe Coding 进行 AI 协作开发、页面搭建与交互联调，并推进数据导入、下钻诊断、责任触达、方案提交、审核退回、环比追踪与使用漏斗的验收迭代。",
        overview:
          "梳理指标与排名规则，设计角色权限、异常状态机；推进下钻诊断、责任触达、方案提交、审核退回与环比追踪。",
        emphasis: [
          { text: "梳理指标与排名规则", tone: "orange" },
          { text: "角色权限、异常状态机", tone: "forest" },
        ],
      },
      {
        title: "结果与作品价值",
        body: "项目材料记录使用率由 70% 提升至 95%，预约邀约率由 54% 提升至 69%。公开版进一步沉淀成可切角色、可下钻、可查看整改与使用监控的完整交互 Demo。",
        overview:
          "使用率 70% → 95%，邀约率 54% → 69%；将完整流程沉淀为可切换角色、下钻和追踪整改的交互 Demo。",
        emphasis: [
          { text: "70% → 95%", tone: "orange" },
          { text: "54% → 69%", tone: "orange" },
          { text: "可切换角色、下钻和追踪整改", tone: "mustard" },
        ],
      },
      {
        title: "公开边界",
        body: "本页只展示产品逻辑和虚构数据的脱敏重构，不包含内部代码、真实人名、门店、账号、字段或生产备份。",
      },
      {
        title: "复盘",
        body: "内部产品不能只把管理要求系统化，还要让被管理者看到个人收益和明确可执行的下一步。",
      },
    ],
  },
  {
    id: "pocket-park",
    brief: caseBriefs["pocket-park"],
    section: "projects",
    order: 4,
    title: "口袋公园产品开发",
    eyebrow: "USER RESEARCH · PUBLIC SERVICE",
    summary: "把居民需求做成 APP，让公园发现、活动参与与反馈共治连起来。",
    role: "项目组长",
    period: "2023.11—2024.05",
    metrics: ["1500+ 份问卷", "3D 建模方案", "3 个社区试点"],
    results: [
      { value: "1500+ 份", label: "问卷分析" },
      { value: "3D", label: "建模方案" },
      { value: "3 个", label: "社区试点" },
    ],
    href: "./cases/pocket-park.html",
    accent: "#7a8f65",
    visualLabel: "调研证据 · APP 原型 · 社区共治",
    gallery: [
      {
        src: "./media/pocket-park/app-walkthrough-poster.jpg",
        secondarySrc: "./media/pocket-park/app-information.jpeg",
        videoSrc: "./media/pocket-park/app-walkthrough.mp4",
        presentation: "park-tour",
        tour: {
          intro: "一座公园，从发现到参与。",
          steps: [
            { title: "附近发现", detail: "地图查找 · 公园推荐" },
            { title: "了解公园", detail: "开放信息 · 设施详情" },
            { title: "提前看看", detail: "3D 全景 · 环境预览" },
          ],
        },
        alt: "团队制作的口袋公园 APP 地图检索、公园详情和三维全景界面",
        caption: "APP 导航与公园信息",
      },
      {
        src: "./media/pocket-park/activities-walkthrough-poster.jpg",
        videoSrc: "./media/pocket-park/activities-walkthrough.mp4",
        presentation: "park-tour",
        tour: {
          intro: "走进公园，也找到自己的活动。",
          steps: [
            { title: "挑选活动", detail: "健身运动 · 文化艺术" },
            { title: "查看与报名", detail: "时间地点 · 参与入口" },
            { title: "运动指导", detail: "动作说明 · 使用建议" },
          ],
        },
        alt: "团队制作的口袋公园活动中心和运动指导界面",
        caption: "活动预约与运动指导",
      },
      {
        src: "./media/pocket-park/feedback-walkthrough-poster.jpg",
        videoSrc: "./media/pocket-park/feedback-walkthrough.mp4",
        presentation: "park-tour",
        tour: {
          intro: "让每一次参与，都有记录。",
          steps: [
            { title: "提交建议", detail: "问题分类 · 图文反馈" },
            { title: "查看记录", detail: "历史反馈 · 参与轨迹" },
            { title: "个人中心", detail: "积分与活动 · 个人管理" },
          ],
        },
        alt: "团队制作的口袋公园意见反馈中心和个人中心界面",
        caption: "居民反馈与个人中心",
      },
      {
        src: "./media/pocket-park/model-original.jpeg",
        alt: "团队制作的口袋公园整体改造三维建模方案",
        caption: "公园整体改造 3D 建模",
      },
      {
        src: "./media/pocket-park/model-activity-a.jpeg",
        secondarySrc: "./media/pocket-park/model-activity-b.jpeg",
        alt: "团队制作的儿童活动区与社区服务空间三维建模方案",
        caption: "主题活动区域 3D 建模",
      },
    ],
    story: [
      {
        title: "公共服务问题",
        body: "居民难以发现附近公园与活动；设施使用缺少指导，卫生或设备问题提交后，也看不到明确处理结果。",
        emphasis: [
          { text: "难以发现附近公园与活动", tone: "orange" },
          { text: "看不到明确处理结果", tone: "mustard" },
        ],
      },
      {
        title: "研究与产品判断",
        body: "清洗分析 1500+ 份问卷，结合用户分群、竞品与 3D 建模，判断需要用 APP 串联发现、参与、激励与治理。",
        emphasis: [
          { text: "1500+ 份问卷", tone: "forest" },
          { text: "APP", tone: "orange" },
          { text: "发现、参与、激励与治理", tone: "mustard" },
        ],
      },
      {
        title: "我的核心动作",
        body: "作为项目组长，我拆解居民端和管理端任务，规划 LBS 社交、绿色积分商城与社区共治三类核心功能，推进原型、建模和试点。",
        emphasis: [
          { text: "居民端和管理端任务", tone: "orange" },
          { text: "LBS 社交", tone: "forest" },
          { text: "绿色积分商城", tone: "mustard" },
          { text: "社区共治", tone: "forest" },
        ],
      },
      {
        title: "作品价值",
        body: "形成 APP 方案与 3D 改造模型，推动 3 个社区试点并完成北京市市级结项认证。",
        emphasis: [
          { text: "APP 方案与 3D 改造模型", tone: "forest" },
          { text: "3 个社区试点", tone: "orange" },
          { text: "北京市市级结项认证", tone: "mustard" },
        ],
      },
    ],
  },
  {
    id: "weibo",
    brief: caseBriefs.weibo,
    section: "operations",
    order: 1,
    title: "新浪微博法律垂类策略运营",
    eyebrow: "CAMPAIGN · CONTENT · CREATOR ECOSYSTEM",
    summary: "连接活动策划、内容供给与创作者协同，推动参与和传播。",
    role: "策略运营｜用户增长 × 内容生态",
    period: "2025.07—2025.12",
    metrics: ["话题阅读 2000万+", "热搜第 3 位", "28 位头部博主"],
    results: [
      { value: "2000 万+", label: "话题阅读" },
      { value: "第 3 位", label: "热搜排名" },
      { value: "28 位", label: "头部博主联动" },
    ],
    href: "./cases/weibo.html",
    accent: "#d81e06",
    visualLabel: "职业规划路演材料 · 活动、内容与创作者三条证据线",
    gallery: [
      {
        src: "./media/weibo/event-results-original.png",
        secondarySrc: "./media/weibo/event-portrait-original.jpg",
        tertiarySrc: "./media/weibo/content-event-original.png",
        presentation: "weibo-event",
        alt: "法之光话题数据与本人网络普法联盟活动现场照片组合",
        caption: "活动成果｜普法现场、内容联动与传播反馈",
      },
      {
        src: "./media/weibo/campaign-original.png",
        secondarySrc: "./media/weibo/topic-data-view.webp",
        tertiarySrc: "./media/weibo/creator-quiz-poster.jpg",
        presentation: "weibo-portraits",
        alt: "少年田野未检普法追剧计划活动海报",
        caption: "内容联动｜活动海报、话题运营与 KOL 协同",
      },
      {
        src: "./media/weibo/creator-campaign.webp",
        presentation: "weibo-creators",
        alt: "创作者拓展与扫黑风暴普法内容联动",
        caption: "创作者拓展｜精准拓新与资源维护",
      },
      {
        src: "./media/weibo/account-profile.webp",
        presentation: "weibo-operations",
        alt: "微博法律账号管理、内容策略与运营成果",
        caption: "账号与内容运营｜日常管理与策略执行",
      },
    ],
    story: [
      {
        title: "我接住的目标",
        body: "围绕法律垂类活动参与、话题传播、账号增长和创作者供给，把分散的内容动作组织成可跟踪的增长链路。",
        overview:
          "围绕法律垂类活动参与、话题传播与创作者供给，将内容动作组织成可跟踪的增长链路。",
        emphasis: [
          { text: "活动参与", tone: "orange" },
          { text: "话题传播", tone: "forest" },
          { text: "创作者供给", tone: "mustard" },
        ],
      },
      {
        title: "我的核心动作",
        body: "独立推进 E法之光主题构思、预算申请、参与路径、传播节奏与效果复盘，按触达—进入—参与—互动—关注定位流失，并协调媒体与头部博主共同发声。",
        overview:
          "推进主题构思、预算申请、参与路径与传播复盘，协调媒体与头部博主，分析参与链路流失。",
        emphasis: [
          { text: "主题构思、预算申请、参与路径", tone: "forest" },
          { text: "触达—进入—参与—互动—关注", tone: "orange" },
          { text: "协调媒体与头部博主", tone: "mustard" },
        ],
      },
      {
        title: "内容与生态建设",
        body: "结合 UV、互动率和粉丝增长识别高反馈方向，参与产出 50 篇原创内容；同时分层筛选法律 KOL、律师与机构，推进沟通、合作和效果记录，沉淀可复用资源池。",
        overview:
          "参与产出 50 篇原创内容，分层筛选法律 KOL、律师与机构，推进沟通与合作，沉淀可复用资源池。",
        emphasis: [
          { text: "UV、互动率和粉丝增长", tone: "orange" },
          { text: "50 篇原创内容", tone: "forest" },
          { text: "沉淀可复用资源池", tone: "mustard" },
        ],
      },
      {
        title: "结果与作品价值",
        body: "活动累计联动 28 位百万粉丝头部博主，话题阅读量 2000 万+、进入热搜第 3 位；内容与创作者运营继续形成账号增长和长期供给能力。",
        overview:
          "联动 28 位百万粉丝头部博主，话题阅读 2000 万+、进入热搜第 3 位，积累持续内容供给能力。",
        emphasis: [
          { text: "28 位百万粉丝头部博主", tone: "forest" },
          { text: "2000 万+", tone: "orange" },
          { text: "热搜第 3 位", tone: "mustard" },
        ],
      },
    ],
  },
  {
    id: "photography",
    brief: caseBriefs.photography,
    section: "operations",
    order: 2,
    title: "摄影自媒体与个人品牌运营",
    eyebrow: "0→1 · CONTENT GROWTH",
    summary: "独立搭建摄影账号，连接内容创作、数据复盘与约拍服务。",
    role: "独立创作者／摄影与账号运营",
    period: "个人持续运营",
    metrics: ["单篇曝光 68.05 万", "单篇观看 20.55 万", "百余篇原创笔记"],
    results: [
      { value: "0 → 1", label: "独立搭建账号" },
      { value: "全流程", label: "创作与运营" },
      { value: "百余篇", label: "原创笔记" },
    ],
    href: "./cases/photography.html",
    accent: "#d58a48",
    visualLabel: "摄影作品、笔记数据与内容诊断",
    gallery: [
      {
        src: "./media/photography/note-campus.webp",
        secondarySrc: "./media/photography/note-booking.webp",
        alt: "北交大毕业照笔记封面",
        caption: "内容定位｜毕业季作品与约拍入口",
        presentation: "photo-content",
      },
      {
        src: "./media/photography/note-blossom.webp",
        secondarySrc: "./media/photography/note-redhair.webp",
        alt: "夜晚花树中的人像笔记封面",
        caption: "选题尝试｜场景、风格与人物表达",
        presentation: "photo-topics",
      },
      {
        src: "./media/photography/note-performance.png",
        alt: "代表笔记 680541 曝光、205538 观看；另附其他笔记 24.6% 点击率、1394 次互动与 17 人涨粉反馈",
        caption: "代表表现｜68.05 万曝光与 20.55 万观看",
        presentation: "photo-performance",
      },
      {
        src: "./media/photography/note-diagnosis.png",
        alt: "笔记诊断：封面点击率 19.1%、5 秒完播率 76.6%、互动率 5.8%",
        caption: "数据复盘｜拆开看封面、留存与互动",
        presentation: "photo-diagnosis",
      },
      {
        src: "./media/photography/second-note.png",
        alt: "不同作品的曝光、点击与互动数据对照",
        caption: "内容实验｜多篇作品的不同表现",
        presentation: "photo-experiments",
      },
    ],
    story: [
      {
        title: "我搭建的账号",
        body: "从零搭建摄影约拍账号，把校园毕业照、户外人像和演出记录组织为清晰的内容方向。用真实作品建立审美识别，让用户知道我拍什么、能提供什么服务。",
        overview:
          "从零搭建摄影约拍账号，以毕业照、户外人像与演出记录建立审美识别和服务入口。",
        emphasis: [
          { text: "从零搭建", tone: "orange" },
          { text: "审美识别", tone: "forest" },
        ],
      },
      {
        title: "我的核心动作",
        body: "独立完成选题、拍摄、修图、剪辑、封面标题与发布，累计产出百余篇原创笔记；围绕用户审美和约拍场景调整内容，并持续跟进评论、私信与合作需求。",
        overview:
          "独立完成选题、拍摄修图、剪辑与发布，产出百余篇原创笔记，跟进评论、私信和约拍需求。",
        emphasis: [
          { text: "独立完成", tone: "orange" },
          { text: "百余篇原创笔记", tone: "forest" },
        ],
      },
      {
        title: "我怎么做复盘",
        body: "结合曝光、封面点击率、观看时长、完播率和涨粉数据观察内容表现，把封面吸引、开头留存和互动反馈分开判断，再调整下一轮选题与呈现。",
        overview:
          "拆开观察封面点击、观看留存、互动与涨粉，依据笔记诊断调整选题、封面和内容节奏。",
        emphasis: [
          { text: "封面点击", tone: "orange" },
          { text: "观看留存", tone: "forest" },
        ],
      },
      {
        title: "结果与作品价值",
        body: "代表笔记获得 680541 次曝光、205538 次观看及 67 位新增粉丝，封面点击率 18.9%。将内容创作、用户沟通与摄影服务连接起来，形成可复用的个人品牌运营经验。",
        overview:
          "把作品展示连接到用户沟通与摄影服务，从被看见到被选择，形成内容创作、需求承接与交付的完整路径。",
        emphasis: [
          { text: "从被看见到被选择", tone: "orange" },
          { text: "摄影服务", tone: "forest" },
        ],
      },
    ],
  },
];

export function getItems(section: Section): PortfolioItem[] {
  return portfolioItems
    .filter((item) => item.section === section)
    .sort((a, b) => a.order - b.order);
}

export function getItem(id: string): PortfolioItem | undefined {
  return portfolioItems.find((item) => item.id === id);
}
