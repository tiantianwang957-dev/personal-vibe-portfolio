import type { GalleryItem } from "./data/content";
import { renderImage } from "./image-markup";
import { escapeHtml as esc } from "./text-emphasis";

/** Original evidence and selectable copy share one stable presentation frame. */
export function renderOperationsEvidence(
  media: GalleryItem,
  prefix = "",
): string | undefined {
  const image = (src: string, alt: string) =>
    renderImage(src, alt, { prefix, deferred: true });
  if (media.presentation === "photo-content") {
    const screens = [
      [media.src, "毕业季 · 校园人像"],
      [media.secondarySrc!, "约拍信息 · 场景选题"],
      [media.tertiarySrc!, "人物风格 · 摄影作品"],
    ];
    return `<section class="ops-evidence photo-account" aria-label="三张完整摄影笔记列表"><header><h3>摄影账号里的作品与约拍</h3><p><span class="account-desktop-hint">三组笔记，点击查看完整大图 ↗</span><span class="account-mobile-hint">左右滑动看三张笔记 · 点击可放大</span></p></header><div class="account-screens" data-native-scroll>${screens.map(([src, title]) => `<figure><a href="${esc(prefix + src!)}" target="_blank" rel="noopener noreferrer" aria-label="查看大图：${esc(title!)}">${image(src!, title!)}</a><figcaption>${esc(title!)}</figcaption></figure>`).join("")}</div></section>`;
  }
  if (media.presentation === "weibo-creators") {
    const creators = [
      ["yue", "岳屾山"],
      ["li", "李浩源_鲤大史"],
      ["pang", "庞九林律师"],
      ["gong", "弓先声"],
      ["chen", "陈小兜律师"],
    ];
    return `<section class="ops-evidence creator-board"><header><h3>法律创作者拓展与合作</h3></header><div class="creator-body"><div class="creator-copy"><div class="ops-metric"><strong>100<span>+</span></strong><p>拓展并维护<br /><b>外部法律创作者</b></p></div><ol class="ops-action-list"><li><span>01</span><div><h4>精准拓新</h4><p>筛选法律 KOL、律师与机构</p></div></li><li><span>02</span><div><h4>推进合作</h4><p>商务沟通、方案推进与资源对接</p></div></li><li><span>03</span><div><h4>持续维护</h4><p>跟进入驻，沉淀创作者资源池</p></div></li></ol></div><figure class="creator-campaign"><a href="${esc(prefix + media.src)}" target="_blank" rel="noopener noreferrer" aria-label="查看扫黑风暴普法联动海报">${image(media.src, media.alt)}</a><figcaption>《扫黑风暴》普法联动</figcaption></figure></div><footer class="creator-roster"><div class="roster-count"><strong>120<span> 位</span></strong><p>金橙 V 活跃创作者</p></div><div class="creator-avatars">${creators.map(([file, name]) => `<figure>${image(`./media/weibo/creator-${file}.webp`, name!)}<figcaption>${esc(name!)}</figcaption></figure>`).join("")}</div></footer></section>`;
  }
  if (media.presentation === "weibo-operations") {
    return `<section class="ops-evidence account-board"><header><h3>账号管理、内容产出与增长</h3></header><section class="account-change" aria-label="内容产出与阶段变化"><div class="account-output"><strong>50<span> 篇</span></strong><span>参与产出原创内容</span></div><div><strong>10<span>%</span></strong><span>粉丝增长</span></div><div><strong>15<span>%</span></strong><span>互动量提升</span></div><p>增长数据为项目材料记录的阶段变化</p></section><div class="account-work"><section class="account-routine"><h4>日常账号管理</h4><ul><li><strong>维护更新</strong><span>跟进发布与用户反馈</span></li><li><strong>推广执行</strong><span>协调资源、监控效果</span></li><li><strong>复盘汇总</strong><span>整理物料与运营数据</span></li></ul></section><section class="account-content"><h4>内容策略与产出</h4><div class="account-identity">${image(media.src, "微博法律账号资料截图")}</div><p class="content-formats"><strong>普法漫画 · 案例解析 · 专家访谈</strong><span>制定并优化内容发布策略</span></p></section></div><section class="topic-totals"><h4>#律师说法# <span>话题累计数据</span></h4><dl><div><dt>阅读</dt><dd>17.4<small> 亿</small></dd></div><div><dt>讨论</dt><dd>92.5<small> 万</small></dd></div><div><dt>互动</dt><dd>423.2<small> 万</small></dd></div></dl></section></section>`;
  }
  return undefined;
}
