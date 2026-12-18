const supportEsc=value=>String(value??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
document.querySelectorAll('[data-close-support]').forEach(button=>button.onclick=()=>button.closest('dialog').close());
const statusLabels={open:'未解决',resolved:'已解决'};
/* ---------- 问题反馈：所在页面／功能识别 ---------- */
const issueViewNames={overview:'运营总览',ranking:'详细信息',diagnosis:'指标管理',push:'京ME推送管理',workflow:'数据与行动'};
const issueDmDefault='demo.owner';
let issueContactErp=issueDmDefault;
function issueActiveView(){
 const button=$('.nav button.active');
 const view=button&&button.dataset?button.dataset.view:'';
 const span=button&&button.querySelector('span');
 return {view:view||'overview',name:(span&&span.textContent.trim())||issueViewNames[view]||'运营总览'};
}
function issueActiveSubTab(view){
 const host=$('#view-'+view);
 if(!host)return '';
 const nodes=[...host.querySelectorAll('.subtabs button,.metric-tabs button,.tabs button,[data-wf-tab],[data-wf-subtab],[data-diag-tab],[data-push-tab]')];
 const hit=nodes.find(node=>node.classList.contains('active')||node.getAttribute('aria-selected')==='true'||node.getAttribute('aria-pressed')==='true');
 return hit?(hit.textContent||'').trim():'';
}
function issuePageLabel(){
 const current=issueActiveView(),sub=issueActiveSubTab(current.view);
 return sub&&sub!==current.name&&!current.name.includes(sub)?current.name+' › '+sub:current.name;
}
function issueRefreshPageField(){
 const field=$('#issuePageLabel');
 if(!field)return;
 const label=issuePageLabel();
 field.value=label;
 const options=$('#issuePageOptions');
 if(options)options.innerHTML=[...new Set([...Object.values(issueViewNames),label])].map(name=>`<option value="${supportEsc(name)}"></option>`).join('');
 const hint=$('#issuePageHint');
 if(hint)hint.textContent=`已自动识别为「${label}」，如与实际不符可直接修改。`;
}
/* ---------- 问题反馈：唤起京ME桌面客户端私聊 ---------- */
function issueCopyText(text){
 try{if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(text);}catch(error){void error;}
 try{const input=document.createElement('textarea');input.value=text;input.style.position='fixed';input.style.opacity='0';document.body.appendChild(input);input.select();document.execCommand('copy');input.remove();}catch(error){void error;}
 return Promise.resolve();
}
const issueJmeAppId='ee';
function issueJmeChatLink(erp){
 const pin=String(erp||'').trim().replace(/@.*$/,'');
 if(!pin)return '';
 const params={app:issueJmeAppId,pin:pin,sessionType:1};
 return '#'+encodeURIComponent(JSON.stringify(params))+'&paramType=1';
}
function issueJmeBridge(){
 const list=[window.jsBridge,window.$jmeBridge,window.JMessageBridge,window.joyme&&window.joyme.jsBridge,window.$jme&&window.$jme.jsBridge];
 return list.find(item=>item&&typeof item.openDeeplink==='function')||null;
}
function issueJmeDmAnchor(){return document.getElementById('issueDmOwner');}
function issueJmeRefreshDmLink(){
 const node=issueJmeDmAnchor();
 if(!node)return '';
 const link=issueJmeChatLink(issueContactErp);
 if(link)node.setAttribute('href',link);
 node.textContent=`在京ME里私聊负责人（${issueContactErp}）`;
 node.title=`点击直接唤起京ME桌面客户端并打开与 ${issueContactErp} 的私聊`;
 return link;
}
/* 真实 <a href="#"> 的默认跳转才是浏览器认可的“用户手势”。
   旧实现用 anchor.dispatchEvent(new MouseEvent('click')) 合成点击，isTrusted=false，
   Chrome 会以“需要用户手势”为由静默拦截外部协议，这就是点了没弹窗的原因。
   只有在京ME内嵌网页（存在原生桥）或 iframe 嵌入时才拦截默认行为，改用桥或新窗口。 */
function issueOpenJmeChat(event,erp){
 const target=String(erp||'').trim().replace(/@.*$/,'');
 if(!target)return false;
 const link=issueJmeChatLink(target);
 if(!link)return false;
 issueCopyText(target);
 const bridge=issueJmeBridge();
 if(bridge){
  if(event&&event.preventDefault)event.preventDefault();
  try{bridge.openDeeplink({deeplink:link});}catch(error){void error;}
  return true;
 }
 if(window.self!==window.top){
  if(event&&event.preventDefault)event.preventDefault();
  try{
   const opener=window.open(link,'_blank');
   if(opener)setTimeout(()=>{try{if(!opener.closed&&opener.location.href==='about:blank')opener.close();}catch(error){void error;}},2500);
  }catch(error){void error;}
  return true;
 }
 return true;
}
function issueRenderShots(){
 const input=document.querySelector('#issueFeedbackForm [name=screenshots]'),box=$('#issueShotPreview');
 if(!box)return;
 const files=input?[...input.files]:[];
 box.innerHTML=files.map(file=>`<span class="shot${file.size>5*1024*1024?' over':''}">${supportEsc(file.name)} · ${(file.size/1024/1024).toFixed(2)}MB</span>`).join('');
 const status=$('#issueFeedbackStatus');
 if(files.length>3)status.textContent='最多3张截图，请先移除多余的图片。';
 else if(files.some(file=>file.size>5*1024*1024))status.textContent='单张截图不能超过5MB，请压缩后重试。';
}
async function loadIssues(){
 const state=await api('/api/issues'),host=$('#issueFeedbackHistory');
 if(state.contactErp)issueContactErp=String(state.contactErp);
 issueJmeRefreshDmLink();
 host.innerHTML=`<h4>${state.owner?'全部问题反馈':'我的问题反馈'}</h4>`+(state.items.length?state.items.map(item=>`<article class="audit-entry"><header><b>${supportEsc(statusLabels[item.status]||item.status)}</b><span>${supportEsc(item.erp)} · ${supportEsc(new Date(item.createdAt).toLocaleString('zh-CN'))}</span></header><p>${supportEsc(item.description)}</p>${item.contact?`<p>补充：${supportEsc(item.contact)}</p>`:''}<small><span class="issue-card-page">所在页面：${supportEsc(item.pageLabel||item.page||'未记录')}</span> · 截图 ${item.attachments.length} 张${item.attachments.some(a=>a.cleaned)?'（已按规则清理）':''}</small><div class="issue-images">${item.attachments.map(a=>a.cleaned?'<span>截图已清理</span>':`<img src="${supportEsc(a.data)}" draggable="false" alt="${supportEsc(a.name)}">`).join('')}</div><footer>${state.owner?`<button type="button" class="ghost-btn" data-issue-status="${item.status==='resolved'?'open':'resolved'}" data-issue-id="${item.id}">${item.status==='resolved'?'标记未解决':'标记已解决'}</button>`:item.status==='resolved'?`<button type="button" class="ghost-btn" data-issue-reopen="${item.id}">仍未解决／重新反馈</button>`:''}</footer></article>`).join(''):'<div class="empty">暂无反馈记录。</div>');
 host.onclick=async event=>{const button=event.target.closest('button');if(!button)return;button.disabled=true;try{if(button.dataset.issueStatus)await api('/api/issues/status',{method:'POST',body:JSON.stringify({id:button.dataset.issueId,status:button.dataset.issueStatus})});if(button.dataset.issueReopen)await api('/api/issues/reopen',{method:'POST',body:JSON.stringify({id:button.dataset.issueReopen})});await loadIssues();}catch(error){$('#issueFeedbackStatus').textContent=error.message;}finally{button.disabled=false;}};
}
$('#openIssueFeedback').onclick=async()=>{issueJmeRefreshDmLink();$('#issueFeedbackStatus').textContent='';$('#issueFeedbackForm').reset();$('#issueShotPreview').innerHTML='';issueRefreshPageField();const dmHint=$('#issueDmHint');if(dmHint)dmHint.textContent='点击会唤起京ME桌面客户端与该负责人私聊；若浏览器没有弹窗，账号已自动复制，可在京ME里搜索，或用 D 盘的「京ME私聊负责人.cmd」一键打开。';$('#issueFeedbackDialog').showModal();try{await loadIssues();issueRefreshPageField();}catch(error){$('#issueFeedbackStatus').textContent=error.message;}};
$('#issuePageResync').onclick=()=>issueRefreshPageField();
$('#issueDmOwner').onclick=event=>{issueOpenJmeChat(event,issueContactErp);const hint=$('#issueDmHint');if(hint)hint.textContent=`已请求调起京ME客户端，并把 ${issueContactErp} 复制到了剪贴板。若京ME没有弹出：先确认浏览器询问框选了“打开”；也可双击 D 盘的「京ME私聊负责人.cmd」一键打开，或在京ME里搜索 ${issueContactErp} 发起私聊。`;};
document.querySelector('#issueFeedbackForm [name=screenshots]').onchange=issueRenderShots;
const fileData=file=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({name:file.name,type:file.type,data:reader.result});reader.onerror=()=>reject(Error('截图读取失败'));reader.readAsDataURL(file);});
$('#issueFeedbackForm').onsubmit=async event=>{event.preventDefault();const form=event.target,button=event.submitter,files=[...form.elements.screenshots.files];if(files.length>3||files.some(file=>file.size>5*1024*1024)){return $('#issueFeedbackStatus').textContent='最多3张截图，每张不超过5MB';}const pageLabel=form.elements.pageLabel.value.trim();if(pageLabel.length<2){form.elements.pageLabel.focus();return $('#issueFeedbackStatus').textContent='请确认所在页面／功能';}button.disabled=true;$('#issueFeedbackStatus').textContent='正在提交…';try{const attachments=await Promise.all(files.map(fileData)),result=await api('/api/issues',{method:'POST',body:JSON.stringify({description:form.elements.description.value,contact:form.elements.contact.value,pageLabel,page:location.pathname+location.search,attachments})});form.reset();$('#issueShotPreview').innerHTML='';issueRefreshPageField();$('#issueFeedbackStatus').textContent=result.notification==='sent'?'提交成功，京ME提醒已发送给平台负责人。':`问题已保存，但京ME提醒发送失败：${result.notificationError||'请在问题反馈页查看'}`;await loadIssues();}catch(error){$('#issueFeedbackStatus').textContent=error.message;}finally{button.disabled=false;}};

