/* 负责人「可搜索 + 多选」选择器（手动推送与自动推送共用同一份实现）。
 *
 * v3.5.53（步骤 11）建立；**v3.5.81（执行手册 §八）改为宽大弹窗多选器**：
 *   1. 表单里只留紧凑入口 —— 字段标题、已选人数、已选 ERP 轻量标签、「选择负责人」；
 *   2. 点开是**居中宽弹窗**（`min(760px, calc(100vw - 32px))`、最高约 75vh），列表内部滚动，
 *      弹窗用 `position:fixed` 且挂到 body 上，**不撑高、不推动**自动推送 Tab 页面；
 *   3. 弹窗顶部有标题、说明、搜索框与「已选 N 位」+ 已选标签；搜索只过滤**已加载**的本地名单；
 *   4. 每个负责人一行，复选框与文字同一行，显示 ERP、关联指标数、审核人／免审，整行可点击；
 *   5. 底部固定「取消」与「确认选择」：取消丢弃弹窗内未确认的改动，确认一次性写回表单；
 *   6. 勾选 / 搜索 / 滚动 / 鼠标移动 / 打开弹窗**都不发后端请求**，也不会自动触发预览；
 *   7. Esc、取消、遮罩点击都能关闭，并把焦点还给触发按钮；关闭后页面滚动位置不变。
 *
 * 硬约束（沿用 v3.5.53）：
 *   · 鼠标移动 / 悬停 / 聚焦 / 展开 —— 一律不发后端请求；
 *   · 只有首次进入、切换卡片类型、人员配置更新、用户点「刷新」才重新读取负责人；
 *   · 重渲染不得清空已选负责人（选择集合由调用方持有，渲染只读它）；
 *   · 业务负责人与产品负责人共用**同一个组件、同一套样式**，不复制第二份实现。
 */
