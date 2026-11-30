export type Section = "projects" | "operations";

export interface GalleryItem {
  src: string;
  alt: string;
  caption: string;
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
  href: string;
  accent: string;
  visualLabel: string;
  gallery?: GalleryItem[];
  externalUrl?: string;
  story: Array<{
    title: string;
    body: string;
    emphasis?: Array<{
      text: string;
      tone: "forest" | "orange" | "mustard";
    }>;
  }>;
}

export const portfolioItems: PortfolioItem[] = [
  {
    id: "hisense",
    section: "projects",
    order: 1,
    title: "海信 AI 全链路售后服务闭环",
    eyebrow: "AI PRODUCT · SERVICE DESIGN",
    summary: "让 AI 不只回答问题，而是参与诊断、派单、履约、回访与持续改进。",
    role: "项目负责人兼 AI 产品经理",
    period: "2026.07—2026.10",
    metrics: ["全国铜奖", "2.3 次 → 1.2 次", "65% → 90%+"],
    href: "./cases/hisense.html",
    accent: "#2f6252",
    visualLabel: "AI 服务闭环 · 五模块演示",
    externalUrl: "https://dcniaqwtmoca.feishu.link/app/app_17c1qn917be",
    gallery: [
      {
        src: "./media/hisense/five-modules.webp",
        alt: "五项核心功能总览：智能预诊、VOC 智能诊断、协同报修、AI 工牌服务与闭环回访",
        caption: "五项核心功能总览",
      },
      {
        src: "./media/hisense/four-innovations.webp",
        alt: "服务主动化、诊断结构化、履约透明化、VOC 闭环化四项创新",
        caption: "四大创新",
      },
      {
        src: "./media/hisense/voc-diagnosis.webp",
        alt: "VOC 智能诊断从用户表达生成结构化工单的方案展示",
        caption: "VOC 智能诊断",
      },
      {
        src: "./media/hisense/ai-badge.webp",
        alt: "AI 工牌授权记录、语音转写、风险分级、用户核实与工长处置流程",
        caption: "AI 工牌服务闭环",
      },
      {
        src: "./media/hisense/full-demo.webp",
        alt: "完整服务闭环 Demo 的报修诊断、服务执行、风险审核和结果闭环流程",
        caption: "完整 Demo 流程",
      },
    ],
    story: [
      {
        title: "业务问题",
        body: "家电售后横跨设备、客服、工程师、备件、质检与回访，信息在多系统和多角色之间反复丢失。用户需要重复描述故障、等待转派，工程师也可能因诊断或备件不足多次上门。",
        emphasis: [
          { text: "多系统和多角色", tone: "forest" },
          { text: "重复描述故障", tone: "orange" },
          { text: "多次上门", tone: "mustard" },
        ],
      },
      {
        title: "核心判断",
        body: "我将项目目标从“完成一次 AI 问答”转向“用户确认问题真正解决”。AI 负责理解与推荐，业务系统负责执行，关键节点由人工确认；服务结果继续反哺诊断知识和调度规则。",
        emphasis: [
          { text: "用户确认问题真正解决", tone: "mustard" },
          { text: "AI 负责理解与推荐", tone: "forest" },
          { text: "人工确认", tone: "orange" },
        ],
      },
      {
        title: "我的核心动作",
        body: "我首先梳理家庭用户、客服、工程师和工长的任务与决策点，再将服务链路拆成智能预诊、VOC 诊断、协同调度、AI 工牌和闭环回访五个模块。我继续补齐模块间的状态流转、异常续办、人工审核与证据留痕，并统一产品方案、Demo 流程、测试口径和路演叙事。",
        emphasis: [
          { text: "梳理", tone: "orange" },
          { text: "拆成", tone: "orange" },
          { text: "五个模块", tone: "forest" },
          { text: "异常续办", tone: "mustard" },
          { text: "统一", tone: "orange" },
        ],
      },
      {
        title: "作品价值",
        body: "这不是一个只回答问题的 AI 客服，而是覆盖故障发现、问题理解、资源准备、上门履约、用户确认与知识反哺的 AI 服务闭环。作品重点展示了我如何将服务设计、AI 责任边界、异常处理和跨团队交付组织成可演示、可验证的完整方案。",
        emphasis: [
          {
            text: "不是一个只回答问题的 AI 客服",
            tone: "orange",
          },
          { text: "AI 服务闭环", tone: "forest" },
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
    section: "projects",
    order: 2,
    title: "AIGC 数字设计与非遗文创｜AI 全维创意平台",
    eyebrow: "AIGC · CULTURAL CREATIVE",
    summary:
      "让 AI 不止生成一张图，而是把灵感转成可调整、可预览、可体验并可落地的非遗文创。",
    role: "产品 Owner／项目负责人",
    period: "2024.12—2025.09",
    metrics: ["MVP 原型", "AR 展示验证", "10+ 款实体产品"],
    href: "./cases/aigc.html",
    accent: "#6f815f",
    visualLabel: "AI 设计 · AR 体验 · 实物交付",
    gallery: [
      {
        src: "./media/aigc/platform.webp",
        alt: "雕漆艺术智能设计系统的色彩调色板与设计管理界面",
        caption: "AI 全维创意平台",
      },
      {
        src: "./media/aigc/bookmark.webp",
        alt: "雕漆纹样应用在金属书签上的产品效果图",
        caption: "非遗纹样与书签设计",
      },
      {
        src: "./media/aigc/fridge-magnet.webp",
        alt: "雕漆主题冰箱贴文创产品效果图",
        caption: "冰箱贴产品化验证",
      },
      {
        src: "./media/aigc/necklace.webp",
        alt: "雕漆纹样项链文创产品效果图",
        caption: "饰品与年轻化表达",
      },
      {
        src: "./media/aigc/seal.webp",
        alt: "雕漆纹样印章文创产品效果图",
        caption: "多品类实体产品矩阵",
      },
    ],
    story: [
      {
        title: "用户问题",
        body: "普通用户有创意和定制需求，却很难使用专业 3D 与文创设计工具；设计结果、AR 展示和实体生产又彼此割裂，非遗内容因此容易停留在被观看，而不是被参与和使用。",
        emphasis: [
          { text: "很难使用专业 3D 与文创设计工具", tone: "orange" },
          { text: "彼此割裂", tone: "mustard" },
          { text: "被参与和使用", tone: "forest" },
        ],
      },
      {
        title: "核心判断",
        body: "AIGC 的价值不应止于生成速度，而在于把创意变成用户能够继续调整、看懂效果并确认生产的方案。因此我把产品定义为一条从灵感输入、设计编辑、3D／AR 预览到实物交付的最小闭环。",
        emphasis: [
          { text: "不应止于生成速度", tone: "orange" },
          { text: "继续调整、看懂效果并确认生产", tone: "forest" },
          { text: "最小闭环", tone: "mustard" },
        ],
      },
      {
        title: "我的核心动作",
        body: "我从用户任务出发拆解信息架构和关键流程，定义自然语言创意、模板与纹样选择、颜色材质调整、3D 预览、AR 展示和方案确认等能力；同步推进 PRD、原型、模型能力协同、提示词优化与测试迭代，并把供应商的材质、工艺和生产限制前置到产品规则中。",
        emphasis: [
          { text: "拆解信息架构和关键流程", tone: "orange" },
          { text: "定义", tone: "orange" },
          { text: "3D 预览、AR 展示", tone: "forest" },
          { text: "生产限制前置", tone: "mustard" },
        ],
      },
      {
        title: "作品价值",
        body: "作品不是单独的设计工具或文创展示，而是一次对“创意能否真正落地”的产品验证：前端用低门槛交互帮助用户表达，中段用数字预览与 AR 降低确认成本，后端以内容触达、方案共创、供应商协同和交付复盘推动形成 10+ 款实体产品。",
        emphasis: [
          { text: "创意能否真正落地", tone: "orange" },
          { text: "数字预览与 AR", tone: "forest" },
          { text: "10+ 款实体产品", tone: "mustard" },
        ],
      },
    ],
  },
  {
    id: "usage-platform",
    section: "projects",
    order: 3,
    title: "汽车产品使用率 AI 平台",
    eyebrow: "B2B PRODUCT · DATA OPERATIONS",
    summary:
      "把分散的使用数据，变成异常定位、责任触达、整改、审核与复盘的运营闭环。",
    role: "产品经理",
    period: "2026.09—2026.11",
    metrics: ["使用率 70% → 95%", "邀约率 54% → 69%", "三级指标体系"],
    href: "./cases/usage-platform.html",
    accent: "#1f5948",
    visualLabel: "脱敏重构演示 · 全部为虚构数据",
    story: [
      {
        title: "问题",
        body: "使用数据依赖人工表格汇总，发现低活跃后缺少统一的责任定位和后续整改追踪。",
      },
      {
        title: "产品判断",
        body: "真正目标不是做一个更大的看板，而是让异常能够被发现、被负责、被处理并被复盘。",
      },
      {
        title: "方案",
        body: "统一战区、督导、门店三级指标，以 Web 看板和任务卡串联异常定位、触达、整改、审核与复盘。",
      },
      {
        title: "结果",
        body: "项目材料记录使用率由 70% 提升至 95%，预约邀约率由 54% 提升至 69%，即提升 15 个百分点。",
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
    section: "projects",
    order: 4,
    title: "口袋公园产品开发",
    eyebrow: "USER RESEARCH · PUBLIC SERVICE",
    summary: "从城市微空间调研出发，把居民需求转化为产品方案与社区治理建议。",
    role: "项目负责人",
    period: "2023.11—2024.05",
    metrics: ["用户调研", "数据分析", "产品方案"],
    href: "./cases/pocket-park.html",
    accent: "#7a8f65",
    visualLabel: "调研过程与产品原型待补",
    story: [
      {
        title: "研究主题",
        body: "围绕城市口袋公园的使用体验、绿色建设和社区参与展开调研。",
      },
      {
        title: "方法",
        body: "结合问卷、访谈和现场观察识别不同人群的空间使用需求，并整理为可比较的问题结构。",
      },
      {
        title: "产品转化",
        body: "把调研发现转成 APP 方案、空间服务建议和社区治理动作，而不是停留在研究报告。",
      },
      {
        title: "我的贡献",
        body: "负责项目推进、研究框架、数据分析、产品构想和结题表达。",
      },
      {
        title: "待补素材",
        body: "后续补充现场照片、问卷分析图、原型与结题成果，替换当前占位视觉。",
      },
    ],
  },
  {
    id: "weibo",
    section: "operations",
    order: 1,
    title: "新浪微博策略运营",
    eyebrow: "CONTENT · CAMPAIGN · CREATOR",
    summary: "从活动链路、内容供给和创作者协同三个方向推动参与与传播。",
    role: "策略运营",
    period: "2025.07—2025.12",
    metrics: ["活动增长", "内容运营", "创作者协同"],
    href: "./cases/weibo.html",
    accent: "#e86f3d",
    visualLabel: "活动与代表内容截图待补",
    story: [
      {
        title: "运营目标",
        body: "围绕活动参与、话题阅读、粉丝增长与互动效率构建运营动作。",
      },
      {
        title: "增长链路",
        body: "梳理内容触达、活动进入、用户参与和互动关注的关键节点，并针对流失点优化内容与合作方式。",
      },
      {
        title: "内容与创作者",
        body: "参与原创内容生产、KOL 资源沉淀与跨团队协同，让单次活动形成可复用的内容和合作资产。",
      },
      {
        title: "待补素材",
        body: "后续加入可公开的活动页、代表内容和脱敏数据图。",
      },
    ],
  },
  {
    id: "photography",
    section: "operations",
    order: 2,
    title: "摄影垂类自媒体",
    eyebrow: "0→1 · CONTENT GROWTH",
    summary:
      "从账号定位到内容测试、用户转化与商业化，独立跑通个人内容增长闭环。",
    role: "内容运营",
    period: "时间待补",
    metrics: ["账号从 0 到 1", "内容 A/B 测试", "商业化探索"],
    href: "./cases/photography.html",
    accent: "#d58a48",
    visualLabel: "主页与代表作品待补",
    story: [
      {
        title: "账号定位",
        body: "围绕摄影垂类用户的审美、工具与学习需求建立内容方向。",
      },
      {
        title: "内容实验",
        body: "通过选题、封面、结构和发布时间测试优化内容表现，而不是只依赖个人感觉。",
      },
      {
        title: "增长与转化",
        body: "连接公域曝光、用户互动、私域承接和商业化合作，形成可复盘的个人运营闭环。",
      },
      {
        title: "待补素材",
        body: "后续补充账号主页、代表内容与经过脱敏的商业化证明。",
      },
    ],
  },
  {
    id: "jd-home",
    section: "operations",
    order: 3,
    title: "家装用户增长与 AI 工具运营",
    eyebrow: "USER GROWTH · AI ADOPTION",
    summary:
      "把用户增长、服务流程和 AI 工具推广连接起来，提升一线团队的使用与服务效率。",
    role: "用户运营",
    period: "2026.01—2026.08",
    metrics: ["增长链路", "AI 工具推广", "服务闭环"],
    href: "./cases/jd-home.html",
    accent: "#c65f37",
    visualLabel: "内部素材仅做脱敏重构",
    story: [
      {
        title: "业务链路",
        body: "围绕引流、加粉、探需、报价、邀约、回访和转化拆解用户增长过程。",
      },
      {
        title: "运营动作",
        body: "通过需求入口、知识与报价口径、系统标签和派单机制连接不同服务角色。",
      },
      {
        title: "AI 工具",
        body: "参与 AI 陪练与相关工具的推广、使用反馈和迭代，让工具进入新人培训与日常服务流程。",
      },
      {
        title: "公开边界",
        body: "只展示脱敏后的能力与方法，不公开公司内部页面、用户信息、业务明细或受限数据。",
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
