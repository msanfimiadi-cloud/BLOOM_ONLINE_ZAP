const $ = id => document.getElementById(id);
const labels = {new:'Новая',working:'В работе',done:'Завершена',rejected:'Отказ'};
let page = 1, pages = 1, request = 0;
async function api(path, options = {}) {
  const response = await fetch('/api/manager/' + path, { ...options, headers: {'Content-Type':'application/json'}, credentials:'same-origin', cache:'no-store' });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401) showLogin();
    throw new Error(data.error || 'Ошибка запроса');
  }
  return data;
}
function showLogin() {
  request++;
  $('login-view').hidden=false; $('crm-view').hidden=true; $('leads').replaceChildren();
}
function message(error) { $('message').textContent=error?.message || ''; }
function node(tag, text) { const el=document.createElement(tag); el.textContent=text; return el; }
async function load() {
  const ticket=++request;
  const params=new URLSearchParams({page:String(page),q:$('search').value,status:$('status').value});
  const data=await api('leads?'+params);
  if(ticket!==request)return;
  $('login-view').hidden=true; $('crm-view').hidden=false; pages=data.pages;
  $('total').textContent='Найдено заявок: '+data.total;
  $('page').textContent=page+' / '+pages;
  $('prev').disabled=page<=1; $('next').disabled=page>=pages;
  $('leads').replaceChildren();
  if(!data.items.length)$('leads').append(node('p','Заявок пока нет.'));
  for(const item of data.items) {
    const card=node('article',''); card.className='lead';
    card.append(node('h2','#'+item.id+' · '+item.name),node('time',new Date(item.created_at).toLocaleString('ru-RU')),
      node('p',item.contact),node('p',item.format+' · '+item.city),node('p',item.product));
    const form=node('form',''), fields=node('div','');fields.className='fields';
    const statusLabel=node('label','Статус'), status=node('select','');
    for(const [key,text] of Object.entries(labels)){const opt=node('option',text);opt.value=key;status.append(opt)}
    status.value=item.status; statusLabel.append(status);
    const noteLabel=node('label','Комментарий менеджера'), note=node('textarea','');note.maxLength=5000;note.value=item.note;noteLabel.append(note);
    fields.append(statusLabel,noteLabel);
    const save=node('button','Сохранить');save.className='btn';form.append(fields,save);
    form.addEventListener('submit',async e=>{
      e.preventDefault();save.disabled=true;message();
      try{await api('leads/'+item.id,{method:'PATCH',body:JSON.stringify({status:status.value,note:note.value,version:item.version})});await load();$('message').textContent='Изменения сохранены.'}
      catch(error){message(error)}finally{save.disabled=false}
    });
    card.append(form);$('leads').append(card);
  }
}
$('login-form').addEventListener('submit',async e=>{
  e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;message();
  try{const data=new FormData(e.target);await api('login',{method:'POST',body:JSON.stringify({login:data.get('login'),password:data.get('password')})});e.target.reset();page=1;await load()}catch(error){message(error)}finally{button.disabled=false}
});
$('logout').addEventListener('click',async()=>{try{await api('logout',{method:'POST',body:'{}'});showLogin();message()}catch(error){message(error)}});
$('filters').addEventListener('submit',e=>{e.preventDefault();page=1;message();load().catch(message)});
$('prev').addEventListener('click',()=>{if(page>1){page--;load().catch(message)}});
$('next').addEventListener('click',()=>{if(page<pages){page++;load().catch(message)}});
api('session').then(()=>load()).catch(error=>{showLogin();if(error.message!=='Войдите в кабинет менеджера.')message(error)});
