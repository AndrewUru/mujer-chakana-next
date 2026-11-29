// Read-only catalogue snapshot. Does not export profiles, diaries or billing data.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
const require = createRequire(import.meta.url);
require('@next/env').loadEnvConfig(process.cwd());
const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!url||!key) throw new Error('Read-only snapshot requires the Supabase URL and server service-role key.');
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const snapshot={exported_at:new Date().toISOString(),tables:{},unavailable:[]};
for(const table of ['mujer_chakana','recursos','catalogo_maiku','recurso_versiones']) {
  const rows=[];
  for(let offset=0;;offset+=1000) {
    const {data,error}=await db.from(table).select('*').order('id').range(offset,offset+999);
    if(error) {
      if(['42P01','PGRST205'].includes(error.code)&&['catalogo_maiku','recurso_versiones'].includes(table)){snapshot.unavailable.push(table);break;}
      throw new Error(`Snapshot failed for ${table} (${error.code}); no complete snapshot was written.`);
    }
    rows.push(...data);if(data.length<1000)break;
  }
  if(!snapshot.unavailable.includes(table))snapshot.tables[table]=rows;
}
const directory=resolve(process.argv[2]||'.next-maiku-backup');await mkdir(directory,{recursive:true});
const bytes=JSON.stringify(snapshot,null,2),file=resolve(directory,'catalogue.json');
await writeFile(file,bytes,'utf8');
await writeFile(resolve(directory,'catalogue.sha256'),createHash('sha256').update(bytes).digest('hex')+'\n','utf8');
console.log(JSON.stringify({file,counts:Object.fromEntries(Object.entries(snapshot.tables).map(([name,rows])=>[name,rows.length])),unavailable:snapshot.unavailable}));
