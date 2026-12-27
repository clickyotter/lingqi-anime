const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),{webcrypto}=require('node:crypto');
const boundary=Date.parse('2026-12-31T16:00:00Z');
function fixture(){
 let time=boundary-1,onSelect=()=>{},onFeed=()=>{};const rows=new Map(),writes=[],background=[],calls=[],modules=new Map();
 class Clock extends Date{constructor(...args){super(...(args.length?args:[time]));}static now(){return time;}}
 const db={prepare(sql){return {bind(...args){this.args=args;return this;},async first(){onSelect();return rows.get(this.args[0])||null;},async run(){if(sql.startsWith('INSERT')){const [key,kind,value_json,updated_at,expires_at,stale_until]=this.args;rows.set(key,{key,kind,value_json,updated_at,expires_at,stale_until});writes.push({key,value:JSON.parse(value_json)});}return {};}};},async batch(){return [];}};
 const common={URL,URLSearchParams,Date:Clock,Intl,AbortSignal,AbortController,DOMException,Response,Request,Headers,TextEncoder,crypto:webcrypto,setTimeout,clearTimeout,console};
 function load(file){file=path.resolve(file);if(modules.has(file))return modules.get(file);const exports={};modules.set(file,exports);vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{...common,exports,require:name=>name==='cloudflare:workers'?{env:{DB:db},waitUntil:task=>background.push(task)}:name.endsWith('.json')?JSON.parse(fs.readFileSync(path.resolve(path.dirname(file),name),'utf8')):load(path.resolve(path.dirname(file),name+'.ts'))});return exports;}
 const catalog=load('lib/catalog.ts'),server=load('lib/catalog-server.ts'),cache=load('lib/server-cache.ts'),filters=load('lib/search-filters.ts'),search=load('lib/search-query.ts');
 const route=ts.createSourceFile('route.ts',fs.readFileSync('app/api/[...path]/route.ts','utf8'),ts.ScriptTarget.Latest,true).statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='GET').getText();
 const upstream=async url=>{calls.push(url);onFeed();const archive=url.includes('/calendar/season');return Object.fromEntries(Array.from({length:7},(_,i)=>[String(i+1),i===0?[{subject:{id:archive?4:1,name:'Synthetic',date:archive?'2026-10-01':'2020-01-01'}}]:[]]));};
 const ctx={...common,...catalog,...server,...cache,...filters,...search,exports:{},upstream,json:(data,status=200)=>Response.json(data,{status})};vm.runInNewContext(ts.transpileModule(route,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,ctx);
 async function get(query=''){const r=await ctx.exports.GET(new Request('https://example.test/api/catalog?mode=calendar'+query));assert.equal(r.status,200);return r.json();}
 return {get,rows,writes,calls,background,advance:()=>{time=boundary;},setTime:t=>{time=t;},onSelect:f=>{onSelect=f;},onFeed:f=>{onFeed=f;},key:params=>cache.cacheKey('catalog',params)};
}
const shape=(value,y,q,b)=>{assert.equal(value.year,y);assert.equal(value.quarter,q);assert.equal(value.basis,b);assert.equal(value.calendar.length,7);};
(async()=>{
 for(const trigger of ['onSelect','onFeed'])for(const query of ['','&year=2026&quarter=4']){
  const f=fixture();f[trigger](()=>f.advance());const value=await f.get(query);shape(value,query?2026:2027,query?4:1,query?'premiere':'current');await Promise.allSettled(f.background);assert.equal(f.writes.length,1);assert.equal(f.writes[0].key,await f.key('calendar-v5:2027:1:mode=calendar'+(query?'&quarter=4&year=2026':'')+'&literal=1&q='));console.log('PASS crossing at '+trigger+' '+(query?'explicit':'implicit')+' rejects old-key write and retries');
 }
 {const f=fixture();shape(await f.get(),2026,4,'current');f.advance();shape(await f.get(),2027,1,'current');shape(await f.get('&year=2026&quarter=4'),2026,4,'premiere');assert.equal(f.writes.length,3);console.log('PASS warm old key isolated, stable current and explicit archive after rollover');}
 {const f=fixture();f.setTime(boundary-3600001);shape(await f.get(),2026,4,'current');f.setTime(boundary-1);f.onFeed(()=>f.advance());shape(await f.get('&refresh=1'),2027,1,'current');await Promise.allSettled(f.background);assert.equal(f.writes.length,2);console.log('PASS stale fallback on forced refresh cannot hide rollover; new-epoch retry succeeds');}
})().catch(error=>{console.error(error);process.exitCode=1;});
