import {follower,clean} from './follow.js';
const $=id=>document.getElementById(id);
const icons={
 file:'M14 2H5v20h14V7z M14 2v5h5 M8 12h8 M8 16h6',edit:'M4 16 17 3l4 4L8 20l-5 1z M14 6l4 4',
 keys:'M2 5h20v14H2z M5 9h.3m3 0h.3m3 0h.3m3 0h.3m3 0h.3 M5 12h.3m3 0h.3m3 0h.3m3 0h.3m3 0h.3 M8 15h8',
 full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 10v1a7 7 0 0 0 14 0v-1 M12 18v4 M9 22h6',
 reset:'M4 10a8 8 0 1 1 1 7 M4 4v6h6',down:'m6 9 6 6 6-6',x:'M5 5l14 14M19 5 5 19',
 mirror:'M12 2v20 M3 6l6 4v4l-6 4z M21 6l-6 4v4l6 4z',
 settings:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h3m4 0h11 M7 6a2 2 0 1 1 4 0 2 2 0 1 1-4 0 M13 12a2 2 0 1 1 4 0 2 2 0 1 1-4 0 M6 18a2 2 0 1 1 4 0 2 2 0 1 1-4 0',
 speed:'M3 18a10 10 0 1 1 18 0H3z M12 14l5-6',play:'M7 4 20 12 7 20z',pause:'M6 5h4v14H6zM15 5h4v14h-4z'
};
function icon(el,key){
  el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+(['play','pause'].includes(key)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[key]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>icon(el,el.dataset.icon));
const demo={
 en:{title:'The art of storytelling',text:`What makes a story unforgettable?

It starts with a moment. A small detail that draws you in and makes you want to know what happens next.

Think about the last story you told a friend. Did you start with a list of facts? Or did you start with a feeling?

The sound of rain on a tin roof. The smell of coffee in an empty train station. A phone ringing in the middle of the night.

Details give your audience a place to stand. From there, they can follow you anywhere.

So the next time you tell a story, start with one small, honest moment. Give us a reason to lean in.`},
 hi:{title:'एक अच्छी कहानी',text:`एक अच्छी कहानी की शुरुआत कहाँ से होती है?

कभी एक सवाल से, कभी एक छोटी सी याद से। सोचिए, आप अपने किसी दोस्त को बारिश की एक शाम के बारे में बता रहे हैं।

खिड़की के पास एक कप गर्म चाय रखी है। बाहर बच्चे कागज़ की नाव बनाकर पानी में छोड़ रहे हैं।

शायद अब आपको भी अपने बचपन की कोई शाम याद आ गई हो।

यही तो कहानी की खूबसूरती है। वह एक इंसान की याद को दूसरे का अनुभव बना देती है।`}
};
const defaults={mode:'voice',lang:'en',font:innerWidth<690?32:innerWidth<1050?44:56,focus:30,wpm:145,mirror:false,flag:true};
let prefs={...defaults},script=demo.en;
try{const data=JSON.parse(localStorage.getItem('speakflow-1'));if(data?.script?.text){prefs={...prefs,...data.prefs};script=data.script}}catch{}
function persist(){try{localStorage.setItem('speakflow-1',JSON.stringify({script,prefs}))}catch{notify('Browser storage is unavailable. Keep a copy of your script.')}}
const article=$('copy'),stage=$('stage');
let tokens=[],nodes=[],cursor=0,lines=[],row=0,flagged=new Set(),timer=0,running=false,loading=false,job=0;
let startAt=0,elapsed=0,worker,context,mic,node,source,notice,anchor=0,align,heard=[],inFlight=0,stopTimer;
function notify(msg,delay=5200){
 clearTimeout(notice);$('message').textContent=msg;$('message').hidden=!msg;
 if(delay)notice=setTimeout(()=>{$('message').hidden=true},delay);
}
function range(id,v){const r=$(id);r.value=v;r.style.setProperty('--value',((v-r.min)/(r.max-r.min)*100||0)+'%')}
function count(n){return n+' word'+(n===1?'':'s')}
function build(){
 article.replaceChildren();tokens=[];nodes=[];lines=[];cursor=0;row=0;flagged=new Set();
 $('name').textContent=script.title;article.lang=prefs.lang;
 for(const line of script.text.split(/\n+/)){
   if(!line.trim())continue;
   const p=document.createElement('p');
   for(const t of line.trim().split(/\s+/)){
     if(!clean(t)){p.append(t+' ');continue}
     const span=document.createElement('span');span.textContent=t;span.dataset.n=tokens.length;
     nodes.push(span);tokens.push(t);p.append(span,' ');
   }
   article.append(p);
 }
 $('progress').max=tokens.length;elapsed=0;clock();sync();
}
function sync(){
 const voice=prefs.mode==='voice';
 $('voicePanel').hidden=!voice;$('autoPanel').hidden=voice;
 $('voice').setAttribute('aria-pressed',voice);$('auto').setAttribute('aria-pressed',!voice);
 $('mode').querySelector('span').textContent=voice?'Voice follow':'Auto scroll';
 for(const id of ['mode','live'])icon($(id).querySelector('i'),voice?'mic':'speed');
 $('language').textContent=voice?(prefs.lang==='hi'?'हिंदी':'English'):prefs.wpm+' wpm';
 $('language').title=voice?'Speech language':'Reading speed';
 $('lang').value=prefs.lang;$('flag').checked=prefs.flag;$('flip').checked=prefs.mirror;
 $('mirror').setAttribute('aria-pressed',prefs.mirror);
 $('size').textContent=$('pts').textContent=prefs.font+' px';$('fp').textContent=prefs.focus+'%';$('rate').textContent=prefs.wpm+' wpm';
 for(const id of ['font','wpm','focus'])range(id,prefs[id]);
 article.classList.toggle('review',prefs.flag);
 article.lang=prefs.lang;
 stage.style.setProperty('--font',prefs.font+'px');stage.style.setProperty('--focus',prefs.focus+'%');
 $('minus').disabled=prefs.font<=24;$('plus').disabled=prefs.font>=96;
 measure();buttons();
}
function measure(){
 lines=[];article.style.transition='none';
 let last=-1;
 nodes.forEach((el,i)=>{
   el.classList.remove('past','line','current');
   const y=el.offsetTop;
   if(last!==y){lines.push({start:i,y:y+el.offsetHeight/2});last=y}
 });
 stage.style.setProperty('--height',getComputedStyle(article).lineHeight);
 row=-1;move(cursor,true);article.getBoundingClientRect();article.style.transition='';
}
function move(index,force=false){
 const old=cursor;cursor=Math.max(0,Math.min(tokens.length,index));
 const n=Math.min(cursor,nodes.length-1);
 nodes[old]?.classList.remove('current');
 if(force||!lines[row]||n<lines[row].start||n>=(lines[row+1]?.start??nodes.length)){
   row=Math.max(0,lines.findLastIndex(l=>l.start<=n));
   const start=lines[row]?.start??0,end=lines[row+1]?.start??nodes.length;
   nodes.forEach((el,i)=>{el.classList.toggle('past',i<start);el.classList.toggle('line',i>=start&&i<end)});
   article.style.transform='translateY(-'+(lines[row]?.y||0)+'px) scaleX('+(prefs.mirror?-1:1)+')';
 }
 nodes[cursor]?.classList.add('current');
 range('progress',cursor);$('wordCount').textContent=cursor+' / '+count(tokens.length);
 if(running&&cursor===tokens.length){
   clearTimeout(stopTimer);
   stopTimer=setTimeout(()=>{if(cursor===tokens.length){stop();$('state').textContent='Finished'}},prefs.mode==='voice'?1400:0);
 }
}
function mark(flags){
 for(const n of flagged)nodes[n]?.classList.remove('miss');
 flagged=flags;
 for(const n of flags)nodes[n]?.classList.add('miss');
 $('marked').textContent=flagged.size+' to check';$('marked').hidden=!flagged.size||!prefs.flag;
}
function clock(){
 const sec=Math.floor((elapsed+(running?performance.now()-startAt:0))/1000);
 $('timer').textContent=[Math.floor(sec/60),sec%60].map(n=>('0'+n).slice(-2)).join(':');
}
function buttons(){
 const label=loading?'Cancel':running?'Pause':cursor===tokens.length?'Replay':elapsed||cursor?'Resume':'Start';
 const el=$('play');el.querySelector('span').textContent=label;el.setAttribute('aria-label',label);el.title=label+' (Space)';
 icon(el.querySelector('i'),running?'pause':loading?'x':'play');
 $('live').classList.toggle('active',running);$('meter').hidden=!running||prefs.mode!=='voice';
 if(!loading)$('state').textContent=prefs.mode==='auto'?(running?'Scrolling':'Auto scroll')+' · '+prefs.wpm+' wpm':(running?'Listening':'Voice follow')+' · '+(prefs.lang==='en'?'English':'हिंदी');
}
function stop(){
 clearTimeout(stopTimer);clearInterval(timer);job++;
 if(running)elapsed+=performance.now()-startAt;
 running=loading=false;
 if(node){node.port.onmessage=null;node.disconnect();node=null}
 source?.disconnect();source=null;
 mic?.getTracks().forEach(t=>t.stop());mic=null;
 context?.close().catch(()=>{});context=null;
 worker?.terminate();worker=null;
 heard=[];inFlight=0;anchor=0;
 clock();buttons();
}
function fail(message){stop();notify(message+' You can switch to Auto scroll in settings.',8500)}
function begin(){
 loading=false;running=true;startAt=performance.now();buttons();clock();timer=setInterval(clock,250);
}
function seek(to){
 const auto=running&&prefs.mode==='auto';
 if(auto)stop();
 if(loading)stop();
 move(to);
 if(running){anchor=heard.length;align=follower(tokens,cursor)}
 if(auto&&cursor<tokens.length)start();else buttons();
}
function lineStep(delta){const line=lines[Math.max(0,Math.min(lines.length-1,row+delta))];if(line)seek(line.start)}
async function start(){
 if(loading||running){stop();return}
 notify('');
 if(cursor===tokens.length){elapsed=0;move(0);mark(new Set())}
 if(prefs.mode==='auto'){
   const base=cursor;begin();clearInterval(timer);
   timer=setInterval(()=>{clock();const i=base+Math.floor((performance.now()-startAt)*prefs.wpm/60000);if(i!==cursor)move(i)},45);return;
 }
 const key=++job;
 if(!navigator.mediaDevices?.getUserMedia||!window.AudioWorkletNode||!window.DecompressionStream)return fail('Voice follow requires a modern browser and microphone.');
 loading=true;buttons();$('state').textContent='Preparing speech…';
 try{
   context=new AudioContext();context.resume().catch(()=>{});
   const audio=context;
   worker=new Worker('./engine.js',{type:'module'});
   worker.onerror=()=>{if(job===key)fail('Speech engine could not start.')};
   worker.onmessage=async({data})=>{
    if(job!==key)return;
    if(data.error)return fail(data.error);
    if(data.status){$('state').textContent=data.status;return}
    if(data.ack){inFlight--;return}
    if(data.ready){
     try{
      $('state').textContent='Allow microphone access';
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
      if(job!==key){stream.getTracks().forEach(t=>t.stop());return}
      mic=stream;mic.getAudioTracks()[0].onended=()=>{if(job===key)fail('Microphone disconnected.')};
      await audio.audioWorklet.addModule('./mic.js');
      if(job!==key)return;
      if(audio.state!=='running')await audio.resume();
      if(job!==key)return;
      align=follower(tokens,cursor);
      const previous=new Set(flagged);
      source=audio.createMediaStreamSource(stream);node=new AudioWorkletNode(audio,'speech-frames');
      node.port.onmessage=({data:samples})=>{
        if(job!==key)return;
        let peak=0;for(const x of samples)peak=Math.max(peak,Math.abs(x));
        $('meter').style.setProperty('--level',Math.min(100,peak*460)+'%');
        if(++inFlight>150)return fail('Speech processing is behind on this device.');
        worker.postMessage({samples},[samples.buffer]);
      };
      // The worklet emits silence on its output. No microphone monitoring.
      source.connect(node).connect(audio.destination);begin();
      worker.saved=previous;
     }catch(e){if(key===job)fail(e.name==='NotAllowedError'?'Microphone permission declined.':'Could not open the microphone.')}
    }else if(data.words&&running){
      heard=data.words;
      const result=align(heard.slice(anchor));
      mark(new Set([...worker.saved,...result.flags]));
      if(result.cursor!==cursor)move(result.cursor);
    }
   };
   worker.postMessage({lang:prefs.lang});
 }catch{if(key===job)fail('Voice follow is unavailable.')}
}
function change(key,value){
 prefs[key]=value;sync();persist();mark(flagged);
}
function show(id){stop();$(id).showModal()}
function edit(){
 $('draftTitle').value=script.title;$('draft').value=script.text;countDraft();show('editor');
}
function countDraft(){
 const words=$('draft').value.split(/\s+/).filter(clean).length;
 $('draftCount').textContent=count(words);$('save').disabled=!words;
}
$('edit').onclick=$('title').onclick=edit;
$('keys').onclick=()=>show('help');
$('mode').onclick=$('language').onclick=$('settings').onclick=()=>show('prefs');
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
for(const id of ['voice','auto'])$(id).onclick=()=>change('mode',id);
for(const id of ['font','focus','wpm'])$(id).oninput=()=>change(id,+$(id).value);
$('defaults').onclick=()=>{prefs={...defaults};sync();mark(flagged);persist()};
$('lang').onchange=()=>change('lang',$('lang').value);
$('flag').onchange=()=>change('flag',$('flag').checked);
$('flip').onchange=$('mirror').onclick=()=>change('mirror',!prefs.mirror);
$('minus').onclick=()=>change('font',Math.max(24,prefs.font-2));
$('plus').onclick=()=>change('font',Math.min(96,prefs.font+2));
$('draft').oninput=countDraft;
for(const [id,l] of [['english','en'],['hindi','hi']])$(id).onclick=()=>{
 $('draftTitle').value=demo[l].title;$('draft').value=demo[l].text;countDraft();
};
$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{
 const f=$('file').files[0];if(!f)return;
 try{
   if(f.size>200000)throw Error();
   const t=await f.text();
   if(t.length>50000||t.includes('\0'))throw Error();
   $('draftTitle').value=f.name.replace(/\.txt$/i,'').slice(0,70);$('draft').value=t;countDraft();
 }catch{$('draftCount').textContent='Use plain text up to 50,000 characters.'}
 $('file').value='';
};
$('save').onclick=()=>{
 const text=$('draft').value.trim();if(!clean(text))return;
 prefs.lang=/[\u0900-\u097F]/u.test(text)?'hi':'en';
 script={title:$('draftTitle').value.trim()||'Untitled script',text};
 $('editor').close();mark(new Set());build();persist();
};
$('play').onclick=start;
$('restart').onclick=()=>{stop();elapsed=0;move(0);mark(new Set());clock();buttons()};
$('progress').oninput=()=>seek(+$('progress').value);
article.onclick=e=>{if(e.target.dataset.n!==undefined)seek(+e.target.dataset.n)};
let wheel=0,touch;
stage.onwheel=e=>{if(Math.abs(wheel+=e.deltaY)>45){lineStep(Math.sign(wheel));wheel=0}};
stage.ontouchstart=e=>touch=e.touches[0].clientY;
stage.ontouchend=e=>{const dy=touch-e.changedTouches[0].clientY;if(Math.abs(dy)>32)lineStep(Math.sign(dy))};
$('full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{notify('Full screen is unavailable in this browser.')}
};
document.onfullscreenchange=()=>{$('full').title=document.fullscreenElement?'Exit full screen':'Full screen';$('full').setAttribute('aria-label',$('full').title)};
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey||e.target.tagName==='INPUT')return;
 const actions={' ':start,Home:$('restart').onclick,ArrowLeft:()=>seek(cursor-1),ArrowRight:()=>seek(cursor+1),ArrowUp:()=>lineStep(-1),ArrowDown:()=>lineStep(1),m:$('mirror').onclick,f:$('full').onclick,'+':$('plus').onclick,'=':$('plus').onclick,'-':$('minus').onclick};
 const fn=actions[e.key];if(fn){e.preventDefault();if(!e.repeat||e.key!==' ')fn()}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(loading||running))stop()});
window.addEventListener('pagehide',stop);
build();new ResizeObserver(measure).observe(stage);document.fonts.ready.then(measure);
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
