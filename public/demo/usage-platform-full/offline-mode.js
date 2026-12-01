(()=>{
 const accounts=[
  ['demo.owner','最高权限管理员（完整系统）'],
  ['demo.region','战区负责人（示例战区）'],
  ['demo.product','产品指标负责人'],
  ['demo.business','业务指标负责人'],
  ['demo.multi','产品＋业务多角色']
 ];
 const headers={'content-type':'application/json','x-requested-with':'usage-dashboard'};
 async function session(){try{return await fetch('/api/viewer/session',{headers:{'x-requested-with':'usage-dashboard'}}).then(r=>r.json())}catch{return {loggedIn:false}}}
 async function login(erp){
  await fetch('/api/viewer/logout',{method:'POST',headers,body:'{}'}).catch(()=>{});
  const response=await fetch('/api/viewer/login',{method:'POST',headers:{...headers,'x-user-erp':erp},body:JSON.stringify({erp})});
  if(!response.ok)throw new Error((await response.json().catch(()=>({}))).error||'角色切换失败');
  localStorage.setItem('offline-demo-erp',erp);location.reload();
 }
 function mount(current){
  if(document.querySelector('.offline-role-switch'))return;
  const bar=document.createElement('aside');bar.className='offline-role-switch';bar.setAttribute('aria-label','离线角色切换');
  bar.innerHTML=`<strong>离线演示</strong><label><span class="sr-only">当前角色</span><select aria-label="切换演示角色">${accounts.map(([erp,label])=>`<option value="${erp}" ${erp===current?'selected':''}>${label} · ${erp}</option>`).join('')}</select></label><small>仅本地模拟，不发送京ME</small><span role="status" hidden></span>`;
  const select=bar.querySelector('select'),status=bar.querySelector('[role=status]');
  select.addEventListener('change',async()=>{select.disabled=true;status.hidden=false;status.textContent='正在切换角色…';try{await login(select.value)}catch(error){status.textContent=error.message;select.disabled=false}});
  document.body.append(bar);
 }
 function selectPopulatedPeriod(attempt=0){
  if(attempt>20)return;
  const type=document.querySelector('#periodType');
  if(!type){setTimeout(()=>selectPopulatedPeriod(attempt+1),300);return}
  if(type.value!=='month'){
   type.value='month';type.dispatchEvent(new Event('change',{bubbles:true}));
   setTimeout(()=>selectPopulatedPeriod(attempt+1),500);return;
  }
  const period=document.querySelector('#dataMonth');
  if(!period||![...period.options].some(option=>option.value==='2026-07')){
   setTimeout(()=>selectPopulatedPeriod(attempt+1),300);return;
  }
  if(period.value!=='2026-07'){
   period.value='2026-07';period.dispatchEvent(new Event('change',{bubbles:true}));
  }
  setTimeout(()=>selectPopulatedPeriod(attempt+1),500);
 }
 document.addEventListener('DOMContentLoaded',async()=>{
  const current=await session(),preferred=localStorage.getItem('offline-demo-erp')||accounts[0][0];
  if(!current.loggedIn){try{await login(preferred)}catch(error){console.error('[offline-login]',error)};return}
  mount(current.erp||preferred);selectPopulatedPeriod();
 });
})();
