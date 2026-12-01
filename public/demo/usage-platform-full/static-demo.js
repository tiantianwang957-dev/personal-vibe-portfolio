(() => {
  const nativeFetch = window.fetch.bind(window);
  const fixtureBase = new URL('./fixtures/', window.location.href);
  const demoAccounts = {
    'demo.owner': { label: '平台负责人', role: 'admin', adminLevel: 'owner' },
    'demo.region': { label: '区域负责人', role: 'viewer', adminLevel: null },
    'demo.product': { label: '产品指标负责人', role: 'viewer', adminLevel: null },
    'demo.business': { label: '业务指标负责人', role: 'viewer', adminLevel: null },
    'demo.multi': { label: '产品＋业务多角色', role: 'viewer', adminLevel: null },
  };

  const fixtureFor = (path) => {
    if (path.startsWith('/api/catalog')) return 'catalog.json';
    if (path === '/api/session') return 'session.json';
    if (path.startsWith('/api/workflow/ui-settings/overview')) return 'overview-settings.json';
    if (path.startsWith('/api/workflow/config/people')) return 'people.json';
    if (path.startsWith('/api/batches')) return 'batches.json';
    if (path.startsWith('/api/workflow/automation/recipient-candidates')) return 'recipient-candidates.json';
    if (path.startsWith('/api/workflow/automation/latest-data')) return 'latest-data.json';
    if (path.startsWith('/api/workflow/automation')) return 'automation.json';
    if (path.startsWith('/api/workflow/tracking/options')) return 'tracking-options.json';
    if (path.startsWith('/api/workflow/tracking/metric')) return 'tracking-metric.json';
    if (path.startsWith('/api/workflow/tracking/object')) return 'tracking-object.json';
    if (path.startsWith('/api/workflow/plans/board')) return 'plans-board.json';
    if (path.startsWith('/api/workflow/workbench')) return 'workbench.json';
    if (path.startsWith('/api/workflow/ui-settings/reminders/preview')) return 'reminder-preview.json';
    if (path.startsWith('/api/workflow/ui-settings/reminders')) return 'reminders.json';
    if (path.startsWith('/api/workflow/config/audit')) return 'config-audit.json';
    if (path.startsWith('/api/usage/summary')) return 'usage-summary.json';
    if (path.startsWith('/api/issues')) return 'issues.json';
    if (path.startsWith('/api/role-applications')) return 'role-applications.json';
    if (path.startsWith('/api/admin/access')) return 'admin-access.json';
    if (path.startsWith('/api/admin/audit')) return 'admin-audit.json';
    if (path.startsWith('/api/admin/calendar')) return 'calendar.json';
    return null;
  };

  const jsonResponse = (data, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });

  const readFixture = async (name) => {
    const response = await nativeFetch(new URL(name, fixtureBase));
    if (!response.ok) throw new Error(`演示数据读取失败：${name}`);
    return response.json();
  };

  const currentErp = () => localStorage.getItem('offline-demo-erp') || 'demo.owner';
  const viewerSession = () => ({ loggedIn: true, erp: currentErp() });
  const roleSession = async () => {
    const base = await readFixture('session.json');
    const erp = currentErp();
    const account = demoAccounts[erp] || demoAccounts['demo.owner'];
    if (account.role === 'admin') return { ...base, erp, recipient: erp };
    const roles = {
      product: erp === 'demo.product' || erp === 'demo.multi',
      business: erp === 'demo.business' || erp === 'demo.multi',
      region: erp === 'demo.region',
    };
    return {
      ...base,
      erp,
      recipient: erp,
      role: 'viewer',
      adminLevel: null,
      adminEligible: false,
      isPlatformOwnerErp: false,
      roles,
      capabilities: { permissions: base.capabilities.permissions },
      menu: {
        overview: true,
        detail: true,
        workflow: true,
        diagnosis: true,
        people: true,
        peopleProduct: roles.product,
        peopleRequester: roles.business,
        peopleRegion: roles.region,
        peopleAudit: false,
        metricAudit: false,
        issues: true,
        usage: false,
        push: true,
        manualPushTypes: [],
        regionResponsible: roles.region,
      },
    };
  };

  window.fetch = async (input, options = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url, window.location.href);
    if (!url.pathname.startsWith('/api/')) return nativeFetch(input, options);
    const path = `${url.pathname}${url.search}`;
    const method = String(options.method || 'GET').toUpperCase();

    if (url.pathname === '/api/viewer/session') return jsonResponse(viewerSession());
    if (url.pathname === '/api/viewer/login') {
      const body = JSON.parse(options.body || '{}');
      const erp = demoAccounts[body.erp] ? body.erp : 'demo.owner';
      localStorage.setItem('offline-demo-erp', erp);
      return jsonResponse({ ok: true, erp, autoAdmin: erp === 'demo.owner' });
    }
    if (url.pathname === '/api/viewer/logout' || url.pathname === '/api/admin/logout') {
      localStorage.removeItem('offline-demo-erp');
      return jsonResponse({ ok: true });
    }
    if (url.pathname === '/api/session') return jsonResponse(await roleSession());
    if (url.pathname === '/api/usage/events') return jsonResponse({ ok: true });

    const fixture = fixtureFor(path);
    if (method === 'GET' && fixture) return jsonResponse(await readFixture(fixture));

    if (method !== 'GET') {
      return jsonResponse({
        ok: true,
        revision: Date.now(),
        note: '演示操作已在当前浏览器中模拟完成，不会写入真实系统或发送消息。',
        message: '演示操作已完成（仅本地模拟）。',
      });
    }

    return jsonResponse({
      revision: 1,
      data: {},
      items: [],
      rows: [],
      batches: [],
      total: 0,
      note: '该区域为脱敏演示数据。',
    });
  };

  document.addEventListener('DOMContentLoaded', () => {
    const banner = document.createElement('div');
    banner.className = 'public-demo-banner';
    banner.innerHTML = '<strong>公开脱敏演示</strong><span>保留完整平台结构与核心交互；所有身份、区域和业务数据均为虚构，操作不会发送真实消息。</span>';
    document.body.prepend(banner);
  });
})();
