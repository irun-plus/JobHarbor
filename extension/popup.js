// Page selectors adapted from czc6666/czc-good-job web_script.js (MIT).
function inspectPage(mode, draft) {
  const read = (el, sel) => el.querySelector(sel)?.innerText.trim() || '';
  if (mode === 'send') {
    const visible = node => node.getClientRects().length && getComputedStyle(node).visibility === 'visible';
    const one = (parent, selector) => {
      const nodes = [...parent.querySelectorAll(selector)].filter(visible);
      return nodes.length === 1 ? nodes[0] : null;
    };
    const recipient = one(document, '.user-list-content li.active .name-text,.user-list-content li.selected .name-text');
    const role = one(document, '[ka="geek_chat_job_detail"]');
    const panel = one(document,'.panel-resume');
    const file = panel && one(panel,'.resume-list li.active,.resume-list li.selected,.resume-list li[aria-selected="true"]');
    const submit = panel && one(panel,'.btn-sure-v2,.btn-confirm');
    const label = node => node?.innerText.trim();
    if (![recipient,role,file,submit].every(label) || !/^(确认发送|发送简历|发送|确定|确认)$/.test(label(submit)) ||
        submit.matches(':disabled,.disabled,[aria-disabled="true"]')) {
      return '请先在聊天中打开附件面板并选中一份简历。若无法核对，请使用平台原生按钮。';
    }
    const summary = () => [recipient,role,file].map(label).join('\n');
    const before = summary();
    if (!confirm('请核对联系人、岗位和附件。确认后将点击平台发送按钮。\n\n'+before)) return '已取消，没有发送。';
    if (before !== summary() || ![recipient,role,file,submit].every(visible)) return '会话已变化，已取消。';
    submit.click();
    return '已点击平台按钮，请在聊天记录核实结果后更新进度。';
  }
  if (mode === 'resume') {
    const button = [...document.querySelectorAll('.toolbar-btn,button,[title],[aria-label]')]
      .find(el => el.getClientRects().length && /发.*简历|发送附件/.test([el.innerText,el.title,el.getAttribute('aria-label')].join(' ')));
    if (!button) throw Error('未找到发简历按钮，请在聊天工具栏手动选择附件。');
    button.scrollIntoView({block:'center'});
    button.animate([{outline:'4px solid #079a76'},{outline:'4px solid transparent'}],{duration:1400,iterations:4});
    return '已标出按钮，请核对联系人和简历版本。';
  }
  if (mode === 'fill') {
    const input = document.querySelector('#chat-input');
    if (!input?.getClientRects().length || !draft.trim()) throw Error('请先打开对话并粘贴招呼语');
    if ((input.value || input.innerText || '').trim()) throw Error('聊天框已有草稿，请先确认内容');
    input.focus();
    if ('value' in input) input.value = draft;
    else if (input.isContentEditable) input.textContent = draft;
    else throw Error('输入框已变化，请手动粘贴');
    input.dispatchEvent(new Event('input',{bubbles:true}));
    return '已填写，请在聊天框核对并发送。';
  }
  const link = el => el?.href?.split('?')[0].split('#')[0] || '';
  if (location.pathname.startsWith('/job_detail/')) {
    const labels = [...document.querySelectorAll('.job-banner .text-city, .job-banner .text-exper, .job-banner .text-degree')];
    return [{title:read(document,'.name h1,h1'),detail:read(document,'.job-sec-text'),
      salary:read(document,'.job-banner .salary,.salary'),url:link(location),
      company:read(document,'.company-info a[title],.company-name,.sider-company .company-info a'),
      city:labels[0]?.innerText,experience:labels[1]?.innerText,education:labels[2]?.innerText}];
  }
  const cards = document.querySelectorAll('.job-card-wrapper,.job-card-box,.job-card-wrap');
  const seen = new Set();
  return [...cards].map(c=>{
    const a = c.querySelector('a[href*="/job_detail/"]') || c.closest('a[href*="/job_detail/"]');
    const tags = [...c.querySelectorAll('.tag-list li,.job-info .tag')].map(e=>e.innerText);
    return {title:read(c,'.job-name,.job-title'),url:link(a),salary:read(c,'.salary,.job-salary'),
      company:read(c,'.company-name,.boss-name .company'),city:read(c,'.job-area,.work-city'),
      experience:tags[0],education:tags[1]};
  }).filter(j=> j.title && /^https:\/\/www\.zhipin\.com\/job_detail\/[\w~-]+\.html$/.test(j.url)
    && !seen.has(j.url) && seen.add(j.url)).slice(0,100);
}

const $ = id=>document.getElementById(id);
chrome.storage.local.get('pair').then(x=>$('pair').value=x.pair||'');
async function act(mode) {
  const [tab]=await chrome.tabs.query({currentWindow:true,active:true});
  if (!tab?.url?.startsWith('https://www.zhipin.com/')) throw Error('请在 BOSS 直聘网页版使用');
  const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:inspectPage,args:[mode,$('text').value]});
  if (!result) throw Error('未识别到目标或已有草稿，请核对当前页面后手动操作。');
  if (mode!=='save') return result;
  const jobs = result.filter(j=>j.title);
  if (!jobs.length) throw Error('未找到职位，请打开独立职位详情页或在职港手动添加');
  const pair=$('pair').value.trim();
  const res=await fetch('http://127.0.0.1:18273/collect',{method:'POST',
    headers:{'X-Harbor':pair,'Content-Type':'application/json'},body:JSON.stringify({jobs})});
  const data=await res.json();
  if (!res.ok) throw Error(data.error);
  await chrome.storage.local.set({pair});
  return '新增 '+data.added+' 个，已存在 '+data.repeated+' 个。返回职港查看。';
}
for(const mode of ['save','fill','resume','send']) $(mode).onclick=async()=>{
  $(mode).disabled=true;
  try { $('msg').textContent=await act(mode); }
  catch(e){ $('msg').textContent=e.message==='Failed to fetch'?'请先启动职港并检查本机连接':e.message; }
  finally { $(mode).disabled=false; }
};