(function installOwnerMultiSelect() {
  if (globalThis.OwnerMultiSelect) return;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const count = entry => Array.isArray(entry?.metricIds) ? entry.metricIds.length : 0;
  // 选项文案：ERP · N 个关联指标 · 审核人 xxx／免审（未配置审核人）。
  const optionLabel = entry => `${esc(entry.erp)} · ${count(entry)} 个关联指标${entry.reviewer ? ` · 审核人 ${esc(entry.reviewer)}` : ' · 免审（未配置审核人）'}`;
  // 步骤 14.5（需求 14）：选项文案在窄屏会省略号截断，用 title 提供完整的**纯文本**版本。
  // optionLabel 返回的是 HTML（带转义实体），不能直接塞进 title 属性，所以单独出一条纯文案。
  const optionTitle = entry => `${entry.erp} · ${count(entry)} 个关联指标${entry.reviewer ? ` · 审核人 ${entry.reviewer}` : ' · 免审（未配置审核人）'}`;
  const tagsHtml = (set, { modal = false } = {}) => [...set].map(erp => `<span class="owner-tag">${esc(erp)}<button type="button" class="owner-tag-x" data-owner-remove="${esc(erp)}"${modal ? ' data-owner-remove-scope="modal"' : ''} aria-label="移除 ${esc(erp)}">×</button></span>`).join('');
  const optionRow = (entry, set, labelOf) => `<label class="owner-option"><input type="checkbox" data-owner-option value="${esc(entry.erp)}" ${set.has(entry.erp) ? 'checked' : ''}><span title="${esc(optionTitle(entry))}">${labelOf(entry)}</span></label>`;

  function markup({ id = '', rows = [], selected, placeholder = '请选择负责人', note = '', labelOf = optionLabel } = {}) {
    const set = new Set([...(selected || [])]);
    const list = rows.length
      ? rows.map(entry => optionRow(entry, set, labelOf)).join('')
      : `<em class="owner-empty">没有可选的负责人：请先在人员配置里给负责人关联当前周期适用的启用指标。</em>`;
    const placeholderHtml = `<span class="owner-placeholder">${esc(placeholder)}</span>`;
    return `<div class="owner-select"${id ? ` id="${esc(id)}"` : ''} data-owner-select data-owner-count="${set.size}">`
      + `<button type="button" class="owner-select-trigger" data-owner-toggle aria-expanded="false">`
      + `<span class="owner-tags" data-owner-tags>${tagsHtml(set) || placeholderHtml}</span>`
      + `<span class="owner-select-cta" data-owner-cta>选择负责人</span>`
      + `<span class="owner-count" data-owner-trigger-count>已选 ${set.size} 位</span>`
      + `<span class="owner-caret" aria-hidden="true">▾</span></button>`
      + `<div class="owner-modal-mask" data-owner-mask hidden></div>`
      + `<dialog class="owner-select-panel owner-modal" data-owner-panel hidden role="dialog" aria-modal="true" aria-label="选择负责人">`
      + `<div class="owner-modal-head"><h3>选择负责人</h3><p class="owner-modal-desc">勾选要接收本次推送的负责人；搜索只在已经读到的名单里过滤，不会重新请求后端。</p>`
      + `<div class="owner-modal-selected"><span class="owner-modal-count">已选 <b data-owner-modal-count>${set.size}</b> 位</span><span class="owner-tags" data-owner-modal-tags>${tagsHtml(set, { modal: true }) || '<span class="owner-placeholder">尚未选择负责人</span>'}</span></div>`
      + `<div class="owner-select-head"><input type="search" class="control" data-owner-search placeholder="按 ERP 搜索" autocomplete="off" maxlength="64"><button type="button" class="ghost-btn" data-owner-refresh>刷新</button></div></div>`
      + `<div class="owner-select-list" data-owner-list>${list}</div>`
      + `<div class="owner-modal-foot"><small class="owner-select-note">${note}</small>`
      + `<div class="owner-modal-actions"><button type="button" class="ghost-btn" data-owner-cancel>取消</button><button type="button" class="primary-btn" data-owner-confirm>确认选择</button></div></div>`
      + `</dialog></div>`;
  }

  // 挂载交互。selected 是调用方持有的 Set：只有「确认选择」或移除入口标签才写它，
  // 弹窗内部的勾选先进草稿（draft），取消时整份丢弃。
  function mount(root, { selected, onChange, onRefresh } = {}) {
    if (!root) return null;
    const set = selected instanceof Set ? selected : new Set(selected || []);
    const trigger = root.querySelector('[data-owner-toggle]');
    const panel = root.querySelector('[data-owner-panel]');
    const mask = root.querySelector('[data-owner-mask]');
    const search = root.querySelector('[data-owner-search]');
    const list = root.querySelector('[data-owner-list]');
    const tagsHost = root.querySelector('[data-owner-tags]');
    const modalTagsHost = root.querySelector('[data-owner-modal-tags]');
    const modalCount = root.querySelector('[data-owner-modal-count]');
    const triggerCount = root.querySelector('[data-owner-trigger-count]');
    const placeholder = root.dataset.ownerPlaceholder || '请选择负责人';
    let draft = new Set(set),disposed=false;
    const boxes = () => (list ? [...list.querySelectorAll('[data-owner-option]')] : []);
    const selectedTags = (host, current) => {
      const html = tagsHtml(current, { modal: host === modalTagsHost });
      if (!host) return;
      host.innerHTML = html || (host === modalTagsHost ? '<span class="owner-placeholder">尚未选择负责人</span>' : `<span class="owner-placeholder">${esc(placeholder)}</span>`);
    };
    // 只重画标签与计数：草稿变化时同步弹窗顶部与表单入口，不重建复选框（不丢搜索词与焦点）。
    const sync = () => {
      selectedTags(tagsHost, set);
      selectedTags(modalTagsHost, draft);
      if (modalCount) modalCount.textContent = String(draft.size);
      if (triggerCount) triggerCount.textContent = `已选 ${set.size} 位`;
      root.dataset.ownerCount = String(set.size);
      for (const box of boxes()) box.checked = draft.has(box.value);
    };
    // 本地过滤：只读已经取到的目录，不发请求。
    const filter = () => {
      const query = String(search?.value || '').trim().toLowerCase();
      for (const box of boxes()) {
        const row = box.closest('.owner-option');
        if (row) row.hidden = Boolean(query) && !String(box.value).toLowerCase().includes(query);
      }
    };
    const openModal = () => {
      if(disposed)return;
      draft = new Set(set);
      sync(); filter();
      if (panel && panel.parentNode !== document.body) document.body.appendChild(panel);
      if(panel)panel.hidden=false;
      if (mask) mask.hidden = false;
      trigger?.setAttribute('aria-expanded', 'true');
      document.body?.classList?.add('owner-modal-open');
      // 弹窗脱离文档流（fixed + 挂到 body），不撑高、不推动所在页面。
      // 使用浏览器原生 modal top-layer，避免嵌套编辑弹窗里出现“看得见但点不了”。
      if(panel&&!panel.open){try{panel.showModal();}catch{panel.setAttribute('open','');}}
      if(mask)mask.hidden=true;
      search?.focus?.();
    };
    // 取消 = 丢弃本次弹窗内的未确认改动（勾选与标签移除都不写回调用方）。
    const closeModal = ({ restoreFocus = true, apply = false } = {}) => {
      if (apply) {
        set.clear();
        for (const erp of draft) set.add(erp);
      }
      draft = new Set(set);
      sync();
      if(panel?.open)try{panel.close();}catch{panel.removeAttribute('open');}
      if(panel)panel.hidden=true;
      if (mask) mask.hidden = true;
      trigger?.setAttribute('aria-expanded', 'false');
      document.body?.classList?.remove('owner-modal-open');
      if (search) search.value = '';
      filter();
      if (restoreFocus) trigger?.focus?.();
    };
    const dispose=()=>{
      if(disposed)return;disposed=true;closeModal({restoreFocus:false});
      for(const node of [mask,panel])if(node&&node.parentNode===document.body)node.remove();
    };
    // 入口区里的「移除标签」是独立按钮：点它不能当成点入口开关（嵌套按钮在浏览器里会被提升，
    // 这里再做一次防御，避免不同解析结果下误开／误关弹窗）。
    trigger?.addEventListener('click', event => {
      if (event.target?.closest?.('[data-owner-remove]')) return;
      if (!panel?.open) openModal(); else closeModal();
    });
    // 输入搜索词只在本地过滤；聚焦、悬停、展开都不发请求。
    search?.addEventListener('input', filter);
    list?.addEventListener('change', event => {
      const box = event.target.closest('[data-owner-option]');
      if (!box) return;
      if (box.checked) draft.add(box.value); else draft.delete(box.value);
      sync();
    });
    // 入口标签的移除是**立即生效**的（调用方立刻看到新选择），并同步到弹窗勾选状态。
    root.addEventListener('click', event => {
      const remove = event.target.closest('[data-owner-remove]');
      if (!remove || remove.dataset.ownerRemoveScope === 'modal') return;
      event.preventDefault(); event.stopPropagation();
      set.delete(remove.dataset.ownerRemove); draft.delete(remove.dataset.ownerRemove);
      sync(); onChange?.(set);
    });
    // 弹窗内的标签移除只改草稿：点「取消」可以整份丢弃。
    panel?.addEventListener('click', event => {
      const remove = event.target.closest('[data-owner-remove]');
      if (remove) { event.preventDefault(); event.stopPropagation(); draft.delete(remove.dataset.ownerRemove); sync(); return; }
      if (event.target.closest('[data-owner-cancel]')) { event.preventDefault(); closeModal(); return; }
      if (event.target.closest('[data-owner-confirm]')) { event.preventDefault(); closeModal({ apply: true }); onChange?.(set); return; }
    });
    mask?.addEventListener('click', event => { event.preventDefault(); closeModal(); });
    // Esc 关闭并恢复焦点；只在弹窗打开时响应。
    (typeof document !== 'undefined' ? document : root).addEventListener('keydown', event => {
      if (event.key === 'Escape' && panel?.open) { event.preventDefault?.(); closeModal(); }
    });
    // 只有显式点击「刷新」才允许重新读取负责人目录（按钮只有一个，监听只绑一次）。
    panel?.querySelector('[data-owner-refresh]')?.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); onRefresh?.(); });
    sync();
    return { set, sync, filter, open: openModal, close: () => closeModal({ restoreFocus: false }), dispose, isOpen: () => Boolean(panel?.open) };
  }

  globalThis.OwnerMultiSelect = { markup, mount, optionLabel };
})();
