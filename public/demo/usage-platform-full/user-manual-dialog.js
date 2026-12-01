(() => {
  'use strict';
  const openButton = document.getElementById('openUserManual');
  const dialog = document.getElementById('userManualDialog');
  const body = document.getElementById('userManualBody');
  const loading = document.getElementById('userManualLoading');
  const status = document.getElementById('userManualStatus');
  const retry = document.getElementById('userManualRetry');
  const closeButton = document.getElementById('closeUserManual');
  const standalone = document.getElementById('userManualStandalone');
  let frame = null, state = 'idle', loadTimer, backdropPointer = false;

  function failed(message) {
    clearTimeout(loadTimer);
    state = 'error';
    body.setAttribute('aria-busy', 'false');
    status.textContent = message;
    retry.hidden = false;
    loading.hidden = false;
  }
  function monitorLoad() {
    clearTimeout(loadTimer);
    loadTimer = setTimeout(() => {
      if (state === 'loading') failed('手册加载较慢，请重试，或点击“新窗口打开”。如登录已过期，请刷新平台后再试。');
    }, 15000);
  }
  function loadManual() {
    clearTimeout(loadTimer);
    if (frame) frame.remove();
    state = 'loading';
    body.setAttribute('aria-busy', 'true');
    status.textContent = '正在加载使用手册…';
    retry.hidden = true;
    loading.hidden = false;
    const current = document.createElement('iframe');
    frame = current;
    current.id = 'userManualFrame';
    current.title = '汽车系统使用率数据平台用户使用手册 v3.5.90';
    current.referrerPolicy = 'same-origin';
    current.addEventListener('error', () => {
      if (frame === current) failed('暂时无法加载手册，请重试或在新窗口打开。');
    });
    current.addEventListener('load', () => {
      if (frame !== current) return;
      try {
        const doc = current.contentDocument;
        // 章节数随每次版本更新只增不减：这里只校验「手册已完整加载」（至少 10 章）。
        // 不能用等值断言——每新增一章都会让对话框把正常手册误判为加载失败。
        if (!doc?.getElementById('manual') || doc.querySelectorAll('.chapter').length < 10) {
          failed('手册未能正常打开。请重试；如登录已过期，请刷新平台后再试。');
          return;
        }
        clearTimeout(loadTimer);
        state = 'ready';
        loading.hidden = true;
        body.setAttribute('aria-busy', 'false');
        // Capture before the reader's Escape handler: dismiss its menu/search first.
        doc.addEventListener('keydown', event => {
          if (event.key !== 'Escape' || !dialog.open) return;
          const readerPanelOpen = doc.body.classList.contains('nav-open') || !doc.getElementById('search-panel').hidden;
          if (readerPanelOpen) { event.preventDefault(); return; }
          event.preventDefault();
          dialog.close();
        }, true);
      } catch {
        failed('当前登录状态无法读取手册，请在新窗口打开，或刷新平台后重试。');
      }
    });
    // Same-origin, trusted static HTML. No business API or configuration is accessed.
    current.src = standalone.getAttribute('href');
    body.prepend(current);
    monitorLoad();
  }
  openButton.addEventListener('click', () => {
    if (dialog.open) return;
    dialog.showModal();
    document.documentElement.classList.add('user-manual-open');
    openButton.setAttribute('aria-expanded', 'true');
    closeButton.focus({ preventScroll: true });
    if (state === 'idle') loadManual();
    else if (state === 'loading') monitorLoad();
  });
  closeButton.addEventListener('click', () => dialog.close());
  retry.addEventListener('click', loadManual);
  const outside = event => {
    const rect = dialog.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
  };
  dialog.addEventListener('pointerdown', event => { backdropPointer = event.target === dialog && outside(event); });
  dialog.addEventListener('click', event => {
    if (backdropPointer && event.target === dialog && outside(event)) dialog.close();
    backdropPointer = false;
  });
  dialog.addEventListener('close', () => {
    clearTimeout(loadTimer);
    document.documentElement.classList.remove('user-manual-open');
    openButton.setAttribute('aria-expanded', 'false');
    openButton.focus({ preventScroll: true });
    // Keep the frame alive: reading position/search/checklist survive reopening this tab.
  });
})();




