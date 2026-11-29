/* eslint-disable @typescript-eslint/no-require-imports -- Browser fixtures intercept all Supabase writes. */
const { chromium } = require('playwright');
const { loadEnvConfig } = require('@next/env');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
loadEnvConfig(process.cwd());
const base=process.env.TEST_BASE_URL||'http://localhost:3129';
const api=process.env.NEXT_PUBLIC_SUPABASE_URL,ref=new URL(api).hostname.split('.')[0];
const user={id:'77777777-7777-4777-8777-777777777777',aud:'authenticated',role:'authenticated',email:'fixture@example.invalid',app_metadata:{provider:'email'},user_metadata:{}};
const token=[Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'})).toString('base64url'),'fixture'].join('.');
const date=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const start=new Date();start.setDate(start.getDate()-11);
const output=path.join(os.tmpdir(),'maiku-experience-review');fs.mkdirSync(output,{recursive:true});
const resources=[{id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',titulo:'Reino Agua',tipo:'pdf',descripcion:'Guía del reino',tipo_suscripcion:'gratuito',activo:true,reinos:['Agua'],uso:'guia_reino',url:'https://example.invalid/agua.pdf'}, {id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',titulo:'Diario Lunar Menstrual',tipo:'pdf',descripcion:'Diario imprimible',tipo_suscripcion:'gratuito',activo:true,reinos:[],uso:'diario',url:'https://example.invalid/diario.pdf'}];
(async()=>{
 const browser=await chromium.launch({headless:true});
 try { for(const width of [1280,375]) {
  let preferences={user_id:user.id,modalidad:'lunar',inicio_menstrual:null,duracion_ciclo:null,ciclo_irregular:false,fase_declarada:null,fase_declarada_fecha:null,recorrido_inicio:date(start),camino:null,intencion:'',zona_horaria:'Europe/Madrid',consentimiento_corporal:false};
  let favorites=[],records=[],reflectionCalls=0;
  let resourceRows=resources.map(item=>({...item,reinos:item.reinos||[],caminos:[],temas:[],fuente:'',preparacion:'',estado_editorial:'publicado',version:1,archivo_disponible:item.uso!=='diario'}));
  const guides=[{id:'guide-es',clase:'guia',titulo:'Guía España',descripcion:'Acompañamiento de prueba',estado:'abierto',publicado:true,pais:'España',idioma:'Español',modalidad:'Online',certificacion_hasta:'2099-01-01',certificaciones:'Maikú',accion_url:'https://example.invalid/reserva',accion_texto:'Reservar',precio:null,recurso_ids:[]},{id:'guide-fr',clase:'guia',titulo:'Guía Francia',descripcion:'Acompañamiento de prueba',estado:'informacion',publicado:true,pais:'Francia',idioma:'Francés',modalidad:'Presencial',certificacion_hasta:null,precio:null,recurso_ids:[]}];
  const context=await browser.newContext({viewport:{width,height:900},timezoneId:'Europe/Madrid',reducedMotion:'reduce',serviceWorkers:'block'});
  await context.addCookies([{name:'cookie_consent',value:'rejected',url:base},{name:'sb-access-token',value:token,url:base}]);
  await context.addInitScript(({ref,user,token})=>localStorage.setItem(`sb-${ref}-auth-token`,JSON.stringify({access_token:token,refresh_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user})),{ref,user,token});
  await context.route(`${api}/**`,async route=>{
   const request=route.request(),url=new URL(request.url()),pathname=url.pathname;
   const object=request.headers().accept?.includes('vnd.pgrst.object');
   let body=[];
   if(pathname.endsWith('/auth/v1/user'))body=user;
   else if(pathname.endsWith('/rest/v1/perfiles')){const profile={user_id:user.id,fecha_inicio:preferences.inicio_menstrual,display_name:'Prueba',avatar_url:null,rol:'admin',suscripcion_activa:true,tipo_plan:'anual',email:user.email};body=object?profile:[profile];}
   else if(pathname.endsWith('/rest/v1/preferencias_ciclicas'))body=object?preferences:[preferences];
   else if(pathname.endsWith('/rest/v1/rpc/guardar_experiencia')){preferences={...preferences,...request.postDataJSON().p_preferencias};if(preferences.modalidad==='lunar')preferences={...preferences,inicio_menstrual:null,duracion_ciclo:null,fase_declarada:null,consentimiento_corporal:false};body=null;}
   else if(pathname.endsWith('/rest/v1/mujer_chakana')){let all=Array.from({length:28},(_,i)=>({id:String(i+1),dia_ciclo:i+1,semana:Math.ceil((i+1)/7),arquetipo:`Presencia ${i+1}`,descripcion:'Una enseñanza para acompañarte.',elemento:['Agua','Tierra','Fuego','Aire'][Math.floor(i/7)],imagen_url:null,audio_url:null,ritual_pdf:null,tip_extra:'Una pausa para observar.'}));for(const filter of url.searchParams.getAll('dia_ciclo')){const [op,n]=filter.split('.');all=all.filter(item=>op==='eq'?item.dia_ciclo===Number(n):op==='gte'?item.dia_ciclo>=Number(n):item.dia_ciclo<=Number(n));}body=object?all[0]??null:all;}
   else if(pathname.endsWith('/rest/v1/recursos')){const id=url.searchParams.get('id')?.replace('eq.','');if(request.method()==='PATCH')resourceRows=resourceRows.map(item=>item.id===id?{...item,...request.postDataJSON(),version:item.version+1}:item);const rows=id?resourceRows.filter(item=>item.id===id):resourceRows;body=object?rows[0]??null:rows;}
   else if(pathname.endsWith('/rest/v1/registros')){if(request.method()==='POST'){const payload=request.postDataJSON();records.push({...payload[0],id:'cccccccc-cccc-4ccc-8ccc-cccccccccccc'});}body=object?records.at(-1)??null:records;}
   else if(pathname.endsWith('/rest/v1/recurso_favoritos')){if(request.method()==='POST'){const payload=request.postDataJSON();favorites=[...favorites,...(Array.isArray(payload)?payload:[payload])];}if(request.method()==='DELETE')favorites=[];body=favorites;}
   else if(pathname.endsWith('/rest/v1/catalogo_maiku'))body=url.searchParams.get('clase')==='eq.guia'?guides:[];
   else if(pathname.endsWith('/rest/v1/recurso_versiones'))body=[];
   else if(pathname.includes('/presence'))body=null;
   else {await route.fulfill({status:200,contentType:'application/json',body:'[]'});return;}
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
  });
  await context.route('**/api/generar-mensaje',route=>{reflectionCalls++;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({mensaje:'Reflexión de prueba'})});});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(90000);
  console.log(`Testing ${width}px`);
  await page.goto(`${base}/setup`,{timeout:120000});await page.locator('#cycle-mode').waitFor();
  assert.equal(await page.locator('#cycle-mode').inputValue(),'lunar');assert.equal(await page.locator('#cycle-start').count(),0);
  await page.locator('#life-path').selectOption('sabia');await page.getByRole('button',{name:'Guardar y continuar'}).click();
  await page.waitForURL('**/dashboard');await page.getByRole('heading',{name:/Vuelve a ti/}).waitFor();
  assert.equal(preferences.inicio_menstrual,null);assert.equal(preferences.camino,'sabia');assert.equal(preferences.recorrido_inicio,date(start));
  assert.equal(await page.getByRole('navigation',{name:'Navegación principal'}).getByRole('link',{name:'Mi Centro'}).count(),1);
  assert.equal(await page.locator('canvas').count(),0,'reduced motion does not allocate WebGL');
  const portal=page.getByRole('link',{name:/Abre tu constelación/});assert.match(await portal.getAttribute('href'),/^\/ciclo\?dia=\d+$/);
  await page.screenshot({path:path.join(output,`dashboard-${width}.png`),fullPage:false});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'dashboard overflow');
  await page.getByRole('button',{name:'Registrar cómo estoy'}).click();await page.locator('#emociones').fill('Me siento tranquila');
  await page.getByRole('button',{name:'Guardar en mi Diario'}).click();await page.getByText('Tu registro quedó guardado en tu Diario.').last().waitFor();assert.equal(records.length,1);assert.equal(reflectionCalls,0);
  await page.keyboard.press('Escape');
  await page.goto(`${base}/setup`);await page.locator('#cycle-mode').selectOption('ambos');await page.locator('#cycle-start').fill(date(new Date()));await page.locator('#cycle-length').fill('31');await page.getByRole('checkbox',{name:/Deseo guardar voluntariamente/}).check();await page.locator('#life-path').selectOption('');
  await page.screenshot({path:path.join(output,`setup-${width}.png`),fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'setup overflow');
  await page.getByRole('button',{name:'Guardar y continuar'}).click();await page.waitForURL('**/dashboard');assert.equal(preferences.recorrido_inicio,date(start));assert.equal(preferences.camino,null);
  await page.goto(`${base}/recursos?reino=Agua&formato=pdf`,{timeout:120000});await page.getByRole('button',{name:'Añadir a favoritos: Reino Agua'}).waitFor();await page.getByText('Sincronizados con tu cuenta.').waitFor();
  assert.equal(await page.getByRole('heading',{name:'Diario Lunar Menstrual',exact:true}).count(),0,'realm filter applies');
  await page.getByRole('button',{name:'Añadir a favoritos: Reino Agua'}).click();await page.getByRole('button',{name:'Quitar de favoritos: Reino Agua'}).waitFor();await page.reload();await page.getByRole('button',{name:'Quitar de favoritos: Reino Agua'}).waitFor();
  await page.goto(`${base}/ciclo?dia=12`);await page.getByRole('dialog').waitFor();assert.equal(await page.getByRole('dialog').getByText('Presencia 12',{exact:true}).count()>0,true);
  await page.keyboard.press('Escape');
  for(const route of ['/maiku','/maiku/agua','/red-rubi','/mi-camino','/guias','/privacidad']){await page.goto(base+route);await page.locator('main h1').waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,route+' overflow');}
  const downloadReady=page.waitForEvent('download');await page.getByRole('button',{name:'Descargar mis datos'}).click();const download=await downloadReady;const exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.equal(exported.registros.length,1);assert.equal(exported.experiencia.camino,null);
  await page.goto(`${base}/guias`);await page.getByRole('heading',{name:'Guía España'}).waitFor();await page.getByRole('combobox',{name:/País/}).selectOption('España');assert.equal(await page.getByRole('heading',{name:'Guía Francia'}).count(),0);assert.equal(await page.getByRole('link',{name:'Reservar'}).getAttribute('href'),'https://example.invalid/reserva');
  await page.goto(`${base}/recursos/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb`);await page.getByText(/El archivo de este recurso está pendiente/).waitFor();assert.equal(await page.locator('iframe').count(),0,'missing file does not load a broken viewer');
  await page.goto(`${base}/admin/patrimonio`);await page.getByLabel('Recurso existente').selectOption(resources[0].id);await page.getByLabel('Fuente',{exact:true}).fill('Documento de prueba');await page.getByRole('button',{name:'Guardar clasificación'}).click();await page.getByText(/Ficha guardada/).waitFor();assert.equal(resourceRows[0].fuente,'Documento de prueba');assert.equal(resourceRows[0].version,2);assert.equal(resourceRows[0].tipo_suscripcion,'gratuito');
  await page.screenshot({path:path.join(output,`admin-${width}.png`),fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'admin overflow');
  assert.deepEqual(errors,[]);await context.close();console.log(`PASS ${width}px: lunar setup, path removal, independent journey, diary without AI, deep link, favorites and hubs`);
 }
 console.log(`Screenshots: ${output}`);
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
