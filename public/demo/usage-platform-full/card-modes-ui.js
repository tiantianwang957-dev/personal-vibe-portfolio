let regionPeople=null,regionPeopleLoading=false,regionPeopleSequence=0,regionPeopleConfigRevision=null,regionPeopleLoadError='',regionPreviewDestinations=[],excludedRegionRecipients=new Set();
const responsibilityLevels={region:['战区','regions'],supervisor:['督导','supervisors'],store:['门店','stores']};
// ⚠️ 2026-10-08 修：`syncRankingRecipients` / `rankingRecipientsSummary` / `mergeRankingOwners` 一直调用的
// `parseRecipientErpsSafe` **从来没有被定义过**（原代码只有下面那个会抛错的 `parseRecipientErps`），
// 于是排名通报卡的接收人摘要在渲染时就抛 ReferenceError —— 这就是「排名通报里手填 ERP 点不动 /
// 接收人区显示不对」的真实根因。这里把「宽松版」补上：
//   · 摘要与合并是**边输入边算**的，第一个字符不足 2 位、或刚输入一个分隔符都会触发严格校验而抛错，
//     所以这里只做拆分 + 去重，不校验格式、不限制条数；
//   · 真正的格式与条数校验仍由提交前的 `parseRecipientErps()`（以及服务端）负责，防线没有削弱。
function parseRecipientErpsSafe(value){return [...new Set(String(value||'').split(/[\s,，;；]+/).map(v=>v.trim()).filter(Boolean))];}
function parseRecipientErps(value){const rows=[...new Set(String(value||'').split(/[\s,，;；]+/).map(v=>v.trim()).filter(Boolean))];if(rows.length>20)throw Error('一次最多推送20位 ERP');if(rows.some(v=>!/^[-A-Za-z0-9._]{2,64}$/.test(v)))throw Error('推送人 ERP 格式不正确，请用逗号、空格或换行分隔');return rows;}
// v89：指标级整改卡（产品版／业务版）都按负责人发个人，不做对象责任匹配。
const INDICATOR_PUSH_TYPES=['product_feedback','business_feedback'];
function isRankingBulletin(){return $('#pushCardType').value==='ranking_bulletin';}
function isRegionPersonal(){return $('#pushDestinationKind').value==='person'&&!INDICATOR_PUSH_TYPES.includes($('#pushCardType').value)&&!isRankingBulletin();}
// v90：指标整改卡（产品版／业务版）的接收人改成「负责人多选」：
// 数据来自最新人员配置（产品 products[].owner／业务指标 requesters[].requester），
// 只展示至少关联一个「启用、适用战区层级」指标的负责人，并展示每人关联指标数；
// 手动追加推送人 ERP 在这两类卡上完全关闭，服务端也不接受借该字段绕过负责人配置。
const INDICATOR_OWNER_SPEC={product_feedback:{key:'products',field:'owner',label:'产品负责人'},business_feedback:{key:'requesters',field:'requester',label:'业务指标负责人'}};
let indicatorOwnerSelection=new Set();
function indicatorOwnerSpec(type){return INDICATOR_OWNER_SPEC[type]||null}
// 合并同一 ERP 的多行配置，只保留至少关联一个适用指标的负责人。
function indicatorOwnerRows(type,config,metrics){
 const spec=indicatorOwnerSpec(type);if(!spec||!config)return [];
 const applicable=new Map((metrics||[]).map(metric=>[String(metric.id),metric]));
 const grouped=new Map();
 for(const row of Array.isArray(config[spec.key])?config[spec.key]:[]){
  const erp=String(row?.[spec.field]||'').trim();if(!erp)continue;
  const key=erp.toLowerCase(),entry=grouped.get(key)||{erp,metricIds:[],metricNames:[],reviewer:''};
  // 兼容尚未保存为 metricIds 的旧产品域配置。人员配置页本身会把 system
  // 展开成指标，但手动推送此前没有做同样归一化，导致配置页看得到负责人、
  // 推送页却错误显示 0 位。业务负责人没有可靠的旧域映射，不做猜测。
  const configuredIds=(row.metricIds||[]).map(String);
  const legacyIds=type==='product_feedback'&&!configuredIds.length&&row.system
   ?[...applicable.values()].filter(metric=>(metric.system||metric.domain)===row.system).map(metric=>String(metric.id))
   :[];
  for(const value of [...configuredIds,...legacyIds]){const metric=applicable.get(value);if(!metric||entry.metricIds.includes(value))continue;entry.metricIds.push(value);entry.metricNames.push(metric.name||value);}
  if(!entry.reviewer&&row.reviewer)entry.reviewer=String(row.reviewer).trim();
  grouped.set(key,entry);
 }
 return [...grouped.values()].filter(entry=>entry.metricIds.length).sort((a,b)=>a.erp.localeCompare(b.erp));
}
// 负责人候选只取决于「人员配置 × 启用的战区指标」，不能依赖当前周期数据是否已加载、
// 是否有值或页面当前筛选。否则目录请求稍慢、周期缺数时会把已配置负责人错误过滤为空。
// 真正发送时服务端仍按当前周期重新校验适用性与有效排名。
function indicatorOwnerMetrics(){
 const stable=(regionPeople?.catalog||[]).filter(metric=>metric.enabled!==false&&(!metric.level||String(metric.level).split('/').includes('战区')));
 if(stable.length)return stable;
 return typeof pushMetricsForLevel==='function'?pushMetricsForLevel('region'):[];
}
function indicatorOwnerRowsFor(type,periodType){
 if(type&&periodType!==undefined&&typeof autoState!=='undefined'&&autoState&&typeof autoCatalog==='function'){
  const catalog=autoCatalog(periodType||'month');
  return indicatorOwnerRows(type,autoState.people||{},(catalog?.metrics||[]).filter(metric=>metric.enabled!==false&&(!metric.level||metric.level.includes('战区'))));
 }
 return indicatorOwnerRows(type,regionPeople?.data||{},indicatorOwnerMetrics());
}
function indicatorOwnerLabel(entry){return `${esc(entry.erp)} · ${entry.metricIds.length} 个关联指标${entry.reviewer?` · 审核人 ${esc(entry.reviewer)}`:' · 免审（未配置审核人）'}`}
// 手动推送的负责人多选：与自动推送共用 public/owner-multiselect.js 的同一种下拉组件
// （可搜索、多选、默认收起；每一项显示 ERP、关联指标数、审核人或免审；已选负责人用轻量标签展示）。
// v3.5.53（步骤 11）：只有「首次进入、切换卡片类型、人员配置更新、点刷新」才重建下拉并可能读后端；
// 其余重渲染只同步标签与勾选态，已选负责人、展开状态与搜索词都不会被清掉；
// 悬停、聚焦、展开下拉、输入搜索词一律不发请求（搜索只在已经读到的名单里做本地过滤）。
let indicatorOwnerView=null,indicatorOwnerStamp='';
function indicatorOwnerNoteText(){
 const selected=[...indicatorOwnerSelection];
 return selected.length?`已选 ${selected.length} 位：${selected.join('、')}。每位负责人分别生成一张卡，卡内只包含其本人关联的指标，不合并成一张。`:'请至少选择一位负责人：每位负责人分别收到一张只含本人关联指标的卡。';
}
function syncIndicatorOwnerNote(){
 const note=document.querySelector('[data-indicator-note]');if(note)note.textContent=indicatorOwnerNoteText();
}
function syncIndicatorOwners(load=true){
 const legacy=$('#pushRecipient'),host=legacy?.closest('label');
 let box=$('#indicatorOwners');
 if(!box){box=document.createElement('div');box.id='indicatorOwners';box.className='people-indicator-owners';if(host)host.after(box);}
 const spec=indicatorOwnerSpec($('#pushCardType').value);
 if(!spec){
  box.hidden=true;box.innerHTML='';indicatorOwnerView=null;indicatorOwnerStamp='';
  // 步骤 14.5（需求 10）：切到**非**指标整改卡时，把被本函数禁用／清空的接收人输入框还原，
  // 显隐与必填交给各卡类型自己的同步逻辑（syncRegionRecipients / syncRankingRecipients）决定。
  // 否则从产品卡切到数据通报卡时，手填 ERP 也会同样点不动。
  if(legacy)legacy.disabled=false;
  return;
 }
 // 指标整改卡：手动追加推送人输入框必须完全隐藏、禁用并清空。
 if(legacy){if(legacy.value)legacy.value='';legacy.disabled=true;legacy.required=false;}
 if(host)host.hidden=true;
 box.hidden=false;
 const type=$('#pushCardType').value,rows=indicatorOwnerRowsFor(type);
 if(regionPeopleLoading&&!regionPeople){box.innerHTML='<fieldset class="auto-options"><legend>'+esc(spec.label)+'多选</legend><p class="refresh-note" role="status">正在读取负责人名单…</p></fieldset>';indicatorOwnerView=null;indicatorOwnerStamp='';return;}
 if(regionPeopleLoadError&&!regionPeople){box.innerHTML='<fieldset class="auto-options"><legend>'+esc(spec.label)+'多选</legend><p class="refresh-note" role="alert">'+esc(regionPeopleLoadError)+'</p><button type="button" class="ghost-btn" data-owner-load-retry>重新读取负责人</button></fieldset>';box.querySelector('[data-owner-load-retry]').onclick=()=>refreshRegionPeople(true);indicatorOwnerView=null;indicatorOwnerStamp='';return;}
 // 名单指纹：卡片类型 + ERP + 关联指标数 + 审核人。指纹不变就不重建下拉，避免清掉已选与搜索词。
 const stamp=type+'|'+rows.map(entry=>[entry.erp,entry.metricIds.length,entry.reviewer||''].join('~')).join('|');
 if(indicatorOwnerView&&indicatorOwnerStamp===stamp){indicatorOwnerView.sync();syncIndicatorOwnerNote();}
 else{
  indicatorOwnerView?.dispose?.();
  for(const erp of [...indicatorOwnerSelection])if(!rows.some(entry=>entry.erp===erp))indicatorOwnerSelection.delete(erp);
  indicatorOwnerStamp=stamp;
  box.innerHTML=`<fieldset class="auto-options"><legend>${esc(spec.label)}多选</legend>${OwnerMultiSelect.markup({id:'indicatorOwnerSelect',rows,selected:indicatorOwnerSelection,labelOf:indicatorOwnerLabel,placeholder:`请选择${spec.label}`,note:'默认收起，点击展开；搜索只在已经读到的名单里过滤，不会重新请求后端。'})}<p class="refresh-note" data-indicator-note role="status"></p><small>数据来自最新人员配置；发送前服务端会再按最新配置逐人重算指标，配置里没有关联指标的 ERP 不能作为接收人。</small></fieldset>`;
  indicatorOwnerView=OwnerMultiSelect.mount(box.querySelector('[data-owner-select]'),{
   selected:indicatorOwnerSelection,
   // 勾选或移除负责人只作废已生成的预览结果并更新摘要，不自动触发整页预览。
   onChange:()=>{invalidatePushPreview();syncIndicatorOwnerNote();},
   onRefresh:()=>{refreshRegionPeople(true);},
  });
  syncIndicatorOwnerNote();
 }
 if(load&&!regionPeople&&!regionPeopleLoading)refreshRegionPeople();
}
// 手动推送的 payload 收口：只有负责人多选的结果能作为接收人。
function addIndicatorOwners(payload){
 const spec=indicatorOwnerSpec(payload?.cardType);if(!spec)return payload;
 const owners=[...indicatorOwnerSelection];
 if(!owners.length)throw Error(`请至少选择一位${spec.label}`);
 const current=indicatorOwnerRows(payload.cardType,regionPeople?.data||{},indicatorOwnerMetrics());
 if(owners.some(erp=>!current.some(entry=>entry.erp===erp)))throw Error('人员配置已更新，请刷新负责人多选后再推送');
 return Object.assign(payload,{recipientMode:'owners',ownerErps:owners,recipients:owners,recipient:owners[0]});
}
// 指标整改卡必须先在负责人多选里选人；其他卡型不受影响。
function indicatorOwnerReady(type){return indicatorOwnerSpec(type)?indicatorOwnerSelection.size>0:true;}
// 3.5.7-people-cache：对象目录按会话缓存，只有显式刷新、配置变更或换会话时才重新读取。
function resetRegionPeople(){regionPeople=null;regionPeopleConfigRevision=null;regionPeopleLoadError='';regionPeopleSequence++;}
async function refreshRegionPeople(force=false){
 if(!canDo('push.manual')){resetRegionPeople();return null}
 // 在途请求同样直接复用：否则并发的调用方（loadCatalog 与 push-config-changed）会各拉一次。
 if(!force&&(regionPeople||regionPeopleLoading))return regionPeople;
 const seq=++regionPeopleSequence;regionPeople=null;regionPeopleConfigRevision=null;regionPeopleLoadError='';regionPeopleLoading=false;regionPeopleLoading=true;
 if(typeof document!=='undefined'&&typeof document.createElement==='function')syncIndicatorOwners(false);
 // 必须显式请求 kind=person：服务端只在带该参数时返回战区/督导/门店对象目录，
  // 不带参数只返回人员配置本身，regions/supervisors/stores 均为空数组。
 try{const data=await api('/api/workflow/config/people?kind=person');if(seq!==regionPeopleSequence||!canDo('push.manual'))return null;regionPeople=data;regionPeopleConfigRevision=data.revision??null;regionPeopleLoadError='';document.dispatchEvent(new CustomEvent('region-people-loaded'));return data;}catch(e){if(seq===regionPeopleSequence){regionPeopleLoadError=e.message||'负责人名单读取失败，请重新读取';const host=$('#regionRecipientList');if(host)host.textContent=regionPeopleLoadError;}}finally{if(seq===regionPeopleSequence){regionPeopleLoading=false;syncRegionRecipients(false);if(typeof document!=='undefined'&&typeof document.createElement==='function')syncIndicatorOwners(false);}}
 return null;
}
function responsibilityObjects(level){const key=responsibilityLevels[level]?.[1];return regionPeople&&Array.isArray(regionPeople[key])?regionPeople[key]:[];}
function rankingScopeRows(level){
 if(level==='supervisor')return responsibilityObjects('region').map(row=>({id:row.id,name:row.name}));
 if(level==='store'){
  const regions=new Map(responsibilityObjects('region').map(row=>[row.id,row.name]));
  return responsibilityObjects('supervisor').map(row=>({id:row.id,name:`${row.name} · ${regions.get(row.regionId)||row.regionName||'所属战区待补'}`}));
 }
 return [];
}
// 排名范围只决定参加排名的对象池，绝不再作为接收责任对象或负责人匹配条件。
// 排名通报卡的接收人：手填 ERP（可多位）与已核验群聊（可多选）可以同时选择，互不清空。
// 范围（对象层级 + 限定范围）只决定排名池，永远不参与接收人匹配。
let rankingGroupsLoading=false;
// 用 var 而不是 const：这两个草稿表是「跨卡型的共享状态」，需要能被同一页面的其他脚本与
// 自动化测试直接读到（classic script 里顶层 const 只在全局词法环境，取不到 window 属性）。
var manualGroupDrafts={bulletin:new Set(),ranking_bulletin:new Set()};
function currentGroupDraft(){return manualGroupDrafts[$('#pushCardType')?.value]||new Set()}
function rankingGroupIds(){const type=$('#pushCardType')?.value,box=$('#pushGroupMulti'),visible=box?.dataset.type===type?$$('#pushGroupMulti input[type=checkbox]:checked').map(x=>x.value):[];return visible.length?visible:[...currentGroupDraft()];}
function rememberManualGroupDraft(){
 const type=$('#pushCardType')?.value;
 if(['bulletin','ranking_bulletin'].includes(type))manualGroupDrafts[type]=new Set($$('#pushGroupMulti input[type=checkbox]:checked').map(x=>x.value));
}
function rankingGroupOption(id){return $('#pushGroup')?.querySelector(`option[value="${id}"]`)||null;}
function rankingGroupNumber(id){const box=$$('#pushGroupMulti input[type=checkbox]').find(x=>x.value===id);return box?.dataset.number||rankingGroupOption(id)?.dataset.number||'';}
// 群聊下拉里的文案形如「三人行 / 10233796984 · 已核验」。这里把它拆成三块，
// 勾选区按「群名 / 群号 / 核验标签」分行对齐展示，不再挤成一句话。
function rankingGroupParts(node){
 const raw=String(node?.textContent||node?.label||'').trim(),[head,...rest]=raw.split(' / '),tail=rest.join(' / ');
 return {name:head||raw,number:String(node?.dataset?.number||'')||(tail.split(' · ')[0]||''),verified:raw.includes('已核验'),raw};
}
function rankingGroupLabel(id){const option=rankingGroupOption(id);return option?rankingGroupParts(option).name:id;}
// 群聊多选：排名通报卡可以一次勾选多个；其他卡型仍走原来的单选下拉。
// v3.5.55（用户反馈）：勾选区按「群名 / 群号 / 已核验」分行排版，不再把三个信息挤成一句话。
function syncRankingGroups(){
 const select=$('#pushGroup');if(!select)return [];
 const type=$('#pushCardType')?.value,enabled=type==='ranking_bulletin'||(type==='bulletin'&&$('#pushDestinationKind')?.value==='group');
 if(!enabled){select.hidden=true;const host=$('#pushGroupMulti');if(host)host.hidden=true;return [];}
 select.hidden=true;
 let box=$('#pushGroupMulti');
 if(!box){box=document.createElement('div');box.id='pushGroupMulti';box.className='ranking-group-select';$('#pushGroupLabel').append(box);}
 const options=[...select.options].filter(o=>o.value),sameType=box.dataset.type===type,visible=sameType?$$('#pushGroupMulti input[type=checkbox]:checked').map(x=>x.value):[],previous=new Set([...currentGroupDraft(),...visible]);
 const stamp=type+'|'+options.map(o=>{const g=rankingGroupParts(o);return `${o.value}~${g.number}~${g.name}~${g.verified}`;}).join('|');
 if(box.dataset.stamp!==stamp){
  box.dataset.stamp=stamp;
  box.dataset.type=type;
  box.innerHTML=options.length
   ?`<details><summary><span>选择群聊（可多选）</span><small>${previous.size?`已选 ${previous.size} 个`:'尚未选择'}</small></summary><div class="permission-checks">${options.map(o=>{const g=rankingGroupParts(o);return `<label class="ranking-group-option"><input type="checkbox" name="pushGroupIds" value="${esc(o.value)}" data-number="${esc(g.number)}" ${previous.has(o.value)?'checked':''}><span class="ranking-group-name">${esc(g.name)}</span><span class="ranking-group-number">${esc(g.number)}</span><span class="ranking-group-badge${g.verified?'':' pending'}">${g.verified?'已核验':'待重新核验'}</span></label>`;}).join('')}</div></details><small>每个群收到同一张通报卡；多选不会改变页面位置。</small>`
   :'<small>暂无已核验的群聊，请点上方「读取群配置」；群聊需要先在群管理核验添加。</small>';
 }
 box.hidden=false;
 if(!options.length&&!rankingGroupsLoading&&typeof refreshManualGroups==='function'){rankingGroupsLoading=true;Promise.resolve(refreshManualGroups()).catch(()=>{}).finally(()=>{rankingGroupsLoading=false;});}
 return rankingGroupIds();
}
// 需求 9（2026-10-08 用户确认）：排名通报卡的接收人除了手填 ERP 与群聊，还可以直接**勾选人员配置里的
// 全部负责人**——不分指标、不分战区，按 ERP 去重排序（同一人既是产品负责人又是业务指标负责人只出现一次），
// 并支持按 ERP 模糊搜索。勾选的是「显式接收人」，与排名范围完全无关，不会按指标或责任对象自动追加。
function rankingOwnerRows(){
 const config=regionPeople?.data||{},grouped=new Map();
 const add=(erp,kind)=>{const name=String(erp||'').trim();if(!name)return;const key=name.toLowerCase(),entry=grouped.get(key)||{erp:name,kinds:[]};if(!entry.kinds.includes(kind))entry.kinds.push(kind);grouped.set(key,entry);};
 for(const row of Array.isArray(config.products)?config.products:[])add(row?.owner,'产品负责人');
 for(const row of Array.isArray(config.requesters)?config.requesters:[])add(row?.requester,'业务指标负责人');
 return [...grouped.values()].sort((a,b)=>a.erp.localeCompare(b.erp));
}
function rankingOwnerOptionLabel(entry){return `${entry.erp} · ${entry.kinds.join(' / ')}`}
// 需求 9 的模糊搜索：按 ERP（或角色）做大小写不敏感的子串匹配；空关键词不过滤。
function rankingOwnerMatches(text,query){const needle=String(query||'').trim().toLowerCase();return !needle||String(text||'').toLowerCase().includes(needle)}
// 需求 9 的合并规则（纯函数，便于直接断言）：
//   结果 = 本次勾选的 ERP（去重、勾选优先）+「输入框里既不是上次勾选贡献的、也不是本次勾选的」剩余手填项。
//   → 手填内容永远保留；取消勾选只移除由勾选贡献的那一条；两边同一个人只出现一次。
function mergeRankingOwners(typed,picked,previous){
 const pickedList=[...new Set((picked||[]).map(value=>String(value||'').trim()).filter(Boolean))];
 const pickedKeys=new Set(pickedList.map(value=>value.toLowerCase()));
 const previousKeys=new Set((previous||[]).map(value=>String(value||'').trim().toLowerCase()).filter(Boolean));
 const keep=parseRecipientErpsSafe(typed).filter(erp=>!previousKeys.has(erp.toLowerCase())&&!pickedKeys.has(erp.toLowerCase()));
 return [...pickedList,...keep].join('\n');
}
function syncRankingOwners(){
 let box=$('#rankingOwnerSelect');
 // 手动排名通报只保留“手填 ERP + 群聊”。负责人勾选和模糊搜索只属于自动推送配置。
 if(box){box.hidden=true;box.innerHTML='';box.dataset.stamp='';}
}
function rankingRecipientsSummary(){
 const host=$('#rankingRecipientSummary');if(!host)return;
 const manual=parseRecipientErpsSafe($('#pushRecipient').value),groups=rankingGroupIds();
 host.textContent=manual.length||groups.length
  ?`将发送给 ${manual.length} 位个人、${groups.length} 个群聊：每位个人与每个群聊都收到同一排名范围、同一周期的同一张卡。`
  :'请至少填写一位接收人 ERP 或勾选一个群聊：排名通报卡不按责任对象自动匹配负责人。';
}
// 排名通报卡：接收责任对象／自动匹配负责人一律不出现；个人与群聊同时可选。
function syncRankingRecipients(){
 const box=$('#regionRecipients');if(box)box.hidden=true;
 $('#pushDestinationKind').value='person';
 // 步骤 14.5（需求 10）：从指标整改卡切到排名通报时，这个输入框曾被 syncIndicatorOwners 禁用并清空过，
 // 而它的「无 spec」分支只隐藏负责人下拉、不会再启用输入框 → 排名通报里手填 ERP 点不动。
 // 排名通报的接收人**就是**这个输入框，所以必须在这里显式重新启用。
 $('#pushRecipient').disabled=false;
 $('#pushRecipient').required=false;$('#pushRecipient').closest('label').hidden=false;
 $('#pushRecipient').placeholder='接收人 ERP，可多位（也支持逗号、空格或换行分隔）；可与下方群聊同时勾选';
 syncRankingGroups();
 rankingRecipientsSummary();
}
// 排名通报的负责人勾选区需要人员配置；没读过就顺手读一次（读完后重渲染，避免空列表）。
function ensureRankingOwnersLoaded(){
 if(regionPeople||regionPeopleLoading)return;
 if(typeof refreshRegionPeople!=='function')return;
 Promise.resolve(refreshRegionPeople()).catch(()=>{}).finally(()=>{if(isRankingBulletin())syncRankingOwners();});
}
// 手动排名通报的投递目标：每位手填 ERP 一张卡、每个勾选群聊一张卡；顺序稳定、互不覆盖。
// 每个目标都携带同一份 rankingScope，保证「所有人收到同一排名范围」。
function rankingPushTargets(payload){
 if(payload?.cardType==='bulletin'&&payload.destinationKind!=='group')return null;
 if(!['bulletin','ranking_bulletin'].includes(payload?.cardType))return null;
 const base={...payload,recipientMode:'explicit'};
 return [
  ...[...new Set((payload.recipients||[]).map(v=>String(v||'').trim()).filter(Boolean))].map(erp=>({kind:'person',label:`推送给 ${erp}`,body:{...base,destinationKind:'person',recipient:erp,groupConfigId:'',groupNumber:''}})),
  ...[...new Set(payload.groupIds||[])].map(id=>({kind:'group',label:`推送给群聊 ${rankingGroupLabel(id)}`,body:{...base,destinationKind:'group',groupConfigId:id,groupNumber:rankingGroupNumber(id),recipient:''}})),
 ];
}
function syncRankingScope(load=true){
 let box=$('#rankingScopeBox');
 if(!box){box=document.createElement('div');box.id='rankingScopeBox';box.className='people-region-recipients';box.innerHTML='<label id="rankingScopeLabel"><span id="rankingScopeCaption">限定范围</span><select id="rankingScope" class="control"></select></label><p id="rankingScopeHelp" class="refresh-note"></p><p id="rankingRecipientSummary" class="refresh-note" role="status"></p>';$('#pushLevel').closest('label').after(box);}
 const ranking=isRankingBulletin(),level=$('#pushLevel').value;box.hidden=!ranking;
 const select=$('#rankingScope');if(!ranking){select.disabled=true;select.required=false;return;}
 const rows=rankingScopeRows(level),selected=select.dataset.level===level?select.value:'',first=level==='supervisor'?'全国全部督导':level==='store'?'全国全部门店':'全国全部战区';
 $('#rankingScopeLabel').hidden=level==='region';$('#rankingScopeCaption').textContent=level==='supervisor'?'限定战区':'限定督导';
 select.disabled=level==='region';select.required=false;select.innerHTML=`<option value="">${first}</option>`+rows.map(row=>`<option value="${esc(row.id)}">${esc(row.name)}</option>`).join('');
 select.value=rows.some(row=>row.id===selected)?selected:'';select.dataset.level=level;
 $('#rankingScopeHelp').textContent=level==='region'?'固定对全国全部战区排名；接收人只使用手动填写的 ERP 或所选群聊。':level==='supervisor'?'默认对全国全部督导排名，也可限定某个战区；不会自动匹配该战区负责人。':'默认对全国全部门店排名，也可限定某位督导；不会自动匹配该督导负责人。';
 if(load&&!regionPeople&&!regionPeopleLoading)refreshRegionPeople();
}
function selectedObjectRecipients(level,id){return [...new Set((regionPeople?.data.reviewers||[]).filter(r=>{const normalized=r.routingVersion===5||Array.isArray(r.regionIds)?{...r,objectLevel:'region',objectIds:r.regionIds||[]}:r;return normalized.objectLevel===level&&normalized.objectIds?.includes(id);}).map(r=>r.recipient))].sort();}
function syncRegionRecipients(load=true){
 // 排名通报卡：接收责任对象／自动匹配负责人不出现，改为「手填 ERP + 多选群聊」。
 if(isRankingBulletin()){syncRankingRecipients();return;}
 let box=$('#regionRecipients');if(!box){box=document.createElement('div');box.id='regionRecipients';box.className='people-region-recipients';box.innerHTML='<label id="recipientRegionLabel"><span id="recipientObjectCaption">接收责任对象</span><select id="recipientRegion" class="control"></select></label><div class="matched-recipient-card"><b>已自动匹配的负责人</b><div id="matchedRecipientErps" class="matched-recipient-list" aria-live="polite">选择对象后显示人员配置中的负责人 ERP</div><small>系统会自动发送给这里的负责人；其他接收人只需在上方手动追加。</small></div><p id="regionRecipientList" role="status"></p><button type="button" class="ghost-btn" id="reloadRegionPeople">刷新人员配置</button>';$('#pushRecipient').closest('label').after(box);$('#reloadRegionPeople').onclick=()=>{invalidatePushPreview();refreshRegionPeople(true);};}
 const enabled=isRegionPersonal(),ranking=$('#pushCardType').value==='ranking_bulletin',level=$('#pushLevel').value,label=responsibilityLevels[level]?.[0]||'对象';box.hidden=!enabled;
 if(!enabled){
  $('#recipientRegion').disabled=true;$('#recipientRegion').required=false;
  const indicator=INDICATOR_PUSH_TYPES.includes($('#pushCardType').value),group=$('#pushDestinationKind').value==='group';
  // 指标整改卡走「负责人多选」：手动追加推送人 ERP 隐藏、禁用并清空；其他卡型保持原逻辑。
  if(indicator){$('#pushRecipient').value='';$('#pushRecipient').disabled=true;}
  $('#pushRecipient').required=!group&&!indicator;$('#pushRecipient').closest('label').hidden=group||indicator;return;}
 $('#pushRecipient').required=false;$('#pushRecipient').closest('label').hidden=false;$('#pushRecipient').placeholder='自动匹配负责人；可在此追加 ERP，每行一位（也支持逗号、空格分隔）';
 $('#recipientObjectCaption').textContent=`接收${label}`;$('#recipientRegionLabel').hidden=!ranking;$('#recipientRegion').required=ranking;$('#recipientRegion').disabled=!ranking;
 const select=$('#recipientRegion'),selected=select.value,rows=responsibilityObjects(level),stamp=level+JSON.stringify(rows.map(r=>[r.id,r.name]));if(select.dataset.rows!==stamp){select.innerHTML=`<option value="">请选择接收${label}</option>`+rows.map(r=>`<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('');select.value=rows.some(r=>r.id===selected)?selected:'';select.dataset.rows=stamp;}
 const id=ranking?select.value:$('#pushObject').value,matched=selectedObjectRecipients(level,id);for(const erp of [...excludedRegionRecipients])if(!matched.includes(erp))excludedRegionRecipients.delete(erp);const activeMatched=matched.filter(erp=>!excludedRegionRecipients.has(erp)),manual=parseRecipientErps($('#pushRecipient').value),recipients=[...new Set([...activeMatched,...manual])];$('#matchedRecipientErps').innerHTML=matched.length?matched.map(erp=>excludedRegionRecipients.has(erp)?`<span class="excluded">${esc(erp)} · 已排除 <button type="button" data-restore-recipient="${esc(erp)}">恢复</button></span>`:`<span>${esc(erp)} <button type="button" data-exclude-recipient="${esc(erp)}" aria-label="仅本次排除 ${esc(erp)}">×</button></span>`).join(''):'<em>暂无自动匹配负责人</em>';
 $('#regionRecipientList').textContent=regionPeopleLoading?'正在匹配负责人…':!regionPeople?'尚未读取人员配置，请刷新':!id?`请先选择${label}`:recipients.length?`共 ${recipients.length} 位：${recipients.join('、')}`:`该${label}尚未关联填写人，可在上方手动添加 ERP`;
 if(load&&!regionPeople&&!regionPeopleLoading)refreshRegionPeople();
}
function addRegionPayload(payload){
 // 排名通报卡：层级只决定排名范围，接收人只来自手填 ERP 与勾选群聊。
 if(payload.cardType==='ranking_bulletin')return addRankingPayload(payload);
 if(!isRegionPersonal())return payload;
 if(!regionPeople||regionPeopleLoading)throw Error('人员配置尚未读完，请稍后或刷新');
 const level=payload.objectLevel,id=payload.cardType==='ranking_bulletin'?$('#recipientRegion').value:payload.objectId,manualRecipients=parseRecipientErps($('#pushRecipient').value),matched=selectedObjectRecipients(level,id),excludedRecipients=[...excludedRegionRecipients].filter(erp=>matched.includes(erp)),recipients=[...new Set([...matched.filter(erp=>!excludedRecipients.includes(erp)),...manualRecipients])].sort();
 if(!id)throw Error('请选择用于匹配负责人的对象');if(!recipients.length)throw Error('没有匹配到负责人，请先配置责任人或手动添加 ERP');if(recipients.length>20)throw Error('自动匹配与手动添加合计最多20位 ERP');
 return Object.assign(payload,{recipient:recipients[0],recipients,recipientMode:'responsibility',recipientObjectId:id,autoMatchRecipients:true,manualRecipients,excludedRecipients,peopleRevision:regionPeople.revision,expectedRecipients:recipients});
}
function addRankingPayload(payload){
 if(payload?.cardType!=='ranking_bulletin')return payload;
 const level=payload.objectLevel,scopeId=$('#rankingScope')?.value||'';
 const scope=level==='supervisor'&&scopeId?{type:'region',id:scopeId}:level==='store'&&scopeId?{type:'supervisor',id:scopeId}:null;
 return Object.assign(payload,{recipientMode:'explicit',rankingScope:scope,objectId:'',objectName:'指标排名通报'});
}
function regionPreviewHtml(result){
 regionPreviewDestinations=result.destinations||[];if(!regionPreviewDestinations.length)throw Error('未生成接收人预览');
 return `<label>查看接收人的实际卡片<select class="control" id="regionPreviewPerson">${regionPreviewDestinations.map((d,i)=>`<option value="${i}">${esc(d.recipient)}</option>`).join('')}</select></label><p class="refresh-note">共 ${regionPreviewDestinations.length} 人，每人一张独立卡；切换查看，不会发送。</p><div id="regionPreviewCard">${nativeCardPreview(regionPreviewDestinations[0].card)}</div>`;
}
document.addEventListener('change',e=>{if(e.target.id==='regionPreviewPerson'){const d=regionPreviewDestinations[Number(e.target.value)];if(d)$('#regionPreviewCard').innerHTML=nativeCardPreview(d.card);}if(e.target.closest('#pushForm')){syncRegionRecipients();syncRankingScope();}});
document.addEventListener('input',e=>{if(e.target.id==='pushRecipient')syncRegionRecipients(false);});
// 「×」只把该 ERP 从当前安排里排除：阻止默认与冒泡（按钮本身也是 type=button），
// 只维护同一个排除集合，不修改人员配置、也不影响其他安排；「恢复」从集合里删除。
document.addEventListener('click',e=>{const remove=e.target.closest('[data-exclude-recipient]'),restore=e.target.closest('[data-restore-recipient]');if(!remove&&!restore)return;e.preventDefault();e.stopPropagation();if(remove)excludedRegionRecipients.add(String(remove.dataset.excludeRecipient||'').trim());if(restore)excludedRegionRecipients.delete(String(restore.dataset.restoreRecipient||'').trim());syncRegionRecipients(false);invalidatePushPreview();});
document.addEventListener('push-config-changed',()=>{if(canDo('push.manual'))refreshRegionPeople();});
document.addEventListener('region-people-loaded',()=>{if(typeof populatePushObjects==='function')populatePushObjects($('#pushObject')?.value||'');syncRankingScope(false);syncIndicatorOwners(false);});
function automaticPeopleFor(s){
 // 指标整改卡（产品版／业务版）的接收人只能来自负责人多选：没有对象责任自动匹配，也没有手动追加 ERP。
 if(INDICATOR_PUSH_TYPES.includes(s.cardType))return s.recipients||[];
 if(!['responsibility','region'].includes(s.recipientMode))return s.recipients||[];const level=s.recipientMode==='region'?'region':s.objectLevel,id=s.recipientObjectId||s.recipientRegionId||(s.cardType==='ranking_bulletin'?'':s.objectId),excluded=new Set(s.excludedRecipients||[]),matched=s.autoMatchRecipients===false?[]:[...new Set((autoState.people.reviewers||[]).filter(r=>{const n=r.routingVersion===5||Array.isArray(r.regionIds)?{...r,objectLevel:'region',objectIds:r.regionIds||[]}:r;return n.objectLevel===level&&n.objectIds?.includes(id);}).map(r=>r.recipient))].filter(erp=>!excluded.has(erp));return [...new Set([...matched,...(s.recipients||[])])];}
// v3.5.53（步骤 8）：自动推送安排的「自动匹配负责人」排除。
// 旧实现的事件处理里直接写 `editor.dirty=true`，但 `editor` 是 automation-refresh-ui.js 里
// openAutomationEditor() 的局部变量，在本模块作用域取不到 → 点击「×」抛 ReferenceError，
// update() 不再执行，负责人不会从当前安排消失（安排的脏标记也没置上）。
// 现在改成由调用方注入 onChange 回调，本模块不再依赖外部变量。
function setupAutoRegion(form,s,product,ranking,onChange=()=>{}){
 // 指标整改卡（产品版／业务版）没有「接收责任对象」自动匹配，也没有手动追加推送人 ERP：
 // 接收人只由表单里的负责人多选决定，这里直接原样返回。
 // 数据通报卡与私聊整改卡共用「数据对象 → 负责人」匹配逻辑；排名通报仍只允许显式接收人。
 // 自动匹配人可以从当前安排中逐个排除，手工 ERP 继续作为追加接收人保存。
 if(product||ranking)return item=>item;
 const original=[...form.querySelectorAll('fieldset')].find(f=>f.querySelector('legend')?.textContent==='个人接收人');
 if(original)original.hidden=true;
 const box=document.createElement('fieldset');box.className='auto-options';box.dataset.autoRegion='';box.innerHTML=`<legend>个人接收人</legend><label><input name="autoMatchRecipients" type="checkbox" ${s.autoMatchRecipients!==false?'checked':''}> 自动匹配所选对象负责人</label><label data-auto-object-select><span>接收责任对象</span><select class="control" name="recipientObjectId"></select></label><div class="matched-recipient-card"><b>已自动匹配的负责人</b><div class="matched-recipient-list" data-auto-matched></div><small>点击 × 仅从这条自动推送安排中排除，人员配置不变。</small></div><label>手动追加推送人 ERP（可多位）<textarea class="control" name="manualRecipients" rows="2" placeholder="选填；逗号、空格或换行分隔">${esc((s.recipients||[]).join('\n'))}</textarea></label><p data-auto-region-list role="status"></p><small>到点按最新人员配置匹配，并与手动 ERP 去重；人员变更对后续发送生效。</small>`;original?.after(box);
 const excluded=new Set(s.excludedRecipients||[]),bulletin=s.cardType==='bulletin',autoMatchInput=box.querySelector('input[name=autoMatchRecipients]');
 const autoToggle=autoMatchInput?.closest('label');
 if(bulletin&&autoMatchInput){autoMatchInput.checked=true;autoMatchInput.disabled=true;if(autoToggle)autoToggle.hidden=true;}
 const update=()=>{const level=form.elements.objectLevel.value,label=autoLevels[level]?.[0]||'对象',rows=autoLatestRows(level,form.elements.periodType?.value),select=box.querySelector('select[name=recipientObjectId]'),selected=select.value||s.recipientObjectId||s.recipientRegionId||'';box.querySelector('[data-auto-object-select] span').textContent=`接收${label}`;select.innerHTML=`<option value="">请选择${label}</option>`+rows.map(r=>`<option value="${esc(r.id)}" ${r.id===selected?'selected':''}>${esc(r.name)}</option>`).join('');const id=ranking?select.value:form.elements.objectId?.value,matched=[...new Set((autoState.people.reviewers||[]).filter(r=>{const n=r.routingVersion===5||Array.isArray(r.regionIds)?{...r,objectLevel:'region',objectIds:r.regionIds||[]}:r;return n.objectLevel===level&&n.objectIds?.includes(id);}).map(r=>r.recipient))],manual=parseRecipientErps(form.elements.manualRecipients.value);const activeMatched=matched.filter(erp=>!excluded.has(erp));box.querySelector('[data-auto-matched]').innerHTML=autoMatchInput.checked?(matched.length?matched.map(erp=>excluded.has(erp)?`<span class="excluded">${esc(erp)} · 已删除 <button type="button" data-auto-restore="${esc(erp)}">恢复</button></span>`:`<span>${esc(erp)} <button type="button" aria-label="删除自动匹配接收人 ${esc(erp)}" data-auto-exclude="${esc(erp)}">×</button></span>`).join(''):'<em>所选对象尚未配置负责人</em>'):'<em>已关闭自动匹配</em>';box.querySelector('[data-auto-object-select]').hidden=true;select.disabled=true;select.required=false;box.querySelector('[data-auto-region-list]').textContent=autoMatchInput.checked?(matched.length?`已按所选${label}匹配 ${matched.length} 位负责人；删除后与手动追加 ERP 合并去重，最终 ${new Set([...activeMatched,...manual]).size} 位`:`所选${label}没有配置负责人，不能保存；请先到人员配置补充。`):'已关闭自动匹配，仅使用手动 ERP';};
 box.addEventListener('click',e=>{const remove=e.target.closest('[data-auto-exclude]'),restore=e.target.closest('[data-auto-restore]');if(remove){e.preventDefault();e.stopPropagation();excluded.add(remove.dataset.autoExclude);onChange();update();}if(restore){e.preventDefault();e.stopPropagation();excluded.delete(restore.dataset.autoRestore);onChange();update();}});form.addEventListener('change',()=>queueMicrotask(update));form.elements.manualRecipients.addEventListener('input',update);update();
 return item=>{const manual=parseRecipientErps(form.elements.manualRecipients.value),auto=bulletin||autoMatchInput.checked,id=ranking?box.querySelector('select[name=recipientObjectId]').value:item.objectId;item.recipients=manual;item.autoMatchRecipients=auto;item.excludedRecipients=[...excluded];if(auto){item.recipientMode='responsibility';item.recipientObjectId=id;}else item.recipientMode='explicit';return item;};
}
function setupAutoRankingScope(form,s,onChange=()=>{}){
 if(s.cardType!=='ranking_bulletin')return item=>item;
 const box=document.createElement('fieldset');box.className='auto-options';box.dataset.autoRankingScope='';box.innerHTML='<legend>排名范围</legend><label data-auto-ranking-label><span>限定范围</span><select class="control" name="rankingScopeId"></select></label><p class="refresh-note" data-auto-ranking-help></p>';form.querySelector('.admin-form-grid').after(box);
 const draw=()=>{const level=form.elements.objectLevel.value,rows=level==='supervisor'?autoLatestRows('region',form.elements.periodType.value):level==='store'?autoLatestRows('supervisor',form.elements.periodType.value):[],regions=new Map(autoLatestRows('region',form.elements.periodType.value).map(row=>[row.id,row.name])),select=form.elements.rankingScopeId,current=select.dataset.level===level?select.value:(s.rankingScope?.id||''),first=level==='supervisor'?'全国全部督导':level==='store'?'全国全部门店':'全国全部战区';box.querySelector('[data-auto-ranking-label]').hidden=level==='region';box.querySelector('[data-auto-ranking-label] span').textContent=level==='supervisor'?'限定战区':'限定督导';select.innerHTML=`<option value="">${first}</option>`+rows.map(row=>`<option value="${esc(row.id)}">${esc(level==='store'?`${row.name} · ${regions.get(row.regionId)||row.regionName||'所属战区待补'}`:row.name)}</option>`).join('');select.value=rows.some(row=>row.id===current)?current:'';select.dataset.level=level;box.querySelector('[data-auto-ranking-help]').textContent=level==='region'?'固定对全国全部战区排名。':level==='supervisor'?'默认全国全部督导，可限定某个战区。':'默认全国全部门店，可限定某位督导。';};
 form.addEventListener('change',e=>{if(['objectLevel','periodType'].includes(e.target.name))queueMicrotask(draw);});box.addEventListener('change',onChange);draw();
 return item=>{const id=form.elements.rankingScopeId.value;item.rankingScope=item.objectLevel==='supervisor'&&id?{type:'region',id}:item.objectLevel==='store'&&id?{type:'supervisor',id}:null;item.recipientMode='explicit';return item;};
}

/* Card-mode presentation shared by manual and automatic previews. */
// v3.5.83（用户反馈「手动推送卡片类型下拉是空的」的真实根因）：
//   app.js 的初始会话是占位对象 `{role:'viewer',recipient:''}`（**没有 menu**），页面初始化时
//   syncPushCardMode() 就已经跑过一次：`session.menu?.manualPushTypes` → undefined → `allowed=[]` →
//   `Array.isArray([])` 为真 → 五个 option 被同时 hidden+disabled，下拉变成空白；
//   而 applySession() 拿到真实会话后**没有人再调本函数**，于是登录完成了下拉还一直是空的。
// 现在把「权限尚未加载」与「已加载但无权限」分开：
//   · 未加载 / 未知（拿不到菜单或 manualPushTypes 不是数组）→ **一个 option 都不隐藏、不禁用**；
//   · 已加载且管理员 → 五类全开；
//   · 已加载且角色授权清单非空 → 只隐藏未授权项，并把当前值归到第一项已授权卡片；
//   · 已加载但授权清单为空 → 不隐藏（避免空白下拉），改为全部禁用 + 明确提示。
function pushManualTypesState(session){
 if(session&&session.role==='admin')return {loaded:true,all:true,allowed:null};
 if(Array.isArray(session?.menu?.manualPushTypes))return {loaded:true,all:false,allowed:session.menu.manualPushTypes};
 return {loaded:false,all:false,allowed:null};
}
// 卡片类型下拉旁的加载/错误/无权限状态条：不留空白控件，并提供「重新加载」入口。
function setPushCardTypeStatus(state={}){
 const node=typeof document!=='undefined'?document.getElementById('pushCardTypeStatus'):null;
 if(!node)return;
 if(state.error){
  node.hidden=false;
  node.innerHTML=`${esc(state.message||'卡片类型读取失败，重新加载')}<button type="button" class="ghost-btn" id="pushCardTypeRetry">重新加载</button>`;
  return;
 }
 if(state.busy){node.hidden=false;node.textContent='正在重新读取权限…';return;}
 if(state.empty){
  node.hidden=false;node.textContent='当前角色没有可用的卡片类型：手动推送仅对管理员与已授权角色开放。';return;
 }
 node.hidden=true;node.textContent='';
}
// 会话读取序号：applySession() 会带上当时的 apiReadEpoch；比已应用序号更旧的调用直接忽略，
// 避免「迟到一步的旧会话结果」把已经渲染好的选项再清空（手册 §四.8 的 sequence 保护）。
let appliedPushCardEpoch=-1;
// 每个支持手动填写接收人的卡型各自保存 ERP 草稿：切换卡型不丢已填内容。
var manualErpDrafts={bulletin:'',ranking_bulletin:'',feedback:''};
let lastPushCardType='';
function syncPushCardMode({epoch}={}){
 if(Number.isInteger(epoch)){if(epoch<appliedPushCardEpoch)return;appliedPushCardEpoch=epoch;}
 const session=typeof pushSession==='undefined'?{role:'admin'}:pushSession;
 const state=pushManualTypesState(session),select=$('#pushCardType'),selectedType=select.value;
 // 先按「上一个卡型」存草稿，再进入新卡型的渲染（渲染过程中可能会因为切到指标整改卡而清空输入框）。
 if(lastPushCardType&&lastPushCardType!==selectedType&&Object.hasOwn(manualErpDrafts,lastPushCardType))manualErpDrafts[lastPushCardType]=$('#pushRecipient').value;
 const restricted=state.loaded&&!state.all&&Array.isArray(state.allowed)&&state.allowed.length>0;
 for(const option of select.options){
  const denied=restricted&&!state.allowed.includes(option.value);
  option.hidden=option.disabled=denied;
 }
 // 已加载但没有任何授权卡型：全部禁用而不是隐藏，避免出现空白下拉；并给出明确提示。
 const noCards=state.loaded&&!state.all&&Array.isArray(state.allowed)&&state.allowed.length===0;
 if(noCards)for(const option of select.options)option.disabled=true;
 if(!state.error)setPushCardTypeStatus({empty:noCards});
 if(restricted&&!state.allowed.includes(select.value))select.value=state.allowed[0];
 const type=$('#pushCardType').value,product=INDICATOR_PUSH_TYPES.includes(type),feedback=type==='feedback',ranking=type==='ranking_bulletin',kind=$('#pushDestinationKind');
 if(product){$('#pushLevel').value='region';kind.value='person';}
 $('#pushLevel').disabled=product;
 if(feedback||ranking)kind.value='person';
 [...kind.options].forEach(o=>o.disabled=(feedback||product)?o.value!=='person':false);
 kind.closest('label').hidden=ranking;
 const group=kind.value==='group';
 // 步骤 14.1（需求 8）：只有数据通报卡与排名通报卡支持群聊。其它卡型**彻底清空**群聊选择，
 // 不留残留值（服务端也会按能力矩阵拒收带群聊字段的整改类卡）。
 const groupCapable=type==='bulletin'||ranking;
 if(!groupCapable){const legacy=$('#pushGroup');if(legacy){legacy.value='';legacy.disabled=true;}const multi=$('#pushGroupMulti');if(multi){multi.hidden=true;multi.innerHTML='';multi.dataset.stamp='';}}
 else{const legacy=$('#pushGroup');if(legacy){legacy.disabled=false;legacy.value='';}}
 // 排名通报卡：群聊入口始终可见（便于读取群配置），个人与群聊可以同时选择。
 $('#pushGroupLabel').hidden=ranking?false:!group;$('#pushGroup').required=ranking?false:group;
 $('#pushRecipient').required=ranking?false:!group;$('#pushRecipient').closest('label').hidden=ranking?false:group;
 $('#pushObjectLabel').hidden=ranking||product;$('#pushObject').disabled=ranking||product;
 $('#pushObjectCaption').textContent=feedback?'整改对象':'数据对象（整体指标）';
 $('#pushDeadline').closest('label').hidden=!feedback;$('#pushDeadline').required=false;$('#pushDeadline').disabled=!feedback;
 $('#pushMetrics').closest('fieldset').hidden=type!=='bulletin';
 $('#pushModeHelp').textContent=product?(type==='business_feedback'?'按业务指标负责人关联指标生成一张可切换卡；按战区展示前三／后三，仅后三中未达目标的指标填写原因和整改方式。':'按产品负责人关联指标生成一张可切换卡；按战区展示前三／后三，仅后三中未达目标的指标填写原因和整改方式。'):ranking?'适用指标合并一张总表，每页6行，可发个人或群聊；前三表扬、后三提醒。仅通报，整改另发私聊卡。':feedback?'逐指标计算所选对象的全国同层级排名；全国前三表扬，全国后三填写原因和整改计划，其它名次不进入卡片。':'仅推送所选战区、督导或门店自身的整体指标，不展开下属门店；可勾选指标，无需填写反馈。';
 $('#pushNotes').placeholder=feedback?'补充本次整改要求（选填）':'补充本次通报说明（选填）';
 syncRegionRecipients();
 syncRankingScope();
 syncIndicatorOwners();
 // 需求 9：负责人勾选区只属于排名通报卡——切到别的卡型必须一并收起，否则会残留在页面上。
 syncRankingOwners();
 syncRankingGroups();
 // 回到本卡型时把它的 ERP 草稿还原（指标整改卡会清空输入框，但草稿留在 manualErpDrafts 里）。
 if(lastPushCardType!==type&&Object.hasOwn(manualErpDrafts,type)&&$('#pushRecipient').disabled===false)$('#pushRecipient').value=manualErpDrafts[type];
 lastPushCardType=type;
}

// 「卡片类型读取失败，重新加载」：重新拉一次会话与目录（loadSession 由 role-ui.js 提供）。
document.addEventListener('click',event=>{
 if(event.target?.id!=='pushCardTypeRetry')return;
 event.preventDefault();
 setPushCardTypeStatus({busy:true});
 if(typeof loadSession==='function')loadSession();
 else if(typeof location!=='undefined')location.reload();
});
// 对象层级变化只刷新「限定范围」与摘要，绝不清空已填 ERP 与已勾选群聊。
$('#pushLevel').addEventListener('change',()=>{if(isRankingBulletin()){syncRankingScope();syncRankingGroups();rankingRecipientsSummary();}});
// 接收人输入／勾选只更新摘要；范围与接收人互不联动。
document.addEventListener('input',event=>{
 if(!isRankingBulletin())return;
 if(event.target?.id==='pushRecipient')return rankingRecipientsSummary();
 // 需求 9：负责人勾选区按 ERP 模糊搜索——只切换已渲染行的显隐，不重渲染（避免丢搜索词与焦点）。
 const search=event.target?.closest?.('[data-ranking-owner-search]');if(!search)return;
 const box=search.closest('#rankingOwnerSelect');if(!box)return;
 const query=String(search.value||'').trim();
 for(const label of box.querySelectorAll('[data-ranking-owner-list] label'))label.hidden=!rankingOwnerMatches(label.textContent,query);
});
document.addEventListener('change',event=>{
 if(event.target?.closest?.('#pushGroupMulti')){rememberManualGroupDraft();const selected=currentGroupDraft().size,count=$('#pushGroupMulti summary small');if(count)count.textContent=selected?`已选 ${selected} 个`:'尚未选择';if(isRankingBulletin())rankingRecipientsSummary();return;}
 if(!isRankingBulletin())return;
 // 需求 9：勾选／取消负责人 = 把「上一次由勾选贡献的 ERP」整批替换掉，手填内容原样保留。
 const box=event.target?.closest?.('#rankingOwnerSelect');if(!box)return;
 if(!event.target.matches?.('input[name=rankingOwnerErps]'))return;
 const previous=String(box.dataset.picked||'').split('\n').filter(Boolean);
 const picked=[...box.querySelectorAll('input[name=rankingOwnerErps]:checked')].map(node=>node.value);
 box.dataset.picked=picked.join('\n');
 $('#pushRecipient').value=mergeRankingOwners($('#pushRecipient').value,picked,previous);
 rankingRecipientsSummary();
});
function automaticPreviewHtml(d){return nativeCardPreview(d.card,d.cards);}

syncPushCardMode();

function compactBulletin(d){return `<div class="wf-card-preview"><div class="wf-card-cover"><small>数据通报 · 完整紧凑版</small><h3>${esc(d.objectName)}</h3><span>${esc(d.period)} · ${esc(d.dataNotice||'当前周期数据')}</span></div><div class="wf-card-content"><div class="summary-stats"><span>${d.items.length} 项指标</span><span>只看数据 · 无需反馈</span></div><div class="compact-metrics">${d.items.map(m=>`<article class="wf-preview-item"><small>${esc(m.system)}</small><h4>${esc(m.name)}</h4><div class="wf-preview-value">${m.value==null?'—':Number(m.value).toFixed(2)}<small>${m.unit==='number'?'':'%'}</small></div><p>${esc(({pass:'已达标',fail:'待改善',missing:'数据缺失',unconfigured:'未配置规则'})[m.assessment.kind]||m.assessment.label)}</p></article>`).join('')}</div><p class="wf-card-note">展示所选对象的指标数据，不要求整改反馈。</p></div></div>`;}

// refresh-native-auto-preview-v1
