import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../server.mjs';

test('CRM: доступ, заявки, согласие, повторы, сохранность базы и изменения', async t => {
  const dir=mkdtempSync(join(tmpdir(),'brendpack-test-')), dbPath=join(dir,'existing.sqlite');
  const old=new DatabaseSync(dbPath);
  old.exec("CREATE TABLE old_booking(id INTEGER PRIMARY KEY, title TEXT); INSERT INTO old_booking VALUES(1,'Старая запись');");old.close();
  let server,base,cookie='';
  const origin='http://localhost:3101';
  async function start(){
    server=await createApp({dbPath,login:'manager',password:'test-password-only-123',origin,production:false});
    server.listen(0,'127.0.0.1');await once(server,'listening');base='http://127.0.0.1:'+server.address().port;
  }
  async function call(path,method='GET',data,auth=true,customOrigin=origin){
    return fetch(base+path,{method,headers:{'Content-Type':'application/json',Origin:customOrigin,...(auth&&cookie?{Cookie:cookie}:{})},body:data===undefined?undefined:JSON.stringify(data)});
  }
  await start();
  try{
    await t.test('Закрытые данные недоступны без авторизации',async()=>{
      assert.equal((await call('/api/manager/leads')).status,401);
      for(const path of ['/server.mjs','/.env','/data/existing.sqlite','/../server.mjs']){
        assert.equal((await call(path)).status,404);
      }
    });
    await t.test('Статические страницы и файлы доступны',async()=>{
      for(const path of ['/','/manager','/app.js','/manager.js','/manager.css','/style.css','/assets/logo.svg','/assets/interior.jpg'])assert.equal((await call(path)).status,200,path);
    });
    const lead={name:'Анна <script>alert(1)</script>',contact:'test@example.com',format:'FBS',city:'Москва',product:'Косметика, 5000 шт.',consent:true,requestKey:randomUUID()};
    let id;
    await t.test('Валидация, согласие и защита от чужого сайта',async()=>{
      assert.equal((await call('/api/leads','POST',lead,false,'https://foreign.invalid')).status,403);
      assert.equal((await call('/api/leads','POST',{...lead,consent:false})).status,400);
      assert.equal((await call('/api/leads','POST',{...lead,contact:'oops'})).status,400);
      assert.equal((await call('/api/leads','POST',{...lead,format:'invalid'})).status,400);
    });
    await t.test('Заявка сохраняется, повтор не создаёт дубликат',async()=>{
      let r=await call('/api/leads','POST',lead);assert.equal(r.status,201);id=(await r.json()).id;
      r=await call('/api/leads','POST',lead);assert.equal(r.status,200);assert.equal((await r.json()).id,id);
      assert.equal((await call('/api/leads','POST',{...lead,product:'Другой товар'})).status,409);
    });
    await t.test('Вход менеджера и безопасная cookie',async()=>{
      assert.equal((await call('/api/manager/login','POST',{login:'manager',password:'wrong'})).status,401);
      const r=await call('/api/manager/login','POST',{login:'manager',password:'test-password-only-123'});
      assert.equal(r.status,200);const header=r.headers.get('set-cookie');assert.match(header,/HttpOnly/);assert.match(header,/SameSite=Strict/);cookie=header.split(';')[0];
      assert.equal((await call('/api/manager/session')).status,200);
    });
    await t.test('Список, поиск, статус, комментарий и защита от перезаписи',async()=>{
      let data=await (await call('/api/manager/leads')).json();assert.equal(data.total,1);assert.equal(data.items[0].name,lead.name);
      assert.equal((await call('/api/manager/leads/'+id,'PATCH',{status:'working',note:'Позвонить завтра',version:0})).status,200);
      assert.equal((await call('/api/manager/leads/'+id,'PATCH',{status:'done',note:'Устаревшая версия',version:0})).status,409);
      data=await (await call('/api/manager/leads?status=working&q='+encodeURIComponent('Косметика'))).json();
      assert.equal(data.total,1);assert.equal(data.items[0].note,'Позвонить завтра');assert.equal(data.items[0].version,1);
      assert.equal((await (await call('/api/manager/leads?status=new')).json()).total,0);
    });
    await t.test('Данные сохраняются после перезапуска, старые таблицы целы',async()=>{
      await new Promise(resolve=>server.close(resolve));await start();
      assert.equal((await (await call('/api/manager/leads')).json()).total,1);
      const check=new DatabaseSync(dbPath);assert.equal(check.prepare('SELECT title FROM old_booking WHERE id=1').get().title,'Старая запись');check.close();
    });
    await t.test('Выход отзывает доступ',async()=>{
      assert.equal((await call('/api/manager/logout','POST',{})).status,200);
      assert.equal((await call('/api/manager/leads')).status,401);
    });
    await t.test('Ограничение попыток входа',async()=>{
      let r;for(let i=0;i<11;i++)r=await call('/api/manager/login','POST',{login:'manager',password:'wrong'});
      assert.equal(r.status,429);
    });
  }finally{await new Promise(resolve=>server.close(resolve));rmSync(dir,{recursive:true,force:true})}
});

test('Новые услуги принимаются и сохраняются в заявке без подмены формата',async()=>{
  const server=await createApp({dbPath:':memory:',login:'test',password:'test-password-only-123',origin:'http://localhost:3101',production:false});
  server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
  const headers={'Content-Type':'application/json',Origin:'http://localhost:3101'};
  try{
    const formats=['DBS','Ответственное хранение','Кросс-докинг','Копакинг'];
    for(const format of formats){const r=await fetch(base+'/api/leads',{method:'POST',headers,body:JSON.stringify({name:'Тест',contact:'qa@example.com',format,city:'Москва',product:'Проверка услуги',consent:true,requestKey:randomUUID()})});assert.equal(r.status,201,format)}
    const login=await fetch(base+'/api/manager/login',{method:'POST',headers,body:JSON.stringify({login:'test',password:'test-password-only-123'})});
    const cookie=login.headers.get('set-cookie').split(';')[0];
    const data=await (await fetch(base+'/api/manager/leads',{headers:{Cookie:cookie}})).json();
    assert.deepEqual(data.items.map(item=>item.format).sort(),formats.sort());
  }finally{await new Promise(resolve=>server.close(resolve))}
});
