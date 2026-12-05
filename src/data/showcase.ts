export interface FeatureTour {
  layout?: "wide-flow";
  title: string;
  steps: Array<{
    title: string;
    detail: string;
    src: string;
    videoSrc?: string;
    companionSrc?: string;
    fit?: "contain" | "cover";
  }>;
}

export const usageTour: FeatureTour = {
  layout: "wide-flow",
  title: "让异常，走到有结果的下一步。",
  steps: [
    {
      title: "发现异常",
      detail: "从前三／后三识别重点对象，进入具体指标与排名。",
      src: "./media/usage-platform/tour-overview.jpg",
      videoSrc: "./media/usage-platform/tour-overview.mp4",
    },
    {
      title: "下钻定位",
      detail: "沿战区、督导、门店逐层查看，把问题定位到具体对象。",
      src: "./media/usage-platform/tour-ranking.jpg",
      videoSrc: "./media/usage-platform/tour-ranking.mp4",
    },
    {
      title: "责任触达",
      detail: "将异常、责任人与任务连接，配置推送对象和执行规则。",
      src: "./media/usage-platform/tour-push.jpg",
      videoSrc: "./media/usage-platform/tour-push.mp4",
    },
    {
      title: "整改审核",
      detail: "提交方案、跟踪进度、审核退回，把动作留在同一条记录里。",
      src: "./media/usage-platform/tour-workflow.jpg",
      videoSrc: "./media/usage-platform/tour-workflow.mp4",
    },
    {
      title: "追踪改善",
      detail: "检查送达、查看与提交的流失节点，结合下一周期指标复盘改善。",
      src: "./media/usage-platform/tour-usage.jpg",
      videoSrc: "./media/usage-platform/tour-usage.mp4",
    },
  ],
};

export const hisenseTour: FeatureTour = {
  layout: "wide-flow",
  title: "从发现故障，到确认真正解决。",
  steps: [
    {
      title: "智能预诊",
      detail: "将设备异常与用户信息带入服务，提前判断问题。",
      src: "./media/hisense/prediagnosis-poster.webp",
      videoSrc: "./media/hisense/prediagnosis.mp4",
    },
    {
      title: "VOC 诊断",
      detail: "理解用户表达、追问关键信息，形成结构化工单。",
      src: "./media/hisense/voc-diagnosis-poster.webp",
      videoSrc: "./media/hisense/voc-diagnosis.mp4",
    },
    {
      title: "闭环回访",
      detail: "回到用户确认与服务结果，让反馈进入下一轮改进。",
      src: "./media/hisense/closed-loop-poster.webp",
      videoSrc: "./media/hisense/closed-loop.mp4",
    },
  ],
};

export const aigcTour: FeatureTour = {
  title: "一句创意，继续走向可用的设计。",
  steps: [
    {
      title: "创意输入",
      detail: "选择参考方案、描述创意，让设计从用户的想法开始。",
      src: "./media/aigc/latest-brief-poster.jpg",
      videoSrc: "./media/aigc/latest-brief-hd.mp4",
    },
    {
      title: "AI 生成",
      detail: "比较多套生成结果，选择值得继续调整的设计方向。",
      src: "./media/aigc/latest-generate-poster.jpg",
      videoSrc: "./media/aigc/latest-generate-hd.mp4",
    },
    {
      title: "产品预览",
      detail: "将设计放到产品载体上，提前查看应用效果。",
      src: "./media/aigc/latest-product-poster.jpg",
      videoSrc: "./media/aigc/latest-product-hd.mp4",
    },
    {
      title: "3D／AR",
      detail: "从平面方案进入立体预览，理解造型和展示效果。",
      src: "./media/aigc/latest-3d-ar-poster.jpg",
      videoSrc: "./media/aigc/latest-3d-ar-hd.mp4",
    },
  ],
};

export const weiboTour: FeatureTour = {
  title: "把内容、创作者和参与路径接起来。",
  steps: [
    {
      title: "内容联动",
      detail: "围绕法治内容与社会议题组织选题，协调平台和创作者共同发声。",
      src: "./media/weibo/content-event-original.png",
    },
    {
      title: "参与设计",
      detail: "把活动主题转成清晰的参与方式，推进传播物料与发布节奏。",
      src: "./media/weibo/campaign-original.png",
      companionSrc: "./media/weibo/creator-quiz-poster.jpg",
    },
    {
      title: "传播复盘",
      detail: "结合话题阅读、讨论与互动表现，回看内容传播与参与路径。",
      src: "./media/weibo/topic-data-view.webp",
      companionSrc: "./media/weibo/event-portrait-original.jpg",
    },
  ],
};

export const photographyTour: FeatureTour = {
  title: "从一篇内容，到一次用户连接。",
  steps: [
    {
      title: "定位与创作",
      detail: "围绕毕业季与人像约拍，独立完成选题、拍摄、修图、封面与发布。",
      src: "./media/photography/works-original.jpg",
    },
    {
      title: "观察表现",
      detail: "拆开看曝光、观看、点击和涨粉，理解一篇内容带来的反馈。",
      src: "./media/photography/note-performance.png",
    },
    {
      title: "诊断迭代",
      detail: "结合封面、开头留存与互动诊断，调整下一轮内容和沟通方式。",
      src: "./media/photography/note-diagnosis.png",
    },
  ],
};

export const photographyCollections = [
  {
    title: "毕业季",
    subtitle: "蓝天、树影，与走向下一程的人。",
    photos: [
      {
        src: "./media/photography/graduation-blue.jpg",
        title: "蓝天下的毕业季",
      },
      { src: "./media/photography/graduation-light.jpg", title: "树影里的光" },
    ],
  },
  {
    title: "四季人像",
    subtitle: "把季节留在人物的神态与光线里。",
    photos: [
      { src: "./media/photography/autumn-portraits.jpg", title: "秋日银杏" },
      { src: "./media/photography/spring-portraits.jpg", title: "春日花树" },
    ],
  },
  {
    title: "氛围写真",
    subtitle: "不同场景里，寻找属于每个人的表达。",
    photos: [
      { src: "./media/photography/warm-portraits.jpg", title: "室内暖光" },
      {
        src: "./media/photography/portrait-collection.jpg",
        title: "人像作品选集",
      },
    ],
  },
];
