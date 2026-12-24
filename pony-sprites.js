/* Transparent horse/rider raster animation atlas.
   This presentation-only layer never changes the runner's position, speed or physics. */
(() => {
  'use strict';
  const asset=window.PonySpriteData;
  if(!asset)return;
  const size=asset.size,atlases={},caches=new Map(),controllers={},sharedMasks={};
  const timing={idle:12,walk:7,trot:5,gallop:3.2,jump:4,land:4};
  const strides={walk:80,trot:92,gallop:156};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const mix=(a,b,t)=>a+(b-a)*t;
  const rgb=hex=>[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];
  function surface(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  for(const [id,src] of Object.entries(asset.masks||{})){
    const image=new Image(),mask=sharedMasks[id]={loaded:false,context:null,frames:new Map()};
    image.onload=()=>{const c=surface(image.naturalWidth,image.naturalHeight),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0);mask.context=g;mask.loaded=true;document.dispatchEvent(new Event('pony-sprites-ready'));};
    image.src=src;
  }
  function loadAtlas(data,id,columns){
    const image=new Image();
    const atlas={id,columns,image,loaded:false,frames:data.frames,pixels:null,masks:new Map()};
    image.onload=()=>{
      const canvas=surface(image.naturalWidth,image.naturalHeight),g=canvas.getContext('2d',{willReadFrequently:true});
      g.drawImage(image,0,0);atlas.pixels=g;atlas.loaded=true;
      document.dispatchEvent(new Event('pony-sprites-ready'));
    };
    image.src=data.png;
    return atlas;
  }
  for(const [gender,data] of Object.entries(asset.sprites)){
    const atlas=loadAtlas(data,'key',asset.columns);
    atlas.motion=data.motion?loadAtlas(data.motion,'motion',24):null;
    atlas.landingEntry=data.landingEntry||0;atlases[gender]=atlas;
  }
  function colorMask(atlas,meta){
    const sheet=sharedMasks[atlas.id],id=meta.row*atlas.columns+meta.col;
    if(!sheet?.loaded)return null;
    if(!sheet.frames.has(id))sheet.frames.set(id,sheet.context.getImageData(meta.col*size,meta.row*size,size,size).data);
    return sheet.frames.get(id);
  }
  function colorize(atlas,meta,options){
    const canvas=surface(size,size),g=canvas.getContext('2d');
    const data=atlas.pixels.getImageData(meta.col*size,meta.row*size,size,size),p=data.data,mask=colorMask(atlas,meta);
    if(!mask){g.putImageData(data,0,0);return canvas;}
    const coat=options.coat||'black',shirt=options.shirt||'#292a2d',skin=options.skin||'#c98660';
    const shirtColor=rgb(shirt),skinColor=rgb(skin);
    for(let i=0;i<mask.length;i+=4){
      const flag=mask[i];if(!flag)continue;
      const r=p[i],g0=p[i+1],b=p[i+2],L=.25*r+.55*g0+.2*b,outline=clamp((L-7)/16,0,1);
      const tint=(base,ref)=>{const t=clamp((L-7)/Math.max(12,ref-7),0,1.65);return base.map(v=>t<=1?v*(.19+.81*t):mix(v,238,(t-1)*.47));};
      let next=null;
      if(skin!=='#c98660'&&flag===1){
        next=tint(skinColor,meta.skinLight||146);
      }else if(shirt!=='#292a2d'&&flag===2){
        next=tint(shirtColor,meta.shirtLight||45);
      }else if(coat!=='black'&&flag===3){
        const t=clamp((L-8)/Math.max(20,(meta.coatLight||45)-8),0,1.55),hair=mask[i+2]/255;
        if(coat==='brown')next=[30+116*t,18+72*t,13+49*t].map((v,k)=>mix(v,[20+48*t,15+31*t,12+24*t][k],hair*.9));
        else{const w=[36+145*t,39+145*t,43+141*t].map(v=>Math.min(v,239));next=coat==='spotted'?w.map((v,k)=>mix(v,p[i+k],mask[i+1]/255)):w;}
      }
      if(next)for(let c=0;c<3;c++)p[i+c]=clamp(Math.round(mix(p[i+c],next[c],outline)),0,255);
    }
    g.putImageData(data,0,0);return canvas;
  }
  function frameImage(gender,atlas,meta,state){
    const coat=state.coat||'black',shirt=state.shirt||'#292a2d',skin=state.skin||'#c98660';
    if(coat==='black'&&shirt==='#292a2d'&&skin==='#c98660'||!sharedMasks[atlas.id]?.loaded)return {image:atlas.image,sx:meta.col*size,sy:meta.row*size};
    const key=[gender,coat,shirt,skin].join('|');
    if(!caches.has(key)){if(caches.size>=3)caches.delete(caches.keys().next().value);caches.set(key,new Map());}
    const cache=caches.get(key),index=atlas.id+':'+(meta.row*atlas.columns+meta.col);
    // Keep the actively selected variant most recently used.
    caches.delete(key);caches.set(key,cache);
    if(!cache.has(index))cache.set(index,colorize(atlas,meta,{coat,shirt,skin}));
    return {image:cache.get(index),sx:0,sy:0};
  }
  let preparation=null;
  function prepare(state,immediate=false){
    const gender=state.gender==='female'?'female':'male',atlas=atlases[gender];
    const coat=state.coat||'black',shirt=state.shirt||'#292a2d',skin=state.skin||'#c98660';
    if(coat==='black'&&shirt==='#292a2d'&&skin==='#c98660'){preparation=null;return;}
    if(!atlas?.loaded||atlas.motion&&!atlas.motion.loaded||!sharedMasks.key?.loaded||atlas.motion&&!sharedMasks.motion?.loaded)return;
    const key=[gender,coat,shirt,skin].join('|');
    if(!preparation||preparation.key!==key||preparation.done&&!caches.has(key)){
      const tasks=[];
      // The lobby first needs the same gallop used by the game.
      // sprites, including jump and landing, without allocating on a frame.
      if(atlas.motion)for(const k of ['gallop','trot','walk'])for(const meta of atlas.motion.frames[k])tasks.push([atlas.motion,meta]);
      for(const k of ['idle','jump','land','walk','trot','gallop'])for(const meta of atlas.frames[k])tasks.push([atlas,meta]);
      preparation={key,tasks,next:0,done:false,scheduled:false};
    }
    const job=preparation,options={coat,shirt,skin};
    const next=()=>{const [sheet,meta]=job.tasks[job.next++];frameImage(gender,sheet,meta,options);};
    const finish=()=>{job.done=job.next>=job.tasks.length;};
    if(immediate){while(job.next<job.tasks.length)next();finish();return;}
    if(job.done||job.scheduled)return;
    job.scheduled=true;
    const batch=deadline=>{
      if(preparation!==job)return;
      job.scheduled=false;
      let processed=0;
      while(job.next<job.tasks.length&&processed<3&&(processed===0||!deadline||deadline.timeRemaining()>3)){next();processed++;}
      finish();
      if(!job.done){job.scheduled=true;schedule(batch);}
    };
    const schedule=fn=>window.requestIdleCallback?window.requestIdleCallback(fn,{timeout:150}):setTimeout(()=>fn(null),16);
    schedule(batch);
  }
  function animation(state,preview=false){
    const key=preview?'preview':'game',now=Number.isFinite(state.frame)?state.frame:0;
    const travel=(Number.isFinite(state.distance)?state.distance:0)+(Number.isFinite(state.x)?state.x:0);
    let prev=controllers[key];
    if(!prev||now<prev.frame)prev=controllers[key]={frame:now,phase:0,travel,air:false,landedAt:-Infinity,kind:null};
    const dt=clamp(now-prev.frame,0,5),wasAir=prev.air,step=clamp(travel-prev.travel,0,30);
    if(!preview&&wasAir&&!state.air)prev.landedAt=now;
    if(!preview&&state.air&&!wasAir)prev.jumpStart=now;
    prev.air=!preview&&!!state.air;prev.frame=now;prev.travel=travel;
    let kind;
    if(preview)kind=state.running===false?'idle':'gallop';
    else if(state.air)kind='jump';
    else if(now-prev.landedAt<timing.land*4)kind='land';
    else if(!state.running)kind='idle';
    else kind='gallop';
    const count=asset.sprites.male.frames[kind].length;
    let index,phase=prev.phase;
    if(kind==='jump'){
      phase=Number.isFinite(state.vy)?clamp((state.vy+13.2)/26.4,0,.999):clamp((now-(prev.jumpStart??now))/39,0,.999);
      index=Math.min(count-1,Math.floor(phase*count));
    }else if(kind==='land')index=clamp(Math.floor((now-prev.landedAt)/timing.land),0,count-1);
    else{
      // Continue from the closest ground-contact pose after the landing.
      if(kind==='gallop'&&prev.kind==='land'){
        const atlas=atlases[state.gender==='female'?'female':'male'];
        prev.phase=(atlas.landingEntry||0)/count;
      }
      // A footfall is driven by distance, not by how often the display
      // happens to redraw. This preserves its rhythm at different frame rates.
      const delta=kind==='idle'?dt/(count*timing.idle):
        preview||state.starting?dt*5.2/strides.gallop:
        strides[kind]?step/strides[kind]:dt/(count*timing[kind]);
      prev.phase=(prev.phase+delta)%1;phase=prev.phase;
      index=Math.min(count-1,Math.floor(phase*count));
    }
    prev.kind=kind;
    return {kind,index,phase};
  }
  function pose(state,preview=false,forced=null){
    const gender=state.gender==='female'&&atlases.female.loaded?'female':'male',atlas=atlases[gender];
    if(!atlas?.loaded)return null;
    const {kind,index,phase}=forced||animation(state,preview);
    let sheet=atlas,subIndex=null,meta=atlas.frames[kind]?.[index];
    if(!forced&&atlas.motion?.loaded&&atlas.motion.frames[kind]){
      sheet=atlas.motion;
      const frames=sheet.frames[kind];
      subIndex=Math.min(frames.length-1,Math.floor(clamp(phase,0,.999999)*frames.length));
      meta=frames[subIndex];
    }
    if(!meta)return null;
    return {kind,index,subIndex,meta,...frameImage(gender,sheet,meta,state)};
  }
  function paint(ctx,p,x,y,scale=1){
    if(!p)return false;
    ctx.save();ctx.imageSmoothingEnabled=false;
    const dim=Math.round(size*scale),actual=dim/size;
    ctx.drawImage(p.image,p.sx,p.sy,size,size,Math.round(x-p.meta.originX*actual),Math.round(y-p.meta.originY*actual),dim,dim);
    ctx.restore();return true;
  }
  function hand(p,x,y,scale=1){
    if(!p)return {x:x+20*scale,y:y-78*scale};
    const actual=Math.round(size*scale)/size;
    return {x:Math.round(Math.round(x-p.meta.originX*actual)+p.meta.hx*actual),y:Math.round(Math.round(y-p.meta.originY*actual)+p.meta.hy*actual)};
  }
  // Shared night-only accessory. The illuminated patch stays on the riding
  // path even when the horse jumps, while the torch tracks the animated hand.
  function flashlightLight(g,p,x,y,scale,groundY){
    if(!p)return null;
    const grip=hand(p,x,y,scale),u=scale*2,tx=x+166*scale,ty=groundY+12*scale;
    const angle=Math.atan2(ty-grip.y,tx-grip.x),dx=Math.cos(angle),dy=Math.sin(angle);
    const sx=grip.x+dx*10*u,sy=grip.y+dy*10*u;
    g.save();
    // Feather the sides of the cone, leaving the scenery visible through it.
    const cone=(spread,opacity)=>{
      const gradient=g.createLinearGradient(sx,sy,tx,ty);
      gradient.addColorStop(0,'rgba(255,248,203,'+opacity+')');
      gradient.addColorStop(.45,'rgba(255,238,173,'+opacity*.75+')');
      gradient.addColorStop(.86,'rgba(255,228,156,'+opacity*.34+')');
      gradient.addColorStop(1,'rgba(255,228,156,0)');
      g.fillStyle=gradient;g.beginPath();
      g.moveTo(sx-dy*u,sy+dx*u);g.lineTo(tx+15*u,ty-spread*u);
      g.lineTo(tx+15*u,ty+spread*u);g.lineTo(sx+dy*u,sy-dx*u);
      g.closePath();g.fill();
    };
    cone(10,.13);cone(6,.20);cone(3,.16);
    // A warm elliptical pool illuminates the existing ground texture instead
    // of replacing it with a solid yellow circle.
    g.beginPath();g.rect(0,groundY-2*u,g.canvas.width,16*u);g.clip();
    g.translate(tx,ty);g.scale(1,.25);
    const pool=g.createRadialGradient(0,0,0,0,0,34*u);
    pool.addColorStop(0,'rgba(255,240,185,.64)');pool.addColorStop(.28,'rgba(255,235,164,.44)');
    pool.addColorStop(.65,'rgba(255,225,143,.17)');pool.addColorStop(1,'rgba(255,221,133,0)');
    g.globalCompositeOperation='screen';g.fillStyle=pool;
    g.fillRect(-34*u,-34*u,68*u,68*u);g.restore();
    return {grip,angle,u,tx,ty};
  }
  function flashlightBody(g,light){
    if(!light)return;
    const {grip,angle,u}=light;
    g.save();g.translate(grip.x,grip.y);g.rotate(angle);g.scale(u,u);
    // Short dark grip, slightly wider metal head and a warm bright lens.
    g.fillStyle='#15212b';g.fillRect(1,-1.55,6,3.1);
    g.fillStyle='#526571';g.fillRect(2,-1.25,4,1);
    g.fillStyle='#26323d';g.fillRect(6,-2.4,4,4.8);
    g.fillStyle='#9ba9a5';g.fillRect(7,-2.1,1.1,4.2);
    g.fillStyle='#dfd6a2';g.fillRect(9,-1.8,1.1,3.6);
    g.fillStyle='#fff8d5';g.fillRect(10,-1.3,.9,2.6);
    g.restore();
  }
  window.PonySprite={pose,paint,hand,flashlightLight,flashlightBody,animation,prepare,ready:()=>Object.values(atlases).every(a=>a.loaded&&(!a.motion||a.motion.loaded))&&Object.values(sharedMasks).every(m=>m.loaded),
    sequences:Object.fromEntries(Object.entries(asset.sprites.male.frames).map(([name,frames])=>[name,frames.length]))};
})();