/* ---------- 仅平台负责人的问题反馈中心 ---------- */
let issueCenterState=null;
function syncIssueCenterAccess(session=pushSession){
 const allowed=session?.erp==='demo.owner'&&session?.adminLevel==='owner';
 const nav=document.querySelector('.nav [data-view="issues"]');if(nav)nav.hidden=!allowed;
 if(!allowed&&typeof view!=='undefined'&&view==='issues'&&typeof setView==='function')setView('overview');
}
function issueCenterRows(){
 const query=($('#issueCenterSearch')?.value||'').trim().toLowerCase();
 return (issueCenterState?.items||[]).filter(item=>item.status==='open'&&(!query||`${item.erp} ${item.pageLabel||item.page||''} ${item.description} ${item.contact||''}`.toLowerCase().includes(query)));
}
function issueCenterSummary(){
 const items=issueCenterState?.items||[],open=items.filter(x=>x.status==='open').length,resolved=items.filter(x=>x.status==='resolved').length;
 $('#issueCenterSummary').innerHTML=`<article><small>未解决问题</small><strong>${open}</strong></article><article><small>有截图</small><strong>${items.filter(x=>x.attachments?.length).length}</strong></article>`;
}
function issueCenterTable(){
 const rows=issueCenterRows(),host=$('#issueCenterList');if(!host)return;
 if(!rows.length){host.innerHTML='<div class="empty">当前筛选条件下没有问题反馈。</div>';return;}
 host.innerHTML=`<div class="table-wrap"><table class="issue-center-table"><thead><tr><th>状态</th><th>提交时间</th><th>提交人 ERP</th><th>所在页面／功能</th><th>问题描述</th><th>补充说明</th><th>截图</th><th>机器人通知</th><th>处理</th></tr></thead><tbody>${rows.map(item=>`<tr><td><span class="issue-status ${item.status}">${supportEsc(statusLabels[item.status]||item.status)}</span></td><td>${supportEsc(new Date(item.createdAt).toLocaleString('zh-CN',{hour12:false}))}</td><td>${supportEsc(item.erp)}</td><td>${supportEsc(item.pageLabel||item.page||'未记录')}</td><td class="issue-description">${supportEsc(item.description)}</td><td>${supportEsc(item.contact||'—')}</td><td>${item.attachments?.length?`<details><summary>${item.attachments.length} 张</summary><div class="issue-center-images">${item.attachments.map(a=>a.cleaned?'<span>已清理</span>':`<button type="button" class="issue-preview" aria-label="查看反馈截图"><img src="${supportEsc(a.data)}" draggable="false" alt="${supportEsc(a.name)}"></button>`).join('')}</div></details>`:'0 张'}</td><td>${item.notification?.state==='sent'?'已发送':item.notification?.state==='failed'?`失败：${supportEsc(item.notification.error||'未知原因')}`:'历史记录未留状态'}</td><td><button type="button" class="ghost-btn" data-center-status="${item.status==='resolved'?'open':'resolved'}" data-center-id="${item.id}">${item.status==='resolved'?'标记未解决':'标记已解决'}</button></td></tr>`).join('')}</tbody></table></div>`;
}
async function renderIssueCenter(){
 const message=$('#issueCenterMessage');if(!message)return;message.textContent='正在读取问题反馈…';
 try{const state=await api('/api/issues');if(!state.owner)throw Error('仅平台负责人可查看全部问题反馈');issueCenterState=state;issueCenterSummary();issueCenterTable();message.textContent=`已加载 ${state.items.length} 条问题反馈`;}catch(error){message.textContent=error.message;$('#issueCenterList').innerHTML='<div class="empty">问题反馈读取失败，请刷新后重试。</div>';}
}
function issueExcelText(value){const text=String(value??'');return /^[=+\-@]/.test(text)?"'"+text:text;}
async function exportIssueExcel(){
 const state=await api('/api/issues');if(!state.owner)throw Error('仅平台负责人可导出全部问题反馈');
 const rows=state.items.map(item=>[statusLabels[item.status]||item.status,new Date(item.createdAt).toLocaleString('zh-CN',{hour12:false}),item.updatedAt?new Date(item.updatedAt).toLocaleString('zh-CN',{hour12:false}):'',item.erp,item.pageLabel||item.page||'未记录',item.description,item.contact||'',item.attachments?.length||0,item.attachments?.some(a=>a.cleaned)?'部分或全部已清理':'保留中',item.notification?.state==='sent'?'已发送':item.notification?.state==='failed'?`失败：${item.notification.error||'未知原因'}`:'历史记录未留状态',item.resolvedAt?new Date(item.resolvedAt).toLocaleString('zh-CN',{hour12:false}):'']);
 const headers=['状态','提交时间','更新时间','提交人 ERP','所在页面／功能','问题描述','补充说明','截图数量','截图状态','机器人通知','解决时间'];
 const table=[headers,...rows].map(row=>`<tr>${row.map(value=>`<td style="mso-number-format:'\\@'">${supportEsc(issueExcelText(value))}</td>`).join('')}</tr>`).join('');
 const html=`<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head><body><table>${table}</table></body></html>`;
 const blob=new Blob(['\ufeff',html],{type:'application/vnd.ms-excel;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`汽车系统使用率_问题反馈_${new Date().toISOString().slice(0,10)}.xls`;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
}
$('#issueCenterSearch').oninput=issueCenterTable;
$('#issueCenterRefresh').onclick=renderIssueCenter;
$('#issueCenterExport').onclick=async event=>{const button=event.currentTarget;button.disabled=true;$('#issueCenterMessage').textContent='正在生成 Excel…';try{await exportIssueExcel();$('#issueCenterMessage').textContent='Excel 已导出。';}catch(error){$('#issueCenterMessage').textContent=error.message;}finally{button.disabled=false;}};
$('#issueCenterList').onclick=async event=>{const button=event.target.closest('[data-center-status]');if(!button)return;button.disabled=true;$('#issueCenterMessage').textContent='正在更新处理状态…';try{await api('/api/issues/status',{method:'POST',body:JSON.stringify({id:button.dataset.centerId,status:button.dataset.centerStatus})});await renderIssueCenter();}catch(error){$('#issueCenterMessage').textContent=error.message;button.disabled=false;}};

let applicationState;
const APPLICATION_PERMISSION_GROUPS=[['指标管理',['metrics.view','data.edit']],['京ME推送与人员配置',['push.view','push.manual','push.schedule','push.people','push.groups','push.records']],['数据与行动',['workflow.view','workflow.review','workflow.resolve']]];
function applicationPermissionHtml(options,selected){return APPLICATION_PERMISSION_GROUPS.map(([title,ids])=>`<fieldset class="application-permission-group"><legend>${supportEsc(title)}</legend>${ids.filter(id=>options[id]).map(id=>`<label><input type="checkbox" name="permissions" value="${supportEsc(id)}" ${selected.has(id)?'checked':''}>${supportEsc(options[id])}</label>`).join('')}</fieldset>`).join('')+'<p class="application-permission-note">运营总览、详细信息和问题反馈入口是登录后的基础页面；最高权限管理、全部问题反馈及指标修改记录不可申请。</p>';}
async function loadApplication(){applicationState=await api('/api/admin/application');const form=$('#adminApplicationForm'),box=$('#adminApplicationPermissions'),latest=applicationState.requests[0],selected=new Set(latest?.status==='pending'?latest.permissions:(applicationState.currentPermissions.length?applicationState.currentPermissions:applicationState.defaultPermissions));form.elements.erp.value=applicationState.erp;box.innerHTML=applicationPermissionHtml(applicationState.permissionOptions,selected);const pending=applicationState.requests.find(item=>item.status==='pending');form.querySelector('[type=submit]').disabled=Boolean(pending);$('#adminApplicationHistory').innerHTML=applicationState.requests.length?`<h4>申请记录</h4>`+applicationState.requests.map(item=>`<article class="audit-entry"><b>${({pending:'待审核',approved:'已通过',rejected:'已驳回',withdrawn:'已撤回'})[item.status]||supportEsc(item.status)}</b><p>${supportEsc(item.reason)}</p>${item.reviewReason?`<p>审核说明：${supportEsc(item.reviewReason)}</p>`:''}${item.status==='pending'?`<button type="button" class="ghost-btn" data-withdraw-application="${item.id}">撤回申请</button>`:''}</article>`).join(''):'';$('#adminApplicationHistory').onclick=async event=>{const button=event.target.closest('[data-withdraw-application]');if(!button)return;button.disabled=true;try{await api('/api/admin/application/withdraw',{method:'POST',body:JSON.stringify({id:button.dataset.withdrawApplication,revision:applicationState.revision})});await loadApplication();}catch(error){$('#adminApplicationStatus').textContent=error.message;}};}
// 管理员权限申请入口统一收在管理员登录弹窗内（#openAdminApplication）：右上角不再单独露出申请按钮。
// 与角色申请共用两套独立弹窗与独立存储，不混用。
async function openAdminPermissionApplication(){if($('#adminLoginDialog').open)$('#adminLoginDialog').close();$('#adminApplicationDialog').showModal();$('#adminApplicationStatus').textContent='正在读取申请状态…';try{await loadApplication();$('#adminApplicationStatus').textContent='';}catch(error){$('#adminApplicationStatus').textContent=error.message;}}
$('#openAdminApplication').onclick=openAdminPermissionApplication;

// 顶部「申请角色」：申请人选择「角色 + 负责指标 + 原因」，由最高权限负责人审批。
// 角色只决定页面曝光；通过后写入人员配置，由人员配置实时派生角色菜单。
const ROLE_MENU_SUMMARY={product:'指标诊断 · 业务指标负责人 · 数据与行动',business:'指标诊断 · 产品指标负责人 · 战区负责人 · 数据与行动',region:'运营总览 · 详细信息 · 指标诊断（全量指标，不含补录）'};
const REJECT_LABELS_MAP={enough_owners:'指标已有足够负责人',scope_mismatch:'申请范围不匹配',wrong_role:'角色选择错误',incomplete:'信息填写不完整',not_open:'暂不开放权限',other:'其他'};
let roleApplicationState=null;
function ensureRoleApplicationDialog(){
 if($('#roleApplicationDialog'))return;
 const dialog=document.createElement('dialog');dialog.className='wf-dialog role-dialog role-request-dialog';dialog.id='roleApplicationDialog';
 // v3.5.94（步骤15.2／15.3）：角色从「二选一」扩展为三选一，战区长用**可搜索、多选**的战区选择器；
 // 一个 ERP 可以负责多个战区，提交时只传稳定的战区 ID，名称由服务端按当前目录固化进快照。
 dialog.innerHTML='<div class="wf-dialog-bar"><b>申请角色</b><button type="button" class="ghost-btn" data-close-role-application>关闭 ×</button></div><form id="roleApplicationForm" class="role-form"><label>ERP账号<input class="control" name="erp" readonly></label><fieldset class="permission-checks"><legend>选择要申请的角色</legend><div class="role-choice-grid" id="roleApplicationRoles"></div></fieldset><div id="roleMetricSection" hidden><div class="metric-pick"><div class="metric-pick-bar"><b>选择负责指标</b><span id="metricSelectedCount">已选择 0 项</span></div><label class="metric-pick-search full">搜索指标<input class="control" type="search" id="metricSearchInput" placeholder="按指标名称筛选"></label><div class="metric-pick-actions full"><button type="button" class="ghost-btn" id="metricSelectAll">选择当前筛选结果</button><button type="button" class="ghost-btn" id="metricClearAll">清空本次选择</button></div><div id="metricChoiceGrid" class="metric-choice-grid"></div></div></div><div id="roleRegionSection" hidden><div class="metric-pick"><div class="metric-pick-bar"><b>选择负责战区（可多选）</b><span id="regionSelectedCount">已选择 0 个战区</span></div><label class="metric-pick-search full">搜索战区<input class="control" type="search" id="regionSearchInput" placeholder="按战区名称筛选"></label><div class="metric-pick-actions full"><button type="button" class="ghost-btn" id="regionSelectAll">选择当前筛选结果</button><button type="button" class="ghost-btn" id="regionClearAll">清空本次选择</button></div><div id="regionChoiceGrid" class="metric-choice-grid"></div><p class="metric-pick-note">同一 ERP 可以负责多个战区；战区以稳定 ID 保存，名称只用于展示。</p></div></div><label>申请原因<textarea class="control" name="reason" required minlength="2" maxlength="300" rows="3" placeholder="说明你需要负责这些指标或战区做什么，便于负责人判断"></textarea></label><p id="roleApplicationStatus" class="form-message" role="status"></p><button type="submit" class="primary-btn">提交申请</button></form><div id="roleApplicationHistory"></div>';
 document.body.append(dialog);
 dialog.querySelector('[data-close-role-application]').onclick=()=>dialog.close();
 dialog.querySelector('#roleApplicationForm').onsubmit=submitRoleApplication;
}
function roleOptionsBlock(){
 const options=roleApplicationState.roleOptions||[],mine=roleApplicationState.mine||[],heldRole=roleApplicationState.heldRole;
 const pending=mine.find(x=>x.status==='pending');
 const opposite=heldRole==='product'?'business':heldRole==='business'?'product':null;
 const blocked={};
 if(heldRole){blocked[opposite]=`你已拥有${heldRole==='product'?'产品角色':'业务角色'}，不能申请${opposite==='product'?'产品角色':'业务角色'}`;}
 for(const m of mine){if(m.status==='pending'&&m.role===opposite)blocked[opposite]=`你已有待审核的${opposite==='product'?'产品角色':'业务角色'}申请，不能重复申请`;}
 return options.map(o=>{
  const owned=heldRole===o.key;
  const disabled=Boolean(blocked[o.key]);
  const note=disabled?blocked[o.key]:owned?'你已拥有该角色，可继续申请新指标':'';
  return `<label class="role-choice-card${disabled?' disabled':''}${owned?' owned':''}" data-role-opt="${supportEsc(o.key)}"><input type="radio" name="role" value="${supportEsc(o.key)}" ${disabled?'disabled':''} ${pending&&pending.role===o.key?'checked':''}><span class="role-choice-check">✓</span><strong>${supportEsc(o.label)}</strong><small>${supportEsc(ROLE_MENU_SUMMARY[o.key]||'')}</small>${note?`<em>${supportEsc(note)}</em>`:''}</label>`;
 }).join('');
}
function metricSearchText(){return ($('#metricSearchInput')?.value||'').trim().toLowerCase();}
function metricFiltered(){
 const q=metricSearchText();
 return (roleApplicationState.metrics||[]).filter(m=>!q||String(m.name||'').toLowerCase().includes(q));
}
function metricOwnedSet(){
 return new Set((roleApplicationState.ownedMetricIds||[]).map(id=>String(id)));
}
function metricCurrentChecked(){
 return [...document.querySelectorAll('#metricChoiceGrid input[name=metricIds]:checked')].map(i=>i.value);
}
function renderMetricSection(roleKey){
 const section=$('#roleMetricSection');if(!section)return;
 const regions=$('#roleRegionSection');
 // 战区长：只显示战区选择器；产品／业务：只显示指标选择器。两个区块互斥，避免把另一类的选择带进提交体。
 if(roleKey==='region'){section.hidden=true;if(regions){regions.hidden=false;renderRegionSection();}return;}
 if(regions)regions.hidden=true;
 section.hidden=false;
 renderMetricGrid();
 const count=$('#metricSelectedCount');if(count)count.textContent=`已选择 ${metricCurrentChecked().length} 项`;
 const clear=$('#metricClearAll');if(clear)clear.disabled=(roleApplicationState.metrics||[]).length===0;
 const all=$('#metricSelectAll');
 if(all)all.onclick=()=>{const filtered=metricFiltered(),owned=metricOwnedSet();for(const label of $('#metricChoiceGrid [data-choice-label]')){const input=label.querySelector('input');if(input&&filtered.some(m=>m.id===input.value)){if(!owned.has(input.value))input.checked=true;}}renderMetricCount();};
 if(clear)clear.onclick=()=>{$('#metricChoiceGrid input[name=metricIds]').forEach(i=>i.checked=false);renderMetricCount();};
}
/* ---------- 战区长：可搜索、多选的战区选择器（步骤15.2／15.3） ---------- */
function regionOwnedSet(){
 return new Set((roleApplicationState?.ownedRegionIds||[]).map(id=>String(id)));
}
function regionCurrentChecked(){
 return [...document.querySelectorAll('#regionChoiceGrid input[name=regionIds]:checked')].map(i=>i.value);
}
function regionSearchText(){return ($('#regionSearchInput')?.value||'').trim().toLowerCase();}
function regionFiltered(){
 const q=regionSearchText();
 return (roleApplicationState?.regions||[]).filter(r=>!q||String(r.name||'').toLowerCase().includes(q));
}
function renderRegionCount(){
 const count=$('#regionSelectedCount');if(count)count.textContent=`已选择 ${regionCurrentChecked().length} 个战区`;
}
function renderRegionSection(){
 const host=$('#regionChoiceGrid');if(!host)return;
 const owned=regionOwnedSet(),list=regionFiltered();
 host.innerHTML=list.length?list.map(r=>{
  const isOwned=owned.has(String(r.id));
  return `<label class="metric-choice-card${isOwned?' owned-blocked':''}" data-choice-label><input type="checkbox" name="regionIds" value="${supportEsc(r.id)}" ${isOwned?'disabled':''}><span class="metric-choice-check">✓</span><strong>${supportEsc(r.name)}</strong>${isOwned?'<em class="owned">已负责</em>':''}</label>`;
 }).join(''):'<div class="empty">当前筛选条件下没有可选择的战区。</div>';
 host.onchange=renderRegionCount;
 renderRegionCount();
 const clear=$('#regionClearAll');
 if(clear){clear.disabled=(roleApplicationState?.regions||[]).length===0;clear.onclick=()=>{$('#regionChoiceGrid input[name=regionIds]').forEach(i=>i.checked=false);renderRegionCount();};}
 const all=$('#regionSelectAll');
 if(all)all.onclick=()=>{const filtered=regionFiltered(),set=regionOwnedSet();for(const label of $('#regionChoiceGrid [data-choice-label]')){const input=label.querySelector('input');if(input&&filtered.some(r=>r.id===input.value)&&!set.has(input.value))input.checked=true;}renderRegionCount();};
}
function bindRoleApplicationFilters(){
 const metricSearch=$('#metricSearchInput');
 if(metricSearch)metricSearch.oninput=()=>{renderMetricGrid();renderMetricCount();};
 const regionSearch=$('#regionSearchInput');
 if(regionSearch)regionSearch.oninput=renderRegionSection;
}
function renderMetricGrid(){
 const owned=metricOwnedSet();
 const groups={};
 for(const m of metricFiltered()){
  const key=m.domain||'其他';
  (groups[key]=groups[key]||[]).push(m);
 }
 const host=$('#metricChoiceGrid');if(!host)return;
 host.innerHTML=Object.entries(groups).map(([cat,list])=>`<div class="metric-group"><h5>${supportEsc(cat)}</h5><div class="metric-group-grid">${list.map(m=>{const isOwned=owned.has(String(m.id));const ownedTarget=isOwned?(roleApplicationState.heldRole==='product'?'产品角色':'业务角色'):'';return `<label class="metric-choice-card${isOwned?' owned-blocked':''}" data-choice-label><input type="checkbox" name="metricIds" value="${supportEsc(m.id)}" ${isOwned?'disabled':''}><span class="metric-choice-check">✓</span><strong>${supportEsc(m.name)}</strong>${isOwned?'<em class="owned">已负责</em>':''}</label>`;}).join('')}</div></div>`).join('')||'<div class="empty">当前筛选条件下没有可选择的指标。</div>';
 host.onchange=()=>renderMetricCount();
}
function renderMetricCount(){
 const count=$('#metricSelectedCount');if(count)count.textContent=`已选择 ${metricCurrentChecked().length} 项`;
}
async function loadRoleApplication(){
 roleApplicationState=await api('/api/role-applications');
 const form=$('#roleApplicationForm'),mine=roleApplicationState.mine||[];
 form.elements.erp.value=(typeof pushSession!=='undefined'&&pushSession.erp)||'';
 const pending=mine.find(x=>x.status==='pending');
 const held=roleApplicationState.heldRole;
 const opposite=held==='product'?'business':held==='business'?'product':null;
 $('#roleApplicationRoles').innerHTML=roleOptionsBlock();
 // 角色变化时才显示指标区；默认显示可申请角色的指标区
 const targets=roleApplicationState.roleOptions||[];
 const selectable=targets.find(o=>o.key!==opposite&&!(mine.some(m=>m.status==='pending'&&m.role===o.key)))||targets[0]||{key:''};
 const radios=[...$('#roleApplicationRoles').querySelectorAll('input[name=role]')];
 const enabledRadio=radios.find(r=>!r.disabled);
 let chosen=enabledRadio?enabledRadio.value:targets[0]?.key||'';
 if(!chosen||chosen===opposite||(pending&&pending.role)){chosen=(chosen&&!radios.find(r=>r.value===chosen)?.disabled)?chosen:(selectable?.key||'');}
 if(!chosen)chosen=(radios.find(r=>!r.disabled)?.value||targets[0]?.key||'');
 radios.forEach(r=>{r.checked=r.value===chosen;r.onchange=()=>{renderMetricSection(r.value);};if(r.value===chosen)r.closest('label')?.classList.add('selected');});
 bindRoleApplicationFilters();
 // 责任对象选择区（指标／战区）只在有可选角色时显示
 if(chosen&&!radios.find(r=>r.value===chosen)?.disabled&&!pending)renderMetricSection(chosen);else{$('#roleMetricSection').hidden=true;const regions=$('#roleRegionSection');if(regions)regions.hidden=true;}
 form.querySelector('[type=submit]').disabled=Boolean(pending)||(!chosen);
 // 若无 pending 且处于 disabled 角色，提交需先手动选
 $('#roleApplicationStatus').textContent='';
 $('#roleApplicationHistory').innerHTML=mine.length?'<h4>我的申请记录</h4>'+mine.map(item=>{
  const dead=item.legacy?'历史申请未包含指标或战区，不可重放':'';
  // 战区长的快照是战区（regionSnapshot）；产品／业务的快照是指标（metricSnapshot）。
  const metricHtml=(Array.isArray(item.regionSnapshot)&&item.regionSnapshot.length)?`<p>负责战区：${item.regionSnapshot.map(r=>`${supportEsc(r.name)}`).join('、')}</p>`:(Array.isArray(item.metricSnapshot)&&item.metricSnapshot.length)?`<p>负责指标：${item.metricSnapshot.map(m=>`${supportEsc(m.name)}`).join('、')}</p>`:(Array.isArray(item.metricIds)&&item.metricIds.length)?`<p>负责指标：${item.metricIds.length} 项</p>`:'';
  const resultHtml=item.status==='approved'?(item.appliedConfigRevision!=null?`<small>已通过 · 人配修订 ${item.appliedConfigRevision}</small>`:'<small>已通过</small>'):item.status==='rejected'?(item.decidedReason?`<small class="badge">驳回：${supportEsc(item.decidedReason)}</small>`:'<small class="badge">已驳回</small>'):'';
  return `<article class="audit-entry role-history-entry"><header><b>${({pending:'待审核',approved:'已通过',rejected:'已驳回'})[item.status]||supportEsc(item.status)}</b><span>${supportEsc(new Date(item.at).toLocaleString('zh-CN'))}</span></header><p>${supportEsc(item.roleLabel||item.role)} · ${supportEsc(item.reason)}</p>${metricHtml}${dead?`<p class="role-history-legacy">${esc?supportEsc(dead):dead}</p>`:''}${item.status==='approved'?`<footer><button type="button" class="ghost-btn" data-continue-role="${supportEsc(item.role)}">继续申请指标</button></footer>`:''}${resultHtml}</article>`;
 }).join(''):'';
 $('#roleApplicationHistory').onclick=async event=>{
  const button=event.target.closest('[data-continue-role]');if(!button)return;
  // 继续申请指标：清空角色选择，让用户重新选角色并添加新指标，仍走正常审核流程
  const role=button.dataset.continueRole;roleApplicationState.roleOptions.forEach(o=>{if(o.key===role){const r=$('#roleApplicationRoles').querySelector(`input[value="${supportEsc(role)}"]`);if(r&&!r.disabled){r.checked=true;renderMetricSection(role);}}});
  $('#roleApplicationHistory').scrollIntoView({behavior:'smooth'});
 };
}
async function openRoleApplication(){if($('#adminLoginDialog').open)$('#adminLoginDialog').close();ensureRoleApplicationDialog();$('#roleApplicationDialog').showModal();$('#roleApplicationStatus').textContent='正在读取申请状态…';try{await loadRoleApplication();$('#roleApplicationStatus').textContent='';}catch(error){$('#roleApplicationStatus').textContent=error.message;}}
async function submitRoleApplication(event){
 event.preventDefault();const form=event.target,button=form.querySelector('[type=submit]');button.disabled=true;
 try{
  const role=new FormData(form).get('role');if(!role)throw Error('请选择要申请的角色');
  const reason=form.elements.reason.value;
  // 战区长提交稳定的战区 ID；产品／业务提交稳定的指标 ID。两类不混传，服务端按角色各自校验。
  let body;
  if(role==='region'){
   const regionIds=[...new Set(regionCurrentChecked().map(v=>String(v)))];
   if(!regionIds.length)throw Error('请至少选择一个要负责的战区');
   body={role,regionIds,reason};
  }else{
   const metricIds=[...new Set([...form.querySelectorAll('input[name=metricIds]:checked')].map(i=>i.value))];
   if(!metricIds.length)throw Error('请至少选择一个要负责的指标');
   body={role,metricIds,reason};
  }
  await api('/api/role-applications',{method:'POST',body:JSON.stringify(body)});
  form.elements.reason.value='';$('#roleMetricSection').hidden=true;$('#roleRegionSection').hidden=true;
  $('#roleApplicationStatus').textContent='申请已提交，等待平台负责人审批。';await loadRoleApplication();
 }
 catch(error){$('#roleApplicationStatus').textContent=error.message;}finally{button.disabled=false;}
}
$('#openAccessApplication').onclick=openRoleApplication;

// Keep feedback screenshots in the demo, including dynamically added attachments.
for (const type of ["contextmenu", "dragstart"]) {
  document.addEventListener(type, event => {
    if (event.target.closest(".issue-images, .issue-center-images, .issue-preview-dialog")) event.preventDefault();
  }, true);
}
document.addEventListener("click", event => {
  const owner = event.target.closest(".issue-preview");
  if (!owner) return;
  const preview = document.createElement("dialog");
  preview.className = "issue-preview-dialog";
  preview.setAttribute("aria-label", "反馈截图");
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "关闭 ×";
  preview.append(close, owner.querySelector("img").cloneNode());
  preview.addEventListener("click", () => preview.close());
  preview.addEventListener("close", () => preview.remove(), { once:true });
  document.body.append(preview);
  preview.showModal();
});
