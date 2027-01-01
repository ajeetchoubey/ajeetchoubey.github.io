// TinyASR revises the end of a transcript. Rewind just the edited suffix.
export const clean=s=>s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu,'');
export function close(a,b){
  if(a===b)return true;
  if(Math.min(a.length,b.length)<4||Math.abs(a.length-b.length)>1)return false;
  if(a.length>b.length)[a,b]=[b,a];
  let i=0,j=0,errors=0;
  while(i<a.length&&j<b.length){
    if(a[i]===b[j]){i++;j++;continue}
    if(++errors>1)return false;
    if(a.length===b.length)i++;
    j++;
  }
  return errors+a.length-i+b.length-j<=1;
}
export function follower(script,start=0){
  const words=script.map(clean),index=new Map();
  words.forEach((w,i)=>{if(!index.has(w))index.set(w,[]);index.get(w).push(i)});
  let heard=[],states=[{cursor:start,miss:null,hit:null}];
  function step(i){
    let cursor=states[i].cursor,hit=null,miss=null;
    const w=heard[i];
    if(cursor<words.length&&words[cursor]===w)return {cursor:cursor+1,hit:cursor,miss};
    // A repeated phrase or a skipped paragraph needs more evidence than a single word.
    let best=0,at=-1;
    if(i>0)for(const pos of index.get(w)||[]){
      let n=1;
      while(n<=i&&n<=pos&&n<7&&words[pos-n]===heard[i-n])n++;
      if(n<2||n===2&&words[pos].length+words[pos-1].length<6)continue;
      const score=n*100-Math.min(95,Math.abs(pos-cursor));
      if(score>best){at=pos;best=score}
    }
    if(at>=0&&at!==cursor-1&&(Math.abs(at-cursor)<=15||best>=205))
      return {cursor:at+1,hit:at,miss};
    if(cursor<words.length&&close(words[cursor],w))
      return {cursor:cursor+1,hit:cursor,miss:cursor};
    if(words[cursor-1]===w)return {cursor,hit:null,miss:null};
    for(let j=cursor+1;j<=Math.min(cursor+3,words.length-1);j++){
      if(words[j]===w&&w.length>1){
        return {cursor:j+1,hit:j,miss:Array.from({length:j-cursor},(_,k)=>cursor+k)};
      }
    }
    return {cursor,hit,miss};
  }
  return function update(input){
    const next=input.map(clean).filter(Boolean);
    let i=0;
    while(i<next.length&&next[i]===heard[i])i++;
    states.length=i+1;
    heard=next;
    for(;i<heard.length;i++)states.push(step(i));
    const flags=new Set();
    for(const {hit,miss} of states){
      if(hit!==null)flags.delete(hit);
      if(miss!==null)for(const n of [miss].flat())flags.add(n);
    }
    return {cursor:states.at(-1).cursor,flags};
  };
}
