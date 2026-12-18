import "./styles/business-chain.css";
import { activateMedia } from "./media-loading";

const stages = ["上游", "中游", "下游"];
const descriptions = [
  "雕漆作品产品化 · 3D 数据与 AI 设计",
  "数字内容、沉浸体验与实体产品",
  "运营渠道 · 产品购买与体验服务",
];

// In a narrow frame the overview is a sequence. The reading dialog keeps the
// full diagram, including the original arrows, resource notes and chart.
const overview = [
  {
    title: "雕漆纹样数字化",
    steps: [
      ["雕漆形象", "把漆器设计成 Q 版角色"],
      ["3D 建模", "用 AR 展示漆器纹样"],
      ["AI 设计", "用模型数据生成设计图"],
    ],
  },
  {
    title: "从设计图到文创产品",
    steps: [
      ["数字内容", "在小程序里和雕漆角色对话"],
      ["沉浸体验", "预览并定制虚拟藏品"],
      ["实体产品", "把实物文创上架交易平台"],
    ],
  },
  {
    title: "体验与购买",
    steps: [
      ["线上传播", "通过线上媒体展示作品"],
      ["线下体验", "在市集和 VR 体验馆展出"],
      ["购买服务", "在小程序里选购和咨询"],
    ],
  },
];

function compactChain(photo: string) {
  return `<div class="lc-brief">
    <div class="lc-banner">${photo}<strong>雕漆文创</strong><button type="button" data-expand>完整链路 ⤢</button></div>
    <div class="lc-tabs" role="group" aria-label="切换产业链环节">${stages.map((s, i) => `<button type="button" data-stage="${i}" aria-pressed="${i === 0}">${s}</button>`).join("")}</div>
    <div class="lc-panels" aria-live="polite" aria-atomic="true">
    ${overview
      .map(
        ({ title, steps }, i) => `<section ${i ? "hidden" : ""}>
      <h3>${title}</h3>
      <ol>${steps.map(([name, detail]) => `<li><b>${name}</b><span>${detail}</span></li>`).join("")}</ol>
    </section>`,
      )
      .join("")}
    </div>
  </div>`;
}

export function businessChain(prefix: string) {
  const photo = `<img draggable="false" data-src="${prefix}./media/aigc/lacquer.jpeg" alt="雕漆纹样">`;
  return `<lacquer-map class="business-chain">
 <div class="lc-fit"><div class="lc-plane">
 <div class="lc-head"><b>主营业务</b>${["项目背景", "市场分析", "产品技术", "团队结构", "商业模式", "财务融资", "综合效益"].map((x) => `<span>${x}</span>`).join("")}</div>
 <div class="lc-lead">让两千年的漆艺智慧转化为<b>可编程、可交互、可增值</b>的文化 IP<br>构建起传统工艺与全球年轻消费市场的<b>数字桥梁</b>，让东方美学以科技语言重获当代生命力。</div>
 <div class="lc-body">
 <div class="lc-source"><b>资源配置</b>
 <div>本项目以“AI 解码千年漆艺基因，再造非遗数字生命”为核心理念。</div>
 <div>深度融合非遗传承团队的百年技艺与前沿数字科技。</div>
 <div>构建“历史场景沉浸式还原－工艺技法交互式传承－用户数据驱动创作”的全链路创新模式。</div>
 <div>打造全球首个大漆工艺全维数字化生态。</div></div>
 <div class="lc-row lc-up" aria-label="上游 · 数字化设计">
 <div class="lc-pair"><b>雕漆作品产品化</b><span>打造 Q 版雕<br>小漆形象</span><span>建立 3D 建模<br>生成 AR/VR 技术</span></div>
 <div class="lc-photo"><b>输入 3D 数据</b>${photo}</div>
 <div class="lc-pair"><b>AI 数据模型</b><span>AI 生成智能<br>设计平台</span><span>AI 模型数据<br>数字化生成<br>创作</span></div></div>
 <div class="lc-row lc-mid" aria-label="中游 · 产品与体验">
 <div class="lc-triad"><b>三位一体</b><span>数字内容</span><span>沉浸体验</span><span>实体产品</span>
 <svg viewBox="0 0 200 100" aria-hidden="true"><path d="M62 31L34 60m4-12-4 12 12-3M166 60l-28-29m2 12-2-12 12 4M85 79h30m-22-7-8 7 8 7m14-14 8 7-8 7"/></svg></div>
 <div class="lc-matrix">
 <div><b>产品具象化，<br>设计产品 IP 图</b><span>原版设计图</span><span>产品落地，<br>形成产品矩阵</span></div>
 <div><b>AI 小程序</b><span>AI 非遗雕漆角色<br>智能体对话</span><span>AI 个性化定制<br>虚拟“藏品”</span></div>
 <div><b>市场交易平台</b><div class="lc-chart" aria-label="市场交易增长趋势示意"><svg viewBox="0 0 120 80" aria-hidden="true"><path d="M9 43Q56 45 95 9m-14 0h14v14"/>${[10, 17, 13, 25, 36].map((h, i) => `<rect x="${7 + i * 22}" y="${76 - h}" width="15" height="${h}" rx="2"/>`).join("")}</svg></div></div>
 </div></div>
 <div class="lc-row lc-down" aria-label="下游 · 渠道与服务">
 <div class="lc-products"><b>产品链</b><span>线上媒体</span><span>线下媒体</span><span>市集活动</span><span>VR 体验馆</span><strong>运营渠道</strong></div>
 <div class="lc-service"><span>剧本杀、密室逃脱<br>植入 VR 雕漆人物和雕漆溯源剧情</span><span>打造小程序购买＋服务一体化</span><b>服务链</b></div></div>
 <div class="lc-rail">${stages.map((s, i) => `<button type="button" data-stage="${i}" aria-pressed="false">${s}</button>`).join("")}</div>
 </div></div></div>
 ${compactChain(photo)}
 <div class="lc-tools"><span aria-live="polite">选择环节，查看对应内容</span><button type="button" data-expand>放大阅读 ⤢</button></div>
 </lacquer-map>`;
}

