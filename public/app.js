const menu=document.querySelector('.menu'),nav=document.querySelector('nav');menu.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',open);menu.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');menu.textContent=open?'Закрыть':'Меню'});nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Открыть меню');menu.textContent='Меню'}));
const solutions={"fbs": {"label": "FBS · От заказа до передачи маркетплейсу", "title": "Вы продаёте.\nМы собираем и отправляем.", "desc": "Храним запас на нашем складе. Когда приходит заказ, отбираем товар, упаковываем, наносим FBS-стикер и передаём на склад маркетплейса.", "list": ["Приёмка и размещение товара", "Сортировка и адресное хранение", "Сборка, упаковка и маркировка", "Доставка заказов на склад маркетплейса"], "format": "FBS"}, "fbo": {"label": "FBO · Подготовка партии к поставке", "title": "Ваш товар готов\nк приёмке на маркетплейсе.", "desc": "Готовим поставки на склады маркетплейсов: проверяем комплектность, упаковываем товар, наносим маркировку и формируем короба или паллеты.", "list": ["Приёмка и сортировка партии", "Упаковка по требованиям площадки", "Маркировка товара и грузовых мест", "Формирование и отгрузка поставки"], "format": "FBO"}, "dbs": {"label": "DBS · Доставка покупателю", "title": "От заказа на площадке\nдо вашего покупателя.", "desc": "Храним товары, собираем и упаковываем заказы для доставки покупателям по модели DBS. Географию, сроки и способ доставки согласуем под ваш проект.", "list": ["Хранение товарного запаса", "Комплектация заказов", "Упаковка и подготовка документов", "Передача заказов в доставку покупателям"], "format": "DBS"}, "storage": {"label": "3PL · Ответственное хранение", "title": "Товар на складе.\nОстатки под контролем.", "desc": "Принимаем товары на хранение, размещаем на складе и ведём учёт движения. Условия хранения и порядок выдачи согласуем до начала работы.", "list": ["Приёмка и проверка товара", "Размещение на складских местах", "Учёт остатков и движения", "Подготовка товара к выдаче"], "format": "Ответственное хранение"}, "crossdock": {"label": "3PL · Кросс-докинг", "title": "Принять. Распределить.\nОтправить дальше.", "desc": "Организуем перегрузку и распределение поступившего товара для дальнейшей отправки без длительного хранения. График приёмки и отгрузки согласуем заранее.", "list": ["Приёмка входящей поставки", "Сортировка по получателям", "Комплектация отгрузочных партий", "Передача товара перевозчику"], "format": "Кросс-докинг"}, "copacking": {"label": "3PL · Копакинг", "title": "Упаковка, готовая\nк продаже и доставке.", "desc": "Подготавливаем товар по согласованному заданию: упаковываем, переупаковываем и собираем наборы. Материалы и состав работ подбираем под вашу продукцию.", "list": ["Упаковка и переупаковка", "Сборка комплектов и наборов", "Вложение инструкций и материалов", "Маркировка и подготовка к отгрузке"], "format": "Копакинг"}};

const serviceButtons=[...document.querySelectorAll('[data-service]')];
serviceButtons.forEach(button=>button.addEventListener('click',()=>{
  const service=solutions[button.dataset.service];
  serviceButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  document.querySelector('.solution-label').textContent=service.label;
  document.getElementById('solution-title').textContent=service.title;
  document.getElementById('solution-desc').textContent=service.desc;
  document.getElementById('solution-list').replaceChildren(...service.list.map(text=>{const li=document.createElement('li');li.textContent=text;return li}));
  document.getElementById('solution-cta').textContent='Рассчитать: '+service.format;
  const select=document.querySelector('[name=format]');select.value=service.format;select.dispatchEvent(new Event('change',{bubbles:true}));
  const panel=document.getElementById('solution-panel');
  const headerHeight=document.querySelector('header').getBoundingClientRect().height;
  window.scrollTo({top:window.scrollY+panel.getBoundingClientRect().top-headerHeight-24,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}));
const serviceGroups=[...document.querySelectorAll('.service-group')];
serviceGroups.forEach(group=>group.addEventListener('toggle',()=>{if(group.open){serviceGroups.forEach(other=>{if(other!==group)other.open=false})}}));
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
