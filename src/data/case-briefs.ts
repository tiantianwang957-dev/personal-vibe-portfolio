export interface CaseBrief {
  problem: string;
  process: string;
  ownership?: { value: string; label: string; method: string };
  scope?: Array<{ value: string; label: string }>;
  resultCount?: number;
  actions: Array<{ title: string; detail: string }>;
  deliverable: { title: string; detail: string };
}

// The overview is a scan-friendly index; full narratives live in case-details.
export const caseBriefs = {
  hisense: {
    problem: "信息断点多、重复描述、多次上门。",
    process: "从服务拆解到方案交付",
    actions: [
      { title: "梳理角色任务", detail: "用户、客服、工程师与工长" },
      { title: "设计五模块闭环", detail: "预诊 → 诊断 → 调度 → 工牌 → 回访" },
      { title: "补齐异常处理", detail: "人工确认 · 异常续办 · 证据留痕" },
      { title: "统筹方案交付", detail: "产品方案 · Demo · 测试 · 路演" },
    ],
    deliverable: {
      title: "AI 售后服务闭环",
      detail: "用户确认解决 · 服务结果反哺",
    },
  },
  aigc: {
    problem: "有创意、不会建模，设计难以落地。",
    process: "从灵感输入到实物验证",
    actions: [
      { title: "拆解用户需求", detail: "用户任务 · 信息架构 · PRD" },
      { title: "设计创作链路", detail: "创意输入 → AI 设计 → 3D／AR" },
      { title: "协同模型迭代", detail: "提示词优化 · 原型测试 · 方案调整" },
      { title: "推进实物验证", detail: "材质与工艺约束 · 供应商协同" },
    ],
    deliverable: {
      title: "从设计到交付",
      detail: "可编辑 · 可预览 · 可生产",
    },
  },
  "usage-platform": {
    ownership: { value: "0 → 1", label: "平台搭建", method: "Vibe Coding" },
    problem: "低使用率之后：谁负责、怎么改、是否改善？",
    process: "从业务建模到交互实现",
    scope: [
      { value: "17", label: "项指标" },
      { value: "3", label: "级对象" },
      { value: "5", label: "类角色" },
      { value: "9", label: "个模块" },
    ],
    resultCount: 2,
    actions: [
      { title: "定义业务规则", detail: "指标排名 · 权限与数据范围" },
      { title: "设计整改闭环", detail: "下钻 · 触达 · 整改 · 审核" },
      {
        title: "Vibe Coding 实现",
        detail: "AI 协作开发 · 页面与交互",
      },
      { title: "验收与持续迭代", detail: "流程迁移 · 验收 · 环比追踪" },
    ],
    deliverable: {
      title: "可交互平台 Demo",
      detail: "角色切换 · 指标下钻 · 整改追踪",
    },
  },
  "pocket-park": {
    problem: "公园难发现、活动难参与、反馈难追踪。",
    process: "从居民需求到 APP 与试点",
    actions: [
      { title: "分析居民需求", detail: "问卷清洗 · 用户分群 · 竞品分析" },
      { title: "规划 APP 功能", detail: "LBS 社交 · 积分商城 · 社区共治" },
      { title: "推进原型与建模", detail: "双端任务 · APP 原型 · 3D 方案" },
      { title: "推动社区试点", detail: "方案落地 · 反馈收集 · 市级结项" },
    ],
    deliverable: {
      title: "社区服务 APP",
      detail: "发现公园 → 参与活动 → 反馈共治",
    },
  },
  weibo: {
    problem: "让法律内容被看见，让用户愿意参与。",
    process: "从活动策划到传播复盘",
    actions: [
      { title: "策划主题活动", detail: "E 法之光 · 预算申请 · 参与路径" },
      { title: "组织内容供给", detail: "选题与发布 · 参与产出 50 篇原创" },
      { title: "联动创作者", detail: "KOL 筛选 · 媒体协同 · 资源池维护" },
      { title: "复盘参与链路", detail: "触达 → 参与 → 互动 → 关注" },
    ],
    deliverable: {
      title: "活动与内容运营",
      detail: "参与路径 · 发布节奏 · 创作者协同",
    },
  },
  photography: {
    problem: "让摄影作品被看见，让约拍需求有入口。",
    process: "从账号搭建到内容与服务",
    actions: [
      { title: "从零定位账号", detail: "毕业季 · 户外人像 · 演出记录" },
      { title: "独立创作发布", detail: "选题 · 拍摄修图 · 剪辑 · 封面" },
      { title: "用数据迭代", detail: "封面点击 · 观看留存 · 互动涨粉" },
      { title: "承接约拍需求", detail: "评论私信 · 用户沟通 · 摄影服务" },
    ],
    deliverable: {
      title: "内容与摄影服务",
      detail: "作品展示 → 用户沟通 → 约拍交付",
    },
  },
} satisfies Record<string, CaseBrief>;
