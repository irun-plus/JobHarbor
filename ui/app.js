'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const icons={
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 inbox:'M3 14l3-10h12l3 10v6H3z M3 14h5l2 3h4l2-3h5',
 clock:'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9 M12 7v5l3 2',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21a8 7 0 0 1 16 0',
 down:'M12 3v12m-5-5 5 5 5-5 M4 16v5h16v-5',
 plug:'M9 3v5m6-5v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4',
 exit:'M10 4H4v16h6 M9 12h12l-5-5m5 5-5 5',
 plus:'M4 12h16 M12 4v16',arrow:'M6 18 18 6M6 6h12v12', close:'M6 6l12 12M6 18 18 6',
 send:'M3 10 21 3l-7 18-3-8z M11 13 21 3',
 star:'m12 3 2.8 6 6.2.7-4.6 4.6 1.2 6.3-5.6-3-5.6 3 1.2-6.3L3 9.7 9.2 9z',
 chat:'M21 11a9 8 0 0 1-9 8l-3-.4L4 21l.8-5.1A9 8 0 1 1 21 11M8 11h.1M12 11h.1M16 11h.1',
 bag:'M3 7h18v13H3zM8 7V4h8v3M3 12q9 4 18 0M12 13v3'
};
function icon(k){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>'}
$$('[data-icon]').forEach(x=>x.insertAdjacentHTML('afterbegin',icon(x.dataset.icon)));
const e=x=>String(x??'').replace(/[&<>"']/g,s=>'&#'+s.charCodeAt(0)+';');
const token=location.hash.slice(1)||sessionStorage.getItem('access');
sessionStorage.setItem('access',token);history.replaceState(null,'','/');
const dialog=$('#modal');
let state,page='home',filter='',sort='score',query='',index=0,tid;
const actions={};
function toast(msg){
 const el=dialog.open?$('#info'):$('#toast');
 el.textContent=msg;el.classList.add('show');
 clearTimeout(tid);tid=setTimeout(()=>{el.textContent='';el.classList.remove('show')},4000)
}
async function api(action,data={},file){
 const resp=await fetch('/'+action,{method:'POST',headers:{'X-Harbor':token,'X-Name':encodeURIComponent(file?.name||'')},body:file||JSON.stringify(data)});
 if(!resp.ok)throw Error((await resp.json()).error);
 return action==='export'?resp.blob():resp.json();
}
function modal(title,body){
 $('#toast').classList.remove('show');
 dialog.innerHTML='<div class="between"><h2>'+e(title)+'</h2><button class="close" aria-label="关闭" data-action="close">'+icon('close')+'</button></div>'+body+'<div role="status" id="info" class="danger"></div>';
 if(!dialog.open)dialog.showModal();
}
const art='<svg class="art" viewBox="0 0 280 140" aria-hidden="true"><circle cx="142" cy="73" r="67" fill="#eaf7f3"/><circle cx="182" cy="42" r="17" fill="#ffc771"/><path d="M37 99l41-31 34 31 34-28 33 12 35-22 35 38" fill="#cfeae3"/><path d="M18 101h244l-43 13-65 13-63-4-48-10z" fill="#aae3d8"/><path d="M138 22v66H88z" fill="#169983"/><path d="M145 39v50h40z" fill="#68cfb9"/><path d="M80 94h116l-16 15h-82z" fill="#134942"/><path d="M141 23l24 6-24 6z" fill="#fa9b62"/><path d="M147 114h43m-97 3h38m65-10h18m-137 1H58M74 43q7-3 12 4 3-7 10-7m-37 16q5-2 9 2 3-5 8-5" fill="none" stroke="#439f94" stroke-width="2.5" stroke-linecap="round"/></svg>';
function go(next){
 page=next;index=0;query='';filter='';sort=next==='history'?'recent':'score';render()
}
function render(){
 const {jobs,profile:p}=state;
 $('#count').textContent=jobs.filter(j=>j.stage==='待审核').length;
 $$('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
 $('#title').textContent=({home:'投递看板',review:'待我审核',history:'跟进记录',profile:'求职档案'})[page];
 const date=new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'});
 $('#subtitle').textContent=({home:date+'　·　'+(p.roles?'目标方向　'+p.roles:'设置求职档案，按你的偏好排列岗位'),review:'逐个核对匹配理由，再决定是否沟通',history:'查看已处理岗位，记录回复、面试与下一步',profile:'资料保存在本机，多个关键词用逗号分隔'})[page];
 if(page==='profile')return profile(p);
 const stats=[['全部岗位',jobs.length,'bag'],['优先审核',jobs.filter(j=>j.recommended&&j.stage==='待审核').length,'star'],['沟通中',jobs.filter(j=>['已沟通','已发简历','已回复'].includes(j.stage)).length,'chat'],['面试中',jobs.filter(j=>j.stage==='面试').length,'clock']];
 const metrics=stats.map(([k,n,i],ix)=>`<div class="metric"><div class="tile c${ix}">${icon(i)}</div><div><p>${k}</p><strong>${n}</strong></div></div>`).join('');
 const opts=(page==='review'?[]:state.stages.slice(page==='history'?1:0)).map(s=>'<option>'+s+'</option>').join('');
 $('#content').innerHTML=(page==='home'?'<div class="metrics">'+metrics+'</div>':'')+`
 <div class="card"><div class="between toolbar"><h2>岗位列表<span id="total"></span></h2>
 <div class="row"><input type="search" aria-label="搜索职位或公司" id="q" placeholder="搜索职位或公司" value="${e(query)}">
 <select id="filter" aria-label="筛选"><option value="">全部状态</option><option>优先匹配</option><option>已排除</option>${opts}</select>
 <select id="sort" aria-label="排序"><option value="score">匹配分优先</option><option value="recent">最近更新</option></select></div></div>
 <div id="list"></div></div>`;
 $('#q').oninput=ev=>{query=ev.target.value;index=0;list()};
 $('#filter').value=filter;$('#sort').value=sort;
 $('#filter').onchange=ev=>{filter=ev.target.value;index=0;list()};
 $('#sort').onchange=ev=>{sort=ev.target.value;index=0;list()};
 list();
}
function list(){
 const jobs=state.jobs.filter(j=>(page==='home'||(j.stage==='待审核')===(page==='review'))&&
 (!filter||j.stage===filter||(filter==='优先匹配'&&j.recommended)||(filter==='已排除'&&j.warnings.length))&&
 (j.title+' '+j.company+' '+j.city).toLowerCase().includes(query.trim().toLowerCase()));
 if(sort==='score')jobs.sort((a,b)=>Number(!!a.warnings.length)-Number(!!b.warnings.length)||b.points-a.points);
 $('#total').textContent=jobs.length+' 个';
 if(!jobs.length){
 $('#list').innerHTML=state.jobs.length?'<div class="empty"><h3>暂无符合条件的岗位</h3></div>':
 '<div class="empty">'+art+'<h2>从第一个心仪岗位开始</h2><p>通过浏览器扩展收集 BOSS 直聘职位，或手动添加岗位。</p><div class="row"><button data-action="profile">设置求职档案</button><button class="primary" data-action="connect">连接浏览器</button></div></div>';
 return;
 }
 const pages=Math.ceil(jobs.length/12);
 index=Math.max(0,Math.min(index,pages-1));
 $('#list').innerHTML=`<div class="scroll"><table><thead><tr><th>职位 / 公司</th><th>薪资 / 城市</th><th>匹配分</th><th>进度</th><th>最近更新</th><th>操作</th></tr></thead><tbody>`+
 jobs.slice(index*12,index*12+12).map(j=>`<tr data-job="${j.id}"><td><div class="row"><span class="avatar c${(j.company||j.title).charCodeAt(0)%4}">${e([...(j.company||j.title)][0])}</span><div><b title="${e(j.title)}">${e(j.title)}</b><p>${e(j.company||'公司待补充')}</p></div></div></td>
 <td>${e(j.salary||'待核实')}<p>${e(j.city||'—')}</p></td>
 <td>${j.warnings.length?'<span class="pill neutral">已排除</span>':'<span class="score">'+j.points+'</span><div class="bar"><div style="width:'+j.points+'%"></div></div>'}</td>
 <td><span class="pill ${j.stage==='待审核'?'pending':['已结束','已跳过'].includes(j.stage)?'neutral':j.stage==='面试'?'blue':''}">${j.stage}</span></td>
 <td class="dim">${j.updated.slice(5,16).replace('T',' ')}</td><td><button>查看详情</button></td></tr>`).join('')+
 '</tbody></table></div>'+(pages>1?`<div class="between pager"><button data-action="prev">上一页</button>${index+1} / ${pages}<button data-action="next">下一页</button></div>`:'');
}
function field(key,title,value='',hint='',type='text'){
 return `<label>${title}<input name="${key}" type="${type}" value="${e(value)}" placeholder="${e(hint)}" ${type==='number'?'min="0" max="'+(key==='threshold'?100:1000)+'"':''} ${key==='title'?'required':''}></label>`;
}
const area=(key,title,val='',rows=3)=>`<label class="wide">${title}<textarea rows="${rows}" name="${key}">${e(val)}</textarea></label>`;
function profile(p){
 $('#content').innerHTML=`<form class="card" id="profile"><div class="between"><h2>简历与技能</h2><button type="button" data-action="upload">导入简历</button></div>
 <input hidden type="file" id="file" accept=".docx,.pdf,.txt,.md"><input type="hidden" name="name" value="${e(p.name)}">
 <p id="fileLabel">${e(p.name||'支持 PDF、DOCX、TXT 和 Markdown，最大 10 MB')}</p>
 <div class="fields">${field('roles','目标岗位',p.roles,'如 算法工程师，计算机视觉')}${field('skills','技能关键词',p.skills,'导入简历后可编辑')}
 ${area('intro','打招呼时的个人介绍（选填）',p.intro,2)}</div>
 <details><summary>查看或修改简历文本</summary>${area('resume','仅保留提取的文字，不保存附件',p.resume,7)}</details>
 <hr><h2>匹配偏好</h2><div class="fields">${field('city','意向城市',p.city,'不限')}${field('salary','最低月薪（K）',p.salary,'','number')}
 ${field('experience','接受的经验要求',p.experience,'如 在校/应届，经验不限')}${field('education','接受的学历要求',p.education,'如 本科，硕士，学历不限')}
 ${field('exclude','排除词或公司',p.exclude,'如 外包，培训')}${field('threshold','优先匹配分数线',p.threshold,'','number')}</div>
 <p>分数来自职位名称、技能、城市等规则。排除项保留在列表末尾，缺失的信息请在职位页核实。</p>
 <hr>${field('model','本地 Ollama 模型（可选）',p.model)}
 <p>仅在职位详情中主动分析时，将简历和岗位文本发送至本机 Ollama 服务。</p>
 <div class="between" style="margin-top:22px"><button type="button" class="text danger" data-action="clear">清除简历草稿</button><button class="primary">保存并重新匹配</button></div></form>`;
 const form=$('#profile'),f=form.elements;
 $('#file').onchange=async ev=>{
  const file=ev.target.files[0];if(!file)return;
  try{
   if(file.size>10000000)throw Error('文件超过 10 MB');
   const obj=await api('resume',{},file);
   for(const k in obj)f.namedItem(k).value=obj[k];
   $('#fileLabel').textContent=obj.name;toast('已提取，请核对技能后保存');
  }catch(err){toast(err.message)}
 };
 form.onsubmit=async ev=>{
  ev.preventDefault();state=await api('profile',Object.fromEntries(new FormData(form)));go('home');toast('档案已保存，匹配分已更新');
 };
}
function details(id){
 const j=state.jobs.find(x=>x.id===id);
 const tags=(j.warnings.length?j.warnings:j.hits).map(t=>'<span class="pill">'+e(t)+'</span>').join('');
 modal(j.title,`<p>${[j.company,j.city,j.salary,j.experience,j.education].filter(Boolean).map(e).join(' · ')}</p>
 <div class="notice"><b>${j.warnings.length?'已排除':'规则匹配 '+j.points+' 分'}</b>　${tags||'暂无关键词匹配，请核对档案与职位描述'}</div>
 <details><summary>职位描述</summary><div class="pre">${e(j.detail||'可通过浏览器扩展再次收集该职位的详情页，补充职位描述。')}</div></details>
 <div class="between"><h3>沟通草稿</h3><button class="text" id="ai">本地 AI 分析</button></div><div class="pre" id="analysis"></div>
 <textarea id="draft" rows="3">${e(j.greeting)}</textarea>
 <div class="row" style="margin-top:10px"><button data-action="copy">复制招呼语</button><button class="primary" id="open">${j.url?'打开岗位，立即沟通':'打开 BOSS 聊天'}</button></div>
 <p style="margin-top:8px">在平台确认发送后，请在下方更新进度。这里不会自动联系招聘方。</p>
 <hr><label>当前进度<select id="stage">${state.stages.map(s=>'<option '+(s===j.stage?'selected':'')+'>'+s+'</option>').join('')}</select></label>
 <h3>跟进备注</h3><textarea rows="2" id="note" maxlength="3000" placeholder="记录回复、附件版本或面试时间">${e(j.note)}</textarea>
 <div class="between" style="margin-top:18px"><button class="danger text" id="remove">删除岗位</button><button id="save" class="primary">保存进度</button></div>`);
 $('#open').onclick=()=>window.open(j.url||'https://www.zhipin.com/web/geek/chat','_blank','noopener,noreferrer');
 $('#ai').onclick=async ev=>{
  const button=ev.target,box=$('#analysis');button.disabled=true;box.textContent='正在请求本地模型…';
  try{box.textContent=(await api('ai',{id})).text}catch(err){box.textContent=err.message}finally{button.disabled=false}
 };
 $('#save').onclick=async()=>{
  state=await api('update',{id,stage:$('#stage').value,note:$('#note').value});
  dialog.close();render();toast('跟进记录已保存')
 };
 $('#remove').onclick=async()=>{
  if(!confirm('删除该岗位及其备注？'))return;
  state=await api('delete',{id});dialog.close();render();toast('已删除')
 };
}
Object.assign(actions,{
 close:()=>dialog.close(),
 profile:()=>go('profile'),
 upload:()=>$('#file').click(),
 clear:()=>{
  for(const name of ['name','resume','skills','intro'])$('#profile').elements.namedItem(name).value='';
  $('#fileLabel').textContent='保存档案后清除简历文本、技能和个人介绍';
 },
 copy:async()=>{await navigator.clipboard.writeText($('#draft').value);toast('已复制，请在聊天窗口核对后发送')},
 prev:()=>{index--;list()},next:()=>{index++;list()},
 search:()=>{
  const keyword=state.profile.roles.split(/[,，、；;]/)[0];
  window.open('https://www.zhipin.com/web/geek/job?query='+encodeURIComponent(keyword),'_blank','noopener,noreferrer')
 },
 add:()=>{
  modal('添加岗位',`<form id="new"><div class="fields">
  ${field('title','职位名称 *')}${field('company','公司名称')}${field('salary','薪资范围','','如 15-25K')}${field('city','工作城市')}
  ${field('experience','工作经验')}${field('education','学历要求')}
  <div class="wide">${field('url','BOSS 直聘职位链接','','https://www.zhipin.com/job_detail/…','url')}</div>
  ${area('detail','职位描述','',5)}</div><button class="primary">保存岗位</button></form>`);
  $('#new').onsubmit=async ev=>{
   ev.preventDefault();const result=await api('import',{jobs:[Object.fromEntries(new FormData(ev.target))]});
   state=await api('state');dialog.close();go('home');toast(result.added?'岗位已添加':'岗位已存在，未重复添加')
  };
 },
 connect:()=>{
  modal('连接浏览器',`<div class="notice">请保持职港运行。连接码仅用于向本机导入岗位，扩展无法读取你的档案。</div>
  <h3>1　加载随包扩展</h3><p>用 Edge 或 Chrome 打开扩展管理页，开启开发者模式，选择「加载已解压的扩展程序」，选中解压目录中的 extension 文件夹。</p>
  <h3>2　配对本机</h3><div class="row"><code>${e(state.pair)}</code><button data-action="pair">复制连接码</button></div>
  <h3>3　收集并审核</h3><p>在 BOSS 直聘官网登录后搜索岗位。点击浏览器中的职港图标，粘贴连接码，收集当前列表或独立职位详情。返回本页后自动刷新。</p>
  <h3>4　核对后发送</h3><p>打开岗位详情复制招呼语，在平台发起沟通。可用扩展填入草稿、定位发简历按钮。核对联系人和附件后，在平台确认发送。</p>
  <hr><button class="primary" data-action="search">去 BOSS 搜索</button>`)
 },
 pair:async()=>{await navigator.clipboard.writeText(state.pair);toast('已复制连接码')},
 export:async()=>{
  const link=document.createElement('a');link.href=URL.createObjectURL(await api('export'));
  link.download='职港-投递记录.xlsx';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 },
 quit:async()=>{
  if(!confirm('退出职港本地服务？未保存的编辑将丢失。'))return;
  await api('quit');document.body.innerHTML='<main><h1>已退出职港</h1><p>可以关闭此标签页了。</p></main>';clearInterval(heartbeat)
 }
});
document.addEventListener('click',ev=>{
 const btn=ev.target.closest('button'),tr=ev.target.closest('[data-job]');
 if(btn?.dataset.page)go(btn.dataset.page);
 else if(btn?.dataset.action)actions[btn.dataset.action]();
 else if(tr)details(Number(tr.dataset.job));
});
window.addEventListener('unhandledrejection',ev=>toast(ev.reason?.message||'本地服务连接异常'));
window.addEventListener('focus',async()=>{
 if(!state||dialog.open||page==='profile')return;
 state=await api('state');if(!dialog.open&&page!=='profile')listRefresh();
});
function listRefresh(){
 $('#count').textContent=state.jobs.filter(j=>j.stage==='待审核').length;
 render()
}
const heartbeat=setInterval(()=>api('ping').catch(()=>toast('服务已断开，请重新启动职港')),30000);
api('state').then(data=>{state=data;render()}).catch(()=>{$('#content').textContent='服务连接已失效，请重新启动职港。'});
