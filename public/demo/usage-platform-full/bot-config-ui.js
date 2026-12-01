// v3.5.180（执行手册 §2.8 / 步骤6）：机器人问答管理配置页（前端）。
//
// 契约：
//  1. 只维护**基础配置**：系统名称、系统链接、联系方式、启停状态、介绍卡冷却时长。
//     FAQ 与答案由服务端从使用手册同步生成，**不要求管理员逐条填写**。
//  2. 页面与「立即重新生成」按钮**仅管理员可见**；服务端同样鉴权（普通角色 403），
//     前端隐藏只是第一道门，拿不到 `GET /api/bot/config` 就完全不出现在页面上。
//  3. 「立即重新生成」**不阻塞页面**：点击后接口立即返回，页面轮询同步／生成／成功／失败状态。
//  4. 本文件只操作自己注入的 DOM（`#botConfigPanel` 与自己的 CSS），不触碰其它页面脚本与样式。
const BOT_ASSET_VERSION = '3.5.180'; // 与首页资源缓存键一致；集成阶段统一升版
const BOT_POLL_MS = 1500;
const BOT_POLL_TIMEOUT_MS = 30000;

function botEnsureStyles() {
  if (document.querySelector('link[data-bot-config-css]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `/bot-config.css?v=${BOT_ASSET_VERSION}`;
  link.dataset.botConfigCss = '1';
  document.head.append(link);
}

async function botRequest(path, {method = 'GET', body} = {}) {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: {...(body === undefined ? {} : {'content-type': 'application/json'}), 'x-requested-with': 'usage-dashboard'},
    ...(body === undefined ? {} : {body: typeof body === 'string' ? body : JSON.stringify(body)}),
  });
  let data = null;
  try { data = await response.json(); } catch { data = null; }
  if (!response.ok) {
    const error = new Error((data && data.error) || `请求失败（HTTP ${response.status}）`);
    error.status = response.status;
    throw error;
  }
  return data || {};
}

const botEsc = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
const botTime = value => {
  const at = Date.parse(value || '');
  return Number.isFinite(at) ? new Date(at).toLocaleString('zh-CN', {hour12: false}) : '—';
};

function botPanelMarkup() {
  return [
    '<button type="button" class="bot-config-fab" id="botConfigToggle" aria-expanded="false" aria-controls="botConfigCard">🤖 机器人问答</button>',
    '<section class="bot-config-card" id="botConfigCard" hidden aria-label="机器人问答配置">',
    '<header class="bot-config-head"><strong>机器人问答配置</strong><span id="botConfigSummary">正在读取…</span></header>',
    '<form id="botConfigForm" class="bot-config-form">',
    '<label>系统名称<input name="systemName" maxlength="60" required autocomplete="off"></label>',
    '<label>系统链接<input name="systemUrl" maxlength="300" required autocomplete="off" inputmode="url"></label>',
    '<label>联系方式（ERP）<input name="contactErp" maxlength="64" required autocomplete="off"></label>',
    '<label>启停状态<select name="enabled"><option value="true">启用（私聊与群聊 @ 都会回复）</option><option value="false">停用（只保留配置，不回复任何人）</option></select></label>',
    '<label>介绍卡冷却时长（小时）<input name="cooldownHours" type="number" min="1" max="168" step="1" required></label>',
    '<div class="bot-config-actions"><button type="submit" class="primary-btn">保存配置</button><button type="button" class="ghost-btn" id="botConfigRegenerate">立即重新生成</button><button type="button" class="ghost-btn" id="botConfigClose">关闭</button></div>',
    '<p class="bot-config-status" id="botConfigStatus" role="status"></p>',
    '</form>',
    '<dl class="bot-config-meta" id="botConfigMeta"></dl>',
    '<p class="bot-config-note">FAQ 与答案由平台自动从指定使用手册同步生成，不需要逐条填写；同步失败会继续使用最近一次成功的版本并通知平台负责人，线上 FAQ 不会被清空。</p>',
    '</section>',
  ].join('');
}

