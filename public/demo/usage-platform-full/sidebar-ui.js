// v3.5.97（执行手册 §2.4）左侧导航收起／展开。
//
// 契约：
//   · 默认**展开**（首屏即展开，不等会话）。
//   · 收起后只显示图标，主内容区由 .app 网格自动扩宽（82px + minmax(0,1fr)），不覆盖正文；
//     收起的视觉规格与 styles.css 里 ≤1120px 的图标栏一致，但由用户显式触发。
//   · 偏好**按 ERP** 存 localStorage（键 `usage:sidebar-collapsed:<erp>`）；
//     未登录（无 ERP）时既不读取也不写入任何键 —— 因此不会把上一位用户的选择应用给下一位。
//   · 手机窄屏（≤700px）沿用 styles.css 的横向导航：收起规则用 @media(min-width:701px)
//     限定作用域（见 role-ui.css），这里不做任何与视口相关的判断。
//
// 本文件只依赖 `$` / `document` / `pushSession`（未就绪时为 undefined，安全降级），
// 因此可以在 jsdom 里单独装载做行为测试（test/sidebar-collapse-v3597.test.js）。
const SIDEBAR_KEY_PREFIX = 'usage:sidebar-collapsed:';

function sidebarPreferenceKey(erp) {
  const value = String(erp || '').trim().toLowerCase();
  return value ? SIDEBAR_KEY_PREFIX + value : '';
}

function readSidebarCollapsed(erp) {
  const key = sidebarPreferenceKey(erp);
  if (!key) return false; // 未登录：一律默认展开，不读任何键
  try { return localStorage.getItem(key) === '1'; } catch { return false; } // 隐私模式等读失败也回落默认展开
}

function writeSidebarCollapsed(erp, collapsed) {
  const key = sidebarPreferenceKey(erp);
  if (!key) return; // 未登录：不写任何键
  try { localStorage.setItem(key, collapsed ? '1' : '0'); } catch { /* 写不进去不影响本次收起 */ }
}

function applySidebarCollapsed(collapsed) {
  const next = collapsed === true;
  document.body.dataset.sidebar = next ? 'collapsed' : 'expanded';
  const button = $('#sidebarToggle');
  if (!button) return;
  const label = next ? '展开侧栏' : '收起侧栏';
  button.setAttribute('aria-expanded', String(!next)); // 无障碍：展开态=true
  button.setAttribute('aria-label', label);
  button.setAttribute('title', label);
  const text = button.querySelector('.sidebar-toggle-text');
  if (text) text.textContent = label;
  const icon = button.querySelector('.sidebar-toggle-icon');
  if (icon) icon.textContent = next ? '»' : '«';
}

function initializeSidebarToggle() {
  const button = $('#sidebarToggle');
  if (!button) return null;
  button.onclick = () => {
    const collapsed = document.body.dataset.sidebar !== 'collapsed';
    applySidebarCollapsed(collapsed);
    writeSidebarCollapsed(typeof pushSession !== 'undefined' ? pushSession?.erp : '', collapsed);
  };
  applySidebarCollapsed(false); // 首屏默认展开；会话到达后由 applySession 按该 ERP 的偏好恢复
  return button;
}

initializeSidebarToggle();
