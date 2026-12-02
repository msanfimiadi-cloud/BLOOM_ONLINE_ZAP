const menu=document.querySelector('.menu'),nav=document.querySelector('nav');menu.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',open);menu.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');menu.textContent=open?'Закрыть':'Меню'});nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Открыть меню');menu.textContent='Меню'}));
const solutions={fbs:{label:'От заказа до передачи маркетплейсу',title:'Вы продаёте.<br>Мы собираем и отправляем.',desc:'Храним запас на нашем складе. Когда приходит заказ, отбираем товар, упаковываем, наносим FBS-стикер и передаём на склад маркетплейса.',list:['Приёмка и размещение товара','Сортировка и адресное хранение','Сборка, упаковка и маркировка','Доставка заказов на склад МП']},fbo:{label:'Подготовка партии к поставке',title:'Ваш товар готов<br>к приёмке на маркетплейсе.',desc:'Готовим поставки на склады маркетплейсов: проверяем комплектность, упаковываем товар, наносим маркировку и формируем короба или паллеты.',list:['Приёмка и сортировка партии','Упаковка по требованиям площадки','Маркировка товара и грузовых мест','Формирование и отгрузка поставки']},'3pl':{label:'Складская логистика для бизнеса',title:'Склад работает.<br>Вы управляете продажами.',desc:'Организуем хранение и складскую обработку для интернет-магазинов, брендов и оптовых компаний. Состав операций и график отгрузок согласуем под ваш поток.',list:['Приёмка товара по артикулам','Паллетное и адресное хранение','Комплектация заказов и наборов','Подготовка и передача перевозчику']}};
const tabs=[...document.querySelectorAll('[data-type]')];function setTab(b){tabs.forEach(x=>{x.setAttribute('aria-selected',String(x===b));x.tabIndex=x===b?0:-1});const type=b.dataset.type,d=solutions[type];document.querySelector('.solution-label').textContent=d.label;document.getElementById('solution-title').innerHTML=d.title;document.getElementById('solution-desc').textContent=d.desc;document.getElementById('solution-list').replaceChildren(...d.list.map(t=>{const li=document.createElement('li');li.textContent=t;return li}));document.getElementById('solution-cta').textContent='Рассчитать '+type.toUpperCase();document.getElementById('solution-panel').setAttribute('aria-labelledby',b.id);const select=document.querySelector('[name=format]');select.value=type.toUpperCase();select.dispatchEvent(new Event('change',{bubbles:true}))}
tabs.forEach((b,i)=>{b.tabIndex=i? -1:0;b.addEventListener('click',()=>setTab(b));b.addEventListener('keydown',e=>{if(['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?2:(i+(e.key==='ArrowRight'?1:2))%3;setTab(tabs[n]);tabs[n].focus()}})});
const warehouseAddresses={moscow:['г. Балашиха, Объездное шоссе, д. 28','г. Балашиха, Косинское шоссе, владение 3'],krasnodar:['г. Краснодар, ул. Евдокимовская, д. 141/1']};
document.querySelectorAll('[data-city]').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('[data-city]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});
  document.getElementById('city-address').replaceChildren(...warehouseAddresses[b.dataset.city].flatMap(address=>{
    const p=document.createElement('p'),a=document.createElement('a');p.textContent=address;a.textContent='На карте ↗';a.href='https://yandex.ru/maps/?text='+encodeURIComponent(address);a.target='_blank';a.rel='noopener';return [p,a];
  }));
  const select=document.querySelector('[name=city]');select.value=b.dataset.city==='moscow'?'Москва':'Краснодар';select.dispatchEvent(new Event('change',{bubbles:true}));
}));

const brief=document.getElementById('brief'), result=document.getElementById('request-result');
let requestKey=crypto.randomUUID();
function resetPreparedRequest(){if(typeof result!=='undefined'){result.hidden=true;result.textContent='';requestKey=crypto.randomUUID()}}
brief.addEventListener('input',resetPreparedRequest);
brief.addEventListener('change',resetPreparedRequest);
brief.addEventListener('submit',async e=>{
  e.preventDefault();
  if(!brief.reportValidity())return;
  const data=new FormData(brief), button=brief.querySelector('[type=submit]');
  const fields=[...brief.querySelectorAll('input,select,textarea,button')];
  const payload=Object.fromEntries(data);payload.consent=data.get('consent')==='on';payload.requestKey=requestKey;
  fields.forEach(x=>x.disabled=true);button.textContent='Отправляем…';result.hidden=true;
  try{
    const response=await fetch('/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    const answer=await response.json();
    if(!response.ok)throw new Error(answer.error||'Не удалось отправить заявку.');
    result.textContent='Заявка №'+answer.id+' отправлена. Менеджер свяжется с вами по указанному контакту.';
  }catch(error){result.textContent=(error instanceof TypeError?'Нет связи с сервером. Проверьте интернет и повторите отправку.':error.message)}
  finally{fields.forEach(x=>x.disabled=false);button.textContent='Отправить заявку';result.hidden=false}
});

// Keep native selects as the form's source of truth; enhance their presentation.
const selectWidgets=[];
document.querySelectorAll('#brief select').forEach((select,index)=>{
  const label=select.parentElement,field=document.createElement('div'),caption=document.createElement('span');
  field.className='select-field';caption.className='select-caption';caption.id='select-label-'+index;
  caption.textContent=label.firstChild.textContent.trim();label.replaceWith(field);field.append(caption,select);
  const trigger=document.createElement('button'),value=document.createElement('span'),list=document.createElement('div');
  trigger.type='button';trigger.className='select-trigger';trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');
  value.id='select-value-'+index;trigger.setAttribute('aria-labelledby',caption.id+' '+value.id);trigger.append(value);
  list.id='select-list-'+index;list.className='select-options';list.setAttribute('role','listbox');list.setAttribute('aria-labelledby',caption.id);list.hidden=true;
  trigger.setAttribute('aria-controls',list.id);
  const options=[...select.options].map(option=>{
    const item=document.createElement('button');item.type='button';item.setAttribute('role','option');item.tabIndex=-1;item.textContent=option.textContent;
    item.addEventListener('click',()=>{select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}));close(true)});
    list.append(item);return item;
  });
  function sync(){value.textContent=select.selectedOptions[0].textContent;options.forEach((item,i)=>item.setAttribute('aria-selected',String(i===select.selectedIndex)));trigger.disabled=select.disabled;if(select.disabled)close(false)}
  function close(focus=false){list.hidden=true;trigger.setAttribute('aria-expanded','false');if(focus)trigger.focus()}
  function open(){if(trigger.disabled)return;selectWidgets.forEach(widget=>widget.close());list.hidden=false;trigger.setAttribute('aria-expanded','true');options[select.selectedIndex].focus()}
  trigger.addEventListener('click',()=>list.hidden?open():close());
  trigger.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();open()}});
  list.addEventListener('keydown',e=>{
    const current=options.indexOf(document.activeElement);let next=current;
    if(e.key==='ArrowDown')next=(current+1)%options.length;
    else if(e.key==='ArrowUp')next=(current-1+options.length)%options.length;
    else if(e.key==='Home')next=0;
    else if(e.key==='End')next=options.length-1;
    else if(e.key==='Escape'){e.preventDefault();close(true);return}
    else if(e.key==='Tab'){close(false);trigger.focus();return}
    else if(e.key.length===1){const match=options.findIndex((o,i)=>i>current&&o.textContent.toLowerCase().startsWith(e.key.toLowerCase()));next=match>=0?match:options.findIndex(o=>o.textContent.toLowerCase().startsWith(e.key.toLowerCase()));if(next<0)return}
    else return;
    e.preventDefault();options[next].focus();
  });
  document.addEventListener('pointerdown',e=>{if(!field.contains(e.target))close()});
  field.addEventListener('focusout',()=>queueMicrotask(()=>{if(!field.contains(document.activeElement))close()}));
  select.addEventListener('change',sync);new MutationObserver(sync).observe(select,{attributes:true,attributeFilter:['disabled']});
  brief.addEventListener('reset',()=>queueMicrotask(sync));
  select.hidden=true;field.append(trigger,list);selectWidgets.push({close});sync();
});

