import type { GalleryItem } from "./data/content";
import { renderImage } from "./image-markup";
import { escapeHtml as esc } from "./text-emphasis";

/** Original evidence images, with titles and results typeset in the site itself. */
export function renderOperationsEvidence(
  media: GalleryItem,
  prefix = "",
): string | undefined {
  const image = (src: string, alt: string) =>
    renderImage(src, alt, { prefix, deferred: true });
  if (
    media.presentation === "photo-content" ||
    media.presentation === "photo-topics"
  ) {
    const campus = media.presentation === "photo-content";
    const notes = campus
      ? [
          {
            src: media.src,
            title: "北交大｜谁懂啊，智性恋天花板都是这样的！",
            category: "毕业季 · 真实客片",
            detail: "用成片呈现拍摄风格",
            likes: "14",
          },
          {
            src: media.secondarySrc!,
            title: "25 毕业季跟拍女摄价目表来啦！",
            category: "约拍 · 服务信息",
            detail: "把作品连接到约拍需求",
            likes: "33",
          },
        ]
      : [
          {
            src: media.src,
            title: "和我跳一首夜晚的舞曲｜拍到人生夜桃花！",
            category: "夜景 · 氛围人像",
            detail: "从场景与情绪切入选题",
            likes: "5",
          },
          {
            src: media.secondarySrc!,
            title: "北大随舞红头发就是 ins 风的神！",
            category: "随舞 · 人物风格",
            detail: "以人物特色形成记忆点",
            likes: "12",
          },
        ];
    return `<section class="ops-evidence note-spread" aria-label="原创笔记内容样本"><header><span class="ops-eyebrow">摄影账号 · 内容样本</span><h3>${campus ? "看见作品，也看见约拍入口。" : "不同选题，试出不同表达。"}</h3></header><div class="note-pair">${notes.map((note) => `<article class="note-sample"><a class="note-cover" href="${esc(prefix + note.src)}" target="_blank" rel="noopener noreferrer" aria-label="查看大图：${esc(note.title)}">${image(note.src.replace(".webp", "-cover.webp"), note.title)}</a><div class="note-sample-copy"><span>${esc(note.category)}</span><h4>${esc(note.title)}</h4><div class="note-feedback"><p>${esc(note.detail)}</p><span aria-label="截图时点赞数 ${note.likes}">♡ ${note.likes}</span></div></div></article>`).join("")}</div></section>`;
  }
  if (media.presentation === "weibo-creators") {
    const creators = [
      ["yue", "岳屾山"],
      ["li", "李浩源_鲤大史"],
      ["pang", "庞九林律师"],
      ["gong", "弓先声"],
      ["chen", "陈小兜律师"],
    ];
    return `<section class="ops-evidence creator-board"><header><span class="ops-eyebrow">创作者运营</span><h3>从精准拓新，到持续合作。</h3></header><div class="creator-body"><div class="creator-copy"><div class="ops-metric"><strong>100<span>+</span></strong><p>拓展并维护<br /><b>外部法律创作者</b></p></div><ol class="ops-action-list"><li><span>01</span><div><h4>筛选合适的人</h4><p>市场调研、数据分析<br />锁定法律 KOL、律师与机构</p></div></li><li><span>02</span><div><h4>推进合作落地</h4><p>商务沟通、方案推进<br />对接内容与活动资源</p></div></li><li><span>03</span><div><h4>维护长期供给</h4><p>跟进专家入驻<br />持续沉淀创作者资源</p></div></li></ol></div><figure class="creator-campaign">${image(media.src, media.alt)}<figcaption>《扫黑风暴》普法内容联动</figcaption></figure></div><footer class="creator-roster"><div class="roster-count"><strong>120<span> 位</span></strong><p>金橙 V 活跃创作者</p></div><div class="creator-avatars">${creators.map(([file, name]) => `<figure>${image(`./media/weibo/creator-${file}.webp`, name!)}<figcaption>${esc(name!)}</figcaption></figure>`).join("")}</div></footer></section>`;
  }
  if (media.presentation === "weibo-operations") {
    return `<section class="ops-evidence account-board"><header><span class="ops-eyebrow">账号与内容运营</span><h3>日常有节奏，内容有方向。</h3></header><div class="account-work"><section><h4>日常账号管理</h4><ul><li><strong>维护更新</strong><span>跟进发布与用户反馈</span></li><li><strong>推广执行</strong><span>协调资源、监控效果</span></li><li><strong>复盘汇总</strong><span>整理物料与运营数据</span></li></ul></section><section><h4>内容策略与产出</h4><div class="ops-metric"><strong>50<span> 篇</span></strong><p>参与产出<br /><b>高质量原创内容</b></p></div><p class="content-formats">普法漫画 · 案例解析 · 专家访谈</p><div class="account-identity">${image(media.src, "微博法律账号资料截图")}<p>制定、优化发布策略<br /><strong>让专业内容持续被看见</strong></p></div></section></div><section class="account-results"><div class="account-change"><div><strong>10<span>%</span></strong><span>粉丝增长</span></div><div><strong>15<span>%</span></strong><span>互动量提升</span></div><p>项目材料记录的阶段变化</p></div><div class="topic-totals"><h4>#律师说法# <span>话题累计数据</span></h4><dl><div><dt>阅读</dt><dd>17.4<small> 亿</small></dd></div><div><dt>讨论</dt><dd>92.5<small> 万</small></dd></div><div><dt>互动</dt><dd>423.2<small> 万</small></dd></div></dl></div></section></section>`;
  }
  return undefined;
}