function botMetaRows(state) {
  const faq = state.faq || {};
  const manual = state.manual;
  const sync = state.lastSync || {};
  const run = state.run || {};
  const rows = [
    ['固定 FAQ', `${faq.count || 0} 条${faq.generatedAt ? ` · 生成于 ${botTime(faq.generatedAt)}` : ''}`],
    ['使用手册', manual ? `第 ${manual.version || 1} 版 · 最后同步 ${botTime(manual.syncedAt)}` : '还没有成功同步过'],
    ['最近一次同步', sync.at ? `${sync.ok ? '成功' : '失败'} · ${botTime(sync.at)}${sync.ok ? '' : ` · ${botEsc(sync.error || '')}`}` : '尚无记录'],
    ['服务凭据', state.credentialKey ? `已引用 ${botEsc(state.credentialKey)} 键（值不落库、不入日志）` : '未配置（同步会安全失败并保留上一版）'],
  ];
  if (run.running) rows.push(['当前任务', run.stage === 'generate' ? '正在生成固定 FAQ…' : '正在同步使用手册…']);
  return rows.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
}

function botInitialize() {
  const panel = document.getElementById('botConfigPanel');
  if (!panel) return;
  botEnsureStyles();
  panel.innerHTML = botPanelMarkup();
  const toggle = panel.querySelector('#botConfigToggle');
  const card = panel.querySelector('#botConfigCard');
  const form = panel.querySelector('#botConfigForm');
  const status = panel.querySelector('#botConfigStatus');
  const meta = panel.querySelector('#botConfigMeta');
  const summary = panel.querySelector('#botConfigSummary');
  let state = null;
  // 先整块藏起来：只有服务端确认是管理员会话后才显示入口，普通用户看不到任何一闪而过的痕迹。
  panel.hidden = true;
  toggle.hidden = true;

  const setStatus = text => { status.textContent = text || ''; };
  const openCard = open => {
    card.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  };

  function render(next) {
    state = next;
    const config = next.config || {};
    if (document.activeElement !== form.elements.systemName) form.elements.systemName.value = config.systemName || '';
    if (document.activeElement !== form.elements.systemUrl) form.elements.systemUrl.value = config.systemUrl || '';
    if (document.activeElement !== form.elements.contactErp) form.elements.contactErp.value = config.contactErp || '';
    if (document.activeElement !== form.elements.cooldownHours) form.elements.cooldownHours.value = config.cooldownHours ?? '';
    form.elements.enabled.value = config.enabled === false ? 'false' : 'true';
    const faq = next.faq || {};
    summary.textContent = `${config.enabled === false ? '已停用' : '已启用'} · FAQ ${faq.count || 0} 条`;
    meta.innerHTML = botMetaRows(next);
  }

  async function refresh() {
    const next = await botRequest('/api/bot/config');
    render(next);
    panel.hidden = false;
    toggle.hidden = false;
    return next;
  }

  // 轮询后台同步／生成状态：接口立即返回，页面在这里只更新文字，不阻塞任何操作。
  async function pollUntilSettled() {
    const deadline = Date.now() + BOT_POLL_TIMEOUT_MS;
    while (Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, BOT_POLL_MS));
      const next = await refresh();
      const run = next.run || {};
      if (run.running === false) {
        setStatus(run.ok ? `重新生成成功：当前 FAQ ${next.faq?.count || 0} 条，手册第 ${next.manual?.version || 1} 版。` : `重新生成失败：${run.error || '未知原因'}；线上继续使用最近一次成功的版本。`);
        return;
      }
      setStatus(run.stage === 'generate' ? '正在生成固定 FAQ…' : '正在同步使用手册…');
    }
    setStatus('任务仍在后台执行，稍后重新打开本面板即可看到最新状态。');
  }

  toggle.onclick = () => openCard(card.hidden);
  panel.querySelector('#botConfigClose').onclick = () => openCard(false);
  panel.querySelector('#botConfigRegenerate').onclick = async () => {
    setStatus('正在同步使用手册…');
    try {
      await botRequest('/api/bot/faq/regenerate', {method: 'POST', body: '{}'});
      await pollUntilSettled();
    } catch (error) { setStatus(`重新生成失败：${error.message}`); }
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('[type=submit]');
    button.disabled = true;
    setStatus('正在保存…');
    try {
      await botRequest('/api/bot/config', {method: 'POST', body: {
        systemName: form.elements.systemName.value,
        systemUrl: form.elements.systemUrl.value,
        contactErp: form.elements.contactErp.value,
        enabled: form.elements.enabled.value === 'true',
        cooldownHours: Number(form.elements.cooldownHours.value),
      }});
      await refresh();
      setStatus('配置已保存。');
    } catch (error) { setStatus(`保存失败：${error.message}`); } finally { button.disabled = false; }
  };

  // 只有管理员能读到配置；普通角色 / 未登录一律 403 —— 这时整个面板都不出现。
  refresh().catch(() => { panel.hidden = true; });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', botInitialize, {once: true});
else botInitialize();