// Photo viewer uses native dialog focus management and Escape handling.
const photoCards=[...document.querySelectorAll('[data-photo]')],photoDialog=document.querySelector('.photo-dialog');
let photoIndex=0;
function showPhoto(index){
  photoIndex=(index+photoCards.length)%photoCards.length;
  const source=photoCards[photoIndex].querySelector('img'),full=document.getElementById('photo-full');
  full.src=source.src;full.alt=source.alt;
  document.getElementById('photo-caption').textContent=source.alt;
  document.getElementById('photo-counter').textContent=(photoIndex+1)+' / '+photoCards.length;
}
photoCards.forEach((card,index)=>card.addEventListener('click',()=>{showPhoto(index);photoDialog.showModal();document.body.classList.add('photo-open')}));
photoDialog.querySelector('.photo-close').addEventListener('click',()=>photoDialog.close());
photoDialog.querySelector('.photo-prev').addEventListener('click',()=>showPhoto(photoIndex-1));
photoDialog.querySelector('.photo-next').addEventListener('click',()=>showPhoto(photoIndex+1));
photoDialog.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();showPhoto(photoIndex+1)}if(e.key==='ArrowLeft'){e.preventDefault();showPhoto(photoIndex-1)}});
photoDialog.addEventListener('click',e=>{if(e.target===photoDialog)photoDialog.close()});
photoDialog.addEventListener('close',()=>document.body.classList.remove('photo-open'));