// Keep a drag on the compact map local. Only a swipe beyond the first
// or last stage should ask the surrounding gallery to turn a page.
function bindStageSwipe(map: HTMLElement) {
  let drag: { id: number; x: number; y: number; captured: boolean } | undefined;
  const clear = () => {
    drag = undefined;
    map.style.removeProperty("--lc-shift");
  };
  map.onpointerdown = (event) => {
    if (!event.isPrimary) {
      clear();
      return;
    }
    if (
      event.button !== 0 ||
      !(event.target as Element).closest(".lc-tabs, .lc-panels")
    )
      return;
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      captured: false,
    };
  };
  map.onpointermove = (event) => {
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX - drag.x;
    if (!drag.captured) {
      if (Math.abs(dx) < 9) return;
      if (Math.abs(event.clientY - drag.y) >= Math.abs(dx)) return clear();
      // A tap still reaches its original button. A drag ends on the map.
      map.setPointerCapture?.(event.pointerId);
      drag.captured = true;
    }
    map.style.setProperty(
      "--lc-shift",
      Math.max(-26, Math.min(26, dx * 0.38)) + "px",
    );
  };
  map.onpointercancel = (event) => {
    if (event.pointerId === drag?.id) clear();
  };
  map.onpointerup = (event) => {
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    clear();
    if (Math.abs(dx) < 32 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
    const direction = dx < 0 ? 1 : -1;
    const next = Number(map.dataset.active || 0) + direction;
    const tab = map.querySelector<HTMLButtonElement>(
      `.lc-tabs [data-stage="${next}"]`,
    );
    if (tab) tab.click();
    else
      map.dispatchEvent(
        new CustomEvent("chainboundary", { bubbles: true, detail: direction }),
      );
  };
}

if (
  typeof customElements !== "undefined" &&
  !customElements.get("lacquer-map")
) {
  customElements.define(
    "lacquer-map",
    class extends HTMLElement {
      connectedCallback() {
        bindStageSwipe(this);
        this.onclick = (event) => {
          const target = (event.target as Element).closest("button");
          if (!target) return;
          const stage = target.dataset.stage;
          if (stage !== undefined) {
            const value =
              this.dataset.active === stage && !target.closest(".lc-tabs")
                ? ""
                : stage;
            this.dataset.active = value;
            this.querySelectorAll<HTMLButtonElement>("[data-stage]").forEach(
              (b) =>
                b.setAttribute(
                  "aria-pressed",
                  String(
                    b.dataset.stage ===
                      (value || (b.closest(".lc-tabs") ? "0" : "")),
                  ),
                ),
            );
            this.querySelectorAll<HTMLElement>(".lc-panels section").forEach(
              (panel, i) => {
                panel.hidden = i !== Number(value);
              },
            );
            this.querySelector(".lc-panels")?.scrollTo?.(0, 0);
            this.querySelector(".lc-tools span")!.textContent = value
              ? descriptions[Number(value)]!
              : "选择环节，查看对应内容";
            return;
          }
          if (!target.hasAttribute("data-expand")) return;
          const open = this.closest<HTMLDialogElement>("dialog.lc-dialog");
          if (open) {
            open.close();
            return;
          }
          const modal = document.createElement("dialog");
          modal.className = "lc-dialog";
          modal.setAttribute("aria-label", "主营业务链路");
          const copy = this.cloneNode(true) as HTMLElement;
          copy.querySelector(".lc-brief")?.remove();
          if (target.closest(".lc-brief"))
            copy.querySelector(".lc-tools span")!.textContent =
              "雕漆文创 · 完整链路";
          copy.querySelector("[data-expand]")!.textContent = "关闭 ×";
          modal.append(copy);
          document.body.append(modal);
          modal.addEventListener("close", () => modal.remove(), { once: true });
          modal.addEventListener("keydown", (e) => e.stopPropagation());
          modal.showModal();
          activateMedia(copy);
          if (copy.dataset.active)
            copy
              .querySelectorAll(".lc-row")
              [Number(copy.dataset.active)]?.scrollIntoView({
                block: "start",
                behavior: "instant",
              });
          copy
            .querySelector<HTMLButtonElement>("[data-expand]")!
            .focus({ preventScroll: true });
        };
      }
    },
  );
}
