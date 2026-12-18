import type { GalleryItem } from "./data/content";
import { renderImage } from "./image-markup";

/** Native layouts keep real evidence alongside readable, selectable text. */
export function renderNativeEvidence(
  media: GalleryItem,
  prefix = "",
): string | undefined {
  const picture = (src: string, label: string) =>
    `<figure><a draggable="false" href="${prefix + src}" target="_blank" rel="noopener noreferrer" aria-label="查看原图：${label}">${renderImage(src, label, { prefix, deferred: true })}</a><figcaption>${label}</figcaption></figure>`;
  const art = (name: string, label: string) =>
    picture(`./media/aigc/evidence-${name}.webp`, label);
  const points = (items: string[][]) =>
    `<ul class="native-points">${items.map(([title, text]) => `<li><h4>${title}</h4><p>${text}</p></li>`).join("")}</ul>`;
  const page = (kind: string, title: string, body: string, footer = "") =>
    `<section class="native-evidence native-${kind}"><h3>${title}</h3>${body}${footer ? `<footer>${footer}</footer>` : ""}</section>`;
  if (media.presentation === "weibo-creators")
    return page(
      "creators",
      "法律创作者拓展与合作",
      `<div class="native-split"><div class="native-copy"><p class="native-lead"><strong>100+</strong><span>拓展并维护<br>外部法律创作者</span></p>${points(
        [
          ["精准拓新", "筛选法律 KOL、律师与机构"],
          ["推进合作", "商务沟通、方案推进与资源对接"],
          ["持续维护", "跟进入驻，维护创作者资源池"],
        ],
      )}</div><div class="native-pictures native-campaign-pair">${picture("./media/weibo/creator-post.webp", "创作者普法内容")}${picture(media.src, "《扫黑风暴》普法联动")}</div></div>`,
      `<div class="native-roster"><p><strong>120</strong> 位金橙 V 活跃创作者</p>${[
        ["yue", "岳屾山"],
        ["li", "李浩源"],
        ["pang", "庞九林律师"],
        ["gong", "弓先声"],
        ["chen", "陈小兜律师"],
      ]
        .map(([f, n]) => picture(`./media/weibo/creator-${f}.webp`, n!))
        .join("")}</div>`,
    );
  if (media.presentation === "weibo-operations")
    return page(
      "account",
      "账号管理、内容产出与增长",
      `<div class="native-metrics"><div><strong>50<small> 篇</small></strong><span>参与产出原创内容</span></div><div><strong>10<small>%</small></strong><span>粉丝增长</span></div><div><strong>15<small>%</small></strong><span>互动量提升</span></div></div><div class="native-split"><div class="native-copy">${points(
        [
          ["维护更新", "跟进发布与用户反馈"],
          ["推广执行", "协调资源、监控效果"],
          ["复盘汇总", "整理物料与运营数据"],
        ],
      )}</div><div class="native-account-proof">${picture(media.src, "微博法律账号")}<h4>普法漫画 · 案例解析 · 专家访谈</h4><p>制定并优化内容发布策略</p></div></div>`,
      `<h4>#律师说法# <small>话题累计数据</small></h4><div class="native-topic"><span>阅读 <b>17.4<small> 亿</small></b></span><span>讨论 <b>92.5<small> 万</small></b></span><span>互动 <b>423.2<small> 万</small></b></span></div><p class="native-note">增长比例为项目材料记录的阶段变化。</p>`,
    );
  if (media.presentation === "photo-diagnosis")
    return page(
      "diagnosis",
      "从笔记诊断到下一次调整",
      `<div class="native-split">${picture("./media/photography/diagnosis-radar.webp", "平台笔记诊断")}<div class="native-copy">${points(
        [
          ["封面与选题", "结合点击率、标题和同类表现，调整封面与选题。"],
          ["开头与节奏", "观察前几秒留存和观看时长，调整作品出现的顺序。"],
          ["互动与回应", "关注评论里的拍摄和约拍问题，补充大家想了解的信息。"],
        ],
      )}</div></div>`,
      `<div class="native-diagnosis-stats"><span><b>19.1%</b>封面点击率</span><span><b>76.6%</b>5 秒完播率</span><span><b>5.8%</b>互动率</span></div>`,
    );
  if (media.presentation === "photo-experiments")
    return page(
      "experiments",
      "两篇笔记，分别看表现",
      `<div class="native-samples"><article>${picture(media.src, "笔记 A · 平台基础数据")}<div class="native-sample-copy"><h4>曝光与观看</h4><p><b>51.92 万</b>曝光 · <b>12.70 万</b>观看</p><p>点击率 <b>24.5%</b> · 新增粉丝 <b>17 人</b></p><p>平均观看 <b>19.9 秒</b></p></div></article><article>${picture("./media/photography/engagement.png", "笔记 B · 互动记录")}<div class="native-sample-copy"><h4>点赞、收藏与分享</h4><p><b>2,887</b> 次播放 · <b>392</b> 次点赞</p><p><b>14</b> 次收藏 · <b>10</b> 次分享</p><p>分别记录不同作品的反馈。</p></div></article></div>`,
    );
  if (media.src.endsWith("aigc/design-experience.jpg"))
    return page(
      "design",
      "AI 设计、数字体验与定制",
      `<div class="native-split"><div class="native-pictures native-design-pictures">${art("model", "3D 模型预览")}${art("shop", "定制商城界面")}${art("craft-video", "漆艺内容展示")}</div><div class="native-copy">${points(
        [
          ["AI 纹样设计", "基于传统漆器纹样生成数字草图。"],
          ["3D 与 VR 体验", "连接模型预览、工艺展示与沉浸体验方案。"],
          ["个性化定制", "将设计方案连接到文创产品与购买入口。"],
        ],
      )}</div></div>`,
      `<div class="native-roadmap"><span><b>V1.0</b>设计模板、调色与 3D 预览</span><span><b>后续规划</b>扩充素材库与 AI 推荐</span></div>`,
    );
  if (media.src.endsWith("aigc/ip-products.jpg"))
    return page(
      "products",
      "传统纹样与「漆小将」IP",
      `<div class="native-product-grid">${[
        ["pattern-white", "传统纹样 · 白"],
        ["pattern-red", "传统纹样 · 红"],
        ["pattern-gold", "传统纹样 · 金"],
        ["ip-gold", "漆小将 · 金"],
        ["ip-red", "漆小将 · 红"],
        ["ip-green", "漆小将 · 青"],
      ]
        .map(([n, t]) => art(n!, t!))
        .join("")}</div>`,
      `<div class="native-product-types"><span><b>实物载体</b>书签、印章、红包、摆件</span><span><b>数字与体验方案</b>AI 定制、AR 展示、VR 体验</span></div>`,
    );
  if (media.src.endsWith("aigc/audience-channels.jpg"))
    return page(
      "channels",
      "文创产品的用户与渠道",
      `<div class="native-split"><div class="native-copy">${points([
        [
          "内容平台",
          "小红书分享设计与体验；抖音展示漆艺过程；微信与微博承接内容传播。",
        ],
        ["文化空间", "计划通过博物馆、文化馆展示产品，并组织非遗体验活动。"],
        ["文旅与线下", "结合景区主题设计文创，探索体验店展示、体验与购买。"],
      ])}</div><div class="native-pictures native-channel-pictures">${art("museum", "文化空间场景示意")}${art("workshop", "线下体验场景示意")}</div></div>`,
      `<p class="native-note">路演材料中的渠道规划；场景图片为方案示意，不代表已落地合作。</p>`,
    );
  return undefined;
}
