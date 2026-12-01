/* Render only native cardData returned by the server. No callback or submission is executed.
   平台预览唯一渲染入口：京ME 发出去的是什么结构，这里就渲染什么结构（同一份 cardData），
   不再有第二套「模拟卡」HTML。组件词汇表与 src/native-layout.js 一一对应：
   header(theme) / me_md(small|large) / column_set / column(底色·圆角·内边距·对齐) / hr / table / input / date_picker / buttons。 */
function nativeCardPreview(card,pages){
 const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 // 执行手册 §10.7.2：整改卡因内容过长分成 N 张时，N 张是**N 条独立送达的消息**，
 // 预览必须按最终发送计划把全部分片逐张并列展示（带序号与各张指标数），
 // 不能像旧的「一指标一页」分页那样把后面的藏起来，也不能再写死「两张」。
 // 判定只看 entries 是否带分片标识，与旧分页结构互不影响。
 if(Array.isArray(pages)&&pages.some(p=>Number(p?.partTotal)>1))
  return `<div class="native-part-deck">${pages.map(p=>`<section class="native-part" data-native-part="${h(p.partIndex)}/${h(p.partTotal)}"><p class="native-part-label">第 ${h(p.partIndex)}/${h(p.partTotal)} 张${Number.isFinite(Number(p?.itemCount))?` · 共 ${h(p.itemCount)} 项指标`:''} · 同一整改任务，各张都要各自提交</p>${nativeCardPreview(p.card)}</section>`).join('')}</div>`;
 // 多页卡（产品指标卡一指标一页）没有单张 card，只有 cards；先判 pages，否则会误报「未收到真实卡片结构」。
 if(Array.isArray(pages)&&pages.length)return `<div class="native-page-deck">${pages.map((p,i)=>`<div data-native-page="${h(p.itemId)}" ${i?'hidden':''}>${nativeCardPreview(p.card)}</div>`).join('')}</div>`;
 if(!card?.header||!Array.isArray(card.elements))return '<div class="empty">未收到真实卡片结构，请重新预览。</div>';
 const content=v=>typeof v==='string'?v:v?.content??'';
 // 反转义占位用控制字符常量构造，源码里不写裸控制字符。
 const MARK=String.fromCharCode(1),END=String.fromCharCode(2),MARK_RE=new RegExp(`${MARK}(\\d+)${END}`,'g');
 function markdown(value){
  const tokens=[];
  let text=String(value??'').replace(/\\([\\*`\[\]])/g,(_,ch)=>{tokens.push(h(ch));return `${MARK}${tokens.length-1}${END}`;});
  text=text.replace(/&(?:amp|lt|gt);/g,x=>({'&amp;':'&','&lt;':'<','&gt;':'>'}[x]));
  text=h(text).replace(/\*\*([^\n]*?)\*\*/g,'<strong>$1</strong>').replace(/`([^`\n]+)`/g,'<code>$1</code>').replace(/\r?\n/g,'<br>');
  return text.replace(MARK_RE,(_,n)=>tokens[Number(n)]||'');
 }
 const colors=new Set(['default','wathet','turquoise','yellow','carmine','gray']);
 // 与 src/native-layout.js 的 theme 取值一致：blue（默认）/ green（改善）/ red（下降）。
 const themes=new Set(['blue','green','red','wathet','turquoise','carmine','yellow','gray']);
 const gaps={extra_small:'4px',small:'6px',default:'10px',medium:'10px',large:'14px'};
 const gapFor=v=>gaps[v]||gaps.small;
 const align=v=>['left','center','right'].includes(v)?v:'left';
 const vAlign=v=>v==='center'?' native-middle':v==='bottom'?' native-bottom':'';
 const padOk=v=>/^(\d{1,2}px)( \d{1,2}px){0,3}$/.test(String(v||''));
 // column 的 width 只在 column_set 里当轨道宽度用；与京ME一致，只接受 px 值。
 const trackWidth=v=>/^\d{1,3}px$/.test(String(v||''))?`${Math.min(240,Math.max(40,parseInt(v)))}px`:null;
 const headerTheme=theme=>themes.has(theme)?theme:'blue';
 function element(n,depth=0){
  if(!n||typeof n!=='object'||depth>16)return '';
  if(n.tag==='hr')return '<hr>';
  if(n.tag==='text'||n.tag==='plain_text')return `<div class="native-text">${h(content(n.content))}</div>`;
  if(n.tag==='me_md')return `<div class="native-md native-size-${['small','large'].includes(n.font_size)?n.font_size:'default'} native-align-${align(n.horizontal_align)}">${markdown(n.content)}</div>`;
  if(n.tag==='table'){
   const cols=Array.isArray(n.columns)?n.columns:[],rows=Array.isArray(n.rows)?n.rows:[],size=Math.min(10,Math.max(1,Number.isInteger(n.page_size)?n.page_size:5)),pages=Math.max(1,Math.ceil(rows.length/size));
   const width=c=>/^\d{2,3}px$/.test(c.width)&&parseInt(c.width)>=80&&parseInt(c.width)<=600?c.width:'auto';
   return `<div class="native-table-wrap" data-page-size="${size}" data-table-page="0"><div class="native-table-scroll" tabindex="0" aria-label="排名表格，可横向滚动"><table class="native-rank-table" data-native-tag="table"><thead><tr>${cols.map(c=>`<th scope="col" style="min-width:${width(c)}" class="native-align-${align(n.header_style?.text_align||c.horizontal_align)}">${h(content(c.display_name))}</th>`).join('')}</tr></thead><tbody>${rows.map((r,i)=>`<tr ${i>=size?'hidden':''}>${cols.map(c=>`<td class="native-align-${align(c.horizontal_align||n.header_style?.text_align)}">${c.data_type==='me_md'?markdown(r[c.name]):h(r[c.name])}</td>`).join('')}</tr>`).join('')}</tbody></table></div><nav class="native-table-pager" aria-label="表格分页"><button type="button" data-table-step="-1" disabled aria-label="上一页">← 上一页</button><span role="status" aria-live="polite">1 / ${pages} 页 · 共 ${rows.length} 行</span><button type="button" data-table-step="1" ${pages<=1?'disabled':''} aria-label="下一页">下一页 →</button></nav></div>`;
  }
  if(n.tag==='column_set'){
   const cols=Array.isArray(n.columns)?n.columns:[],tracks=cols.map(c=>trackWidth(c.width)||`minmax(0,${Math.min(10,Math.max(.1,Number(c.weight)||1))}fr)`).join(' '),date=cols.some(c=>(c.elements||[]).some(x=>x.tag==='date_picker'||(x.tag==='input'&&String(x.element_id).endsWith('_date'))));
   return `<div class="native-columns${date?' native-date-row':''}" data-native-tag="column_set" style="grid-template-columns:${tracks};gap:${gapFor(n.horizontal_spacing)}">${cols.map(c=>element(c,depth+1)).join('')}</div>`;
  }
  if(n.tag==='column'){
   const pad=padOk(n.padding)?` style="padding:${n.padding}"`:'';
   return `<div class="native-column native-bg-${colors.has(n.background_style)?n.background_style:'default'} native-align-${align(n.horizontal_align)}${vAlign(n.vertical_align)}${n.round_rect===false?' native-square':''}${String(n.padding)==='0px'?' native-no-padding':''}"${pad}>${(n.elements||[]).map(c=>element(c,depth+1)).join('')}</div>`;
  }
  if(n.tag==='input')return `<label class="native-field"><textarea rows="${Math.min(5,Math.max(1,Number(n.max_rows)||1))}" maxlength="${Math.max(1,Number(n.max_length)||1000)}" aria-label="${h(content(n.placeholder))}" data-native-element-id="${h(n.element_id)}" placeholder="${h(content(n.placeholder))}"${n.disable||n.disabled?' disabled':''}>${h(content(n.default_value))}</textarea></label>`;
  if(n.tag==='select')return `<label class="native-field"><select aria-label="${h(content(n.placeholder))}" data-native-element-id="${h(n.element_id)}"${n.disable?' disabled':''}><option value="">${h(content(n.placeholder))}</option>${(n.options||[]).map(option=>`<option value="${h(option.option_name)}">${h(option.content)}</option>`).join('')}</select></label>`;
  // 只读兼容历史预览数据；新卡统一生成京ME真实协议的 `select`。
  if(n.tag==='select_static')return `<label class="native-field"><select aria-label="${h(content(n.placeholder))}" data-native-element-id="${h(n.element_id)}"${n.disable||n.disabled?' disabled':''}><option value="">${h(content(n.placeholder))}</option>${(n.options||[]).map(option=>`<option value="${h(option.value)}">${h(content(option.text))}</option>`).join('')}</select></label>`;
  if(n.tag==='date_picker')return `<label class="native-date"><input type="date" aria-label="预计完成日期" data-native-element-id="${h(n.element_id)}" value="${/^\d{4}-\d{2}-\d{2}$/.test(n.initial_date||'')?n.initial_date:''}"${n.disabled||n.disable?' disabled':''}></label>`;
  if(n.tag==='buttons')return `<div class="native-buttons">${(n.buttons||[]).map(b=>{const a=b.action||b.behavior?.extra,nav=a?.action==='wf_product_focus'&&/^m\d+$/.test(a.targetItemId||'');return `<button type="button" class="native-button ${['primary','blue'].includes(b.type)?'native-button-primary':''}" ${nav?`data-native-target="${h(a.targetItemId)}"`:'disabled'} title="${nav?'仅切换预览，不提交':'预览不提交、不发送'}">${h(content(b.text))}</button>`;}).join('')}</div>`;
  return `<p class="native-unsupported">此组件暂不支持网页预览：${h(n.tag||'未知')}，请以京ME实际显示为准。</p>`;
 }
 return `<article class="native-card native-theme-${headerTheme(card.header.theme)}" data-card-layout="native-product-v1"><header><small>${h(content(card.header.label))}</small><h3>${h(content(card.header.title))}</h3><p>${h(content(card.header.subtitle))}</p></header><section class="native-body">${card.elements.map(n=>element(n)).join('')}</section><footer>与正式推送共用卡片内容和组件。输入仅供预览，不保存、不发送；京ME客户端字体和间距可能略有差异。</footer></article>`;
}
if(typeof document!=='undefined')document.addEventListener('click',event=>{
 const step=event.target.closest('[data-table-step]');
 if(step){
  const wrap=step.closest('.native-table-wrap');if(!wrap||step.disabled)return;
  const rows=[...wrap.querySelectorAll('tbody > tr')],size=Number(wrap.dataset.pageSize),pages=Math.max(1,Math.ceil(rows.length/size)),page=Math.max(0,Math.min(pages-1,Number(wrap.dataset.tablePage)+Number(step.dataset.tableStep)));
  event.preventDefault();wrap.dataset.tablePage=String(page);rows.forEach((r,i)=>r.hidden=i<page*size||i>=(page+1)*size);
  wrap.querySelector('[role="status"]').textContent=(page+1)+' / '+pages+' 页 · 共 '+rows.length+' 行';
  wrap.querySelector('[data-table-step="-1"]').disabled=page===0;wrap.querySelector('[data-table-step="1"]').disabled=page===pages-1;return;
 }

 const b=event.target.closest('[data-native-target]'),deck=b?.closest('.native-page-deck');if(!deck)return;
 const target=[...deck.children].find(p=>p.dataset.nativePage===b.dataset.nativeTarget);if(!target)return;
 event.preventDefault();for(const page of deck.children)page.hidden=page!==target;
});
