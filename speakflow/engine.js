// Single-threaded TinyASR v10, off the UI thread. Audio never leaves this worker.
// Only verified engine/model bytes are cached. No isolation headers required.
const rev='caecfc07cc1ebc5cc13337642ae7641c56455a6d';
const hashes={
  'web/tinyasr.wasm':'feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7',
  'models/silero_vad.onnx.gz':'4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13',
  'models/en-ru-uk.tzf.gz':'5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53',
  'models/hi-mr-ur.tzf.gz':'5f537351717b1770462a9d5b5c073e02a8f861b7610afcf517f7b7127cff3840'
};
async function verified(bytes,path){
  const result=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(result),b=>b.toString(16).padStart(2,'0')).join('')===hashes[path];
}
async function get(path,status){
  const url='https://raw.githubusercontent.com/dkaraush/tinyasr/'+rev+'/'+path;
  let cache;
  try{
    cache=await caches.open('speakflow-v10');
    const entry=await cache.match(url);
    if(entry){
      const data=await entry.arrayBuffer();
      if(await verified(data,path))return data;
      await cache.delete(url);
    }
  }catch{}
  for(const endpoint of [url,'https://dkaraush.github.io/tinyasr/'+path]){
    try{
      const res=await fetch(endpoint,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(120000)});
      if(!res.ok)continue;
      const reader=res.body.getReader(),chunks=[];
      let loaded=0,last=-1;
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        chunks.push(value);loaded+=value.length;
        const mb=Math.floor(loaded/1e6);
        if(last!==mb){status('Downloading speech tools · '+mb+' MB');last=mb}
      }
      const data=await new Blob(chunks).arrayBuffer();
      if(!await verified(data,path))continue;
      try{await cache?.put(url,new Response(data))}catch{}
      return data;
    }catch{}
  }
  throw Error('Could not load the speech pack. Check your connection or allow GitHub downloads and retry.');
}
async function unzip(bytes){
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
export function session(wasm,model,vad,language){
  const x=new WebAssembly.Instance(new WebAssembly.Module(wasm),{env:{now:()=>performance.now()/1000}}).exports;
  if(x.tinyasr_version()!==10)throw Error('Unexpected speech engine version.');
  const memory=()=>new Uint8Array(x.memory.buffer);
  function write(data){const p=x.tinyasr_alloc(data.length);memory().set(data,p);return p}
  function read(p){const b=memory(),end=b.indexOf(0,p);return new TextDecoder().decode(b.subarray(p,end))}
  const err=x.tinyasr_alloc(512);
  memory()[err]=0;
  const m=write(model),v=write(vad);
  const handle=x.tinyasr_load(m,model.length,v,vad.length,err,512);
  if(!handle)throw Error(read(err)||'Could not open the language pack');
  x.tinyasr_dealloc(m,model.length);x.tinyasr_dealloc(v,vad.length);
  const lang=write(new TextEncoder().encode(language+'\0'));
  const s=x.tinyasr_session_new(handle,lang,x.tinyasr_clock(),1,0,err,512);
  if(!s)throw Error(read(err)||'Could not start recognition');
  const ptr=x.tinyasr_alloc(640*4);
  let committed=[];
  function result(events){
    let next;
    for(const e of events){
      if(e.type==='commit')committed.push(...e.words);
      if(e.type==='replace')committed=e.words;
      if(e.type==='partial')next=committed.concat(e.open,e.tail);
      else if(e.type==='commit'||e.type==='replace')next=committed.slice();
    }
    return next?.map(w=>w.text);
  }
  return {
    push(chunk){
      if(chunk.length>640)throw RangeError('Frame too long');
      new Float32Array(x.memory.buffer,ptr,chunk.length).set(chunk);
      return result(JSON.parse(read(x.tinyasr_session_push(s,ptr,chunk.length))));
    },
    finish(){
      const words=result(JSON.parse(read(x.tinyasr_session_finish(s))));
      x.tinyasr_session_free(s);x.tinyasr_free(handle);
      return words||committed.map(w=>w.text);
    }
  };
}
// A worker lives for one take. Only downloaded assets enter persistent storage.
if(typeof self!=='undefined'&&typeof document==='undefined'){
  let engine,last='';
  self.onmessage=async ({data})=>{
    try{
      if(data.lang){
        const status=status=>self.postMessage({status});
        const model=data.lang==='hi'?'hi-mr-ur':'en-ru-uk';
        const wasm=await get('web/tinyasr.wasm',status);
        const vad=await unzip(await get('models/silero_vad.onnx.gz',status));
        const pack=await unzip(await get('models/'+model+'.tzf.gz',status));
        engine=session(wasm,pack,vad,data.lang);
        self.postMessage({ready:true});
      }else if(data.finish){
        self.postMessage({words:engine.finish(),done:true});
      }else{
        const words=engine.push(data.samples);
        if(words&&words.join(' ')!==last){
          last=words.join(' ');self.postMessage({words});
        }
        self.postMessage({ack:true});
      }
    }catch(e){self.postMessage({error:e.message||'Speech engine unavailable'})}
  };
}
