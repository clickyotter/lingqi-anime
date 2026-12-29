// Read-only synthetic regression of the production Continue -> start -> fallback path.
// No real user history, URLs ending .example, no requests to third parties.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{stripTypeScriptTypes}=require('node:module');
const read=f=>fs.readFileSync(f,'utf8'),page=read('app/page.tsx');
const extract=(a,b)=>{const p=page.indexOf(a),q=page.indexOf(b,p);assert.ok(p>=0&&q>p);return page.slice(p,q).trim()};
const source={
 playback:read('lib/playback-client.ts'),progress:read('lib/episode-progress.ts'),
 personal:read('lib/personal-data.ts'),health:read('lib/source-health.ts'),
 start:extract('function start(s:Subject','const visibleCalendar='),
 episodeResume:page.split('\n').find(l=>l.includes('function episodeResume')),
 playbackInit:page.split('\n').find(l=>l.includes('const position=fresh?0:resumePosition??episodeResume')),
};
assert.ok(source.episodeResume&&source.playbackInit);
const strip=s=>stripTypeScriptTypes(s.replace(/^import .+$/gm,'').replace(/^export /gm,''));
const playback=vm.runInNewContext(strip(source.playback)+';({ruleForPlayback,knownEpisodeNumber,resumeEpisodePosition,alignEpisodeNumbers,episodeAtNumber})',{URL,Number,Set});
const progress=vm.runInNewContext(strip(source.progress)+';({withEpisodeProgress,cleanProgresses})');
const health=vm.runInNewContext(strip(source.health)+';({rankSources})');
const cleanHistory=vm.runInNewContext(strip(source.personal)+';cleanHistory',{URL,collectionState:x=>x,...progress});
const main={id:501,name:'Synthetic main',eps:12,platform:'TV'},ova={id:502,name:'Synthetic OVA',eps:1,platform:'OVA'};
const oldRule={name:'Old',baseURL:'https://old.example',chapterMode:'api'},newRule={name:'New',baseURL:'https://new.example',chapterMode:'api'},disabled={...oldRule,enabled:false};
const stub=()=>{};
function resume(record,playResume,rules,player,playerPosition=0) {
  const [rec]=cleanHistory([record]),events=[];
  const context={URL,Number,console,selected:null,roads:[],ruleIdx:0,rules,player,playResume,historyRef:{current:[rec]},playerProgress:{current:playerPosition},lastProgress:{current:0},
    setPlayError:message=>{if(message)events.push(['error',message])},stopSource:stub,setSourceTerm:stub,title:s=>s.name,setEpisodes:stub,setSelected:stub,setRoads:stub,setSourceResults:stub,setChapterSource:stub,setRuleIdx:stub,sourceCatalogueIssue:()=>'',sourceChapters:stub,
    resolveSource:(s,e,r,position)=>events.push(['resolve',s.id,e.number,r.name,position]),stopPlayback:stub,setPlayMode:stub,setPlayer:stub,setDirect:stub,remember:stub,...playback};
  vm.createContext(context);vm.runInContext(strip(source.episodeResume)+';'+strip(source.start),context);
  context.playEpisode=(s,number,automatic=false,fresh=false,resumePosition)=>{
    Object.assign(context,{s,number,automatic,fresh,resumePosition});
    const position=vm.runInContext(strip(source.playbackInit.split(';saveProgress')[0])+';position',context);
    events.push(['fallback',s.id,number,position]);
  };
  context.start(rec.subject,{name:rec.episode,url:rec.url,source:rec.source,number:rec.number},playResume?rec.position:0,rec.ruleName);
  return events.at(-1);
}
const legacy={subject:main,episode:'第 3 集',url:'https://old.example/3.m3u8',source:'https://old.example/catalogue',ruleName:'Old',position:87,time:Date.now()-2000};
assert.equal(cleanHistory([legacy])[0].number,undefined);
assert.equal(cleanHistory([legacy])[0].progresses,undefined);
assert.deepEqual(resume(legacy,true,[disabled,newRule]),['fallback',501,3,87],'legacy saved number inferred from name, disabled old source must preserve position');
assert.deepEqual(resume({...legacy,url:'https://old.example/3.html'},true,[disabled,newRule]),['fallback',501,3,87],'HTML fallback preserves same position');
assert.deepEqual(resume(legacy,true,[newRule,oldRule]),['resolve',501,3,'Old',87],'matching enabled saved provider still wins explicit Continue');
assert.deepEqual(resume({...legacy,number:3},true,[disabled,newRule]),['fallback',501,3,87],'modern record keeps known episode position');
const newer={...legacy,number:3,progresses:{3:{position:111,duration:300,updatedAt:legacy.time+100,completed:false}}};
assert.deepEqual(resume(newer,true,[disabled,newRule]),['fallback',501,3,111],'newer per-episode progress remains authoritative');
const finished={...legacy,number:3,position:99,progresses:{3:{position:99,duration:100,updatedAt:legacy.time,completed:true}}};
assert.deepEqual(resume(finished,true,[disabled,newRule]),['fallback',501,3,0],'completed history resumes from start as before');
assert.deepEqual(resume({...legacy,episode:'第 3 集 · OVA'},true,[disabled,newRule]),['fallback',501,3,0],'ambiguous numbered special must not acquire a new seek guarantee');
assert.deepEqual(resume({...legacy,episode:'EP 3'},true,[disabled,newRule]),['fallback',501,3,87],'explicit plain English label also works');
assert.deepEqual(resume({...legacy,number:3},false,[disabled,newRule],{subject:main,episode:'第 3 集',number:3},123),['fallback',501,3,0],'explicit restart clears live seek on fallback');
assert.deepEqual(resume(legacy,false,[disabled,newRule]),['fallback',501,3,0],'explicit no-resume must start at zero');
assert.deepEqual(resume({...legacy,subject:ova,episode:'第 1 集',number:1,position:17},true,[disabled,newRule],{subject:main,episode:'第 1 集',number:1},123),['fallback',502,1,17],'same-number OVA must not inherit another subject position');
assert.deepEqual(resume({...legacy,episode:'第 4 集',position:29},true,[disabled,newRule],{subject:main,episode:'第 3 集',number:3},87),['fallback',501,4,29],'another selected episode must use its own history position');
assert.equal(resume({...legacy,episode:'OVA 特别篇'},true,[disabled,newRule])[0],'error','ambiguous legacy episode not auto-guessed');
assert.equal(playback.resumeEpisodePosition({subjectId:501,number:1},{subjectId:502,number:1},123),0);
assert.equal(playback.resumeEpisodePosition({subjectId:501,number:1},{subjectId:501,number:2},123),0);
assert.equal(playback.resumeEpisodePosition({subjectId:501,number:1},{subjectId:501,number:1},123),123);
assert.equal(health.rankSources([oldRule,newRule],{},{Old:{state:'error'},New:{state:'found'}})[0].rule.name,'New');
console.log('PASS: production history fallback preserves exact episode seek, explicit restart and scope boundaries; enabled saved source and unpinned health order unchanged.');
