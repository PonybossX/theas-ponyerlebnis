/* The woodland is a streamed pixel-art world, not a looping background.
   All graphics are independent sprites, grounded in their own parallax plane.
   A seeded sequence of seven different forest habitats controls the scene. */
(() => {
  'use strict';
  const W=450,H=160,ROAD=130,CHUNK=480,UP=100,DEPTH={sky:.055,far:.17,mid:.36,near:.72,path:1,front:1.12};
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,mod=(x,n)=>((x%n)+n)%n;
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const hash=n=>{n=Math.imul((n|0)^0x61c88647,0x27d4eb2d);n=Math.imul(n^(n>>>15),0x85ebca6b);return ((n^(n>>>13))>>>0)/4294967296;};
  const pick=(a,n)=>a[Math.min(a.length-1,Math.floor(hash(n)*a.length))];
  const rgb=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
  const blend=(a,b,t)=>{const A=typeof a==='string'?rgb(a):a,B=typeof b==='string'?rgb(b):b;return A.map((v,i)=>Math.round(mix(v,B[i],t)));};
  const color=(a)=>'rgb('+a.join(',')+')';
  const shade=(a,f)=>a.map(v=>Math.round(clamp(v*f,0,255)));
  function surface(w,h,opaque=false){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{alpha:!opaque});g.imageSmoothingEnabled=false;return {c,g};}
  function rect(g,x,y,w,h,c){if(w<=0||h<=0)return;g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));}
  const pixel=(g,x,y,c)=>rect(g,x,y,1,1,c);
  function line(g,x0,y0,x1,y1,c){
    x0=Math.round(x0);x1=Math.round(x1);y0=Math.round(y0);y1=Math.round(y1);let dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1,e=dx+dy;
    g.fillStyle=c;while(true){g.fillRect(x0,y0,1,1);if(x0===x1&&y0===y1)break;const t=e*2;if(t>=dy){e+=dy;x0+=sx;}if(t<=dx){e+=dx;y0+=sy;}}
  }
  const treeNames=['oakHollow','oakWide','oakTwist','oakHigh','beechA','beechIvy','beechB','beechHollow','birchA','birchB','pineA','pineB','youngA','youngB','deadTree','ancientOak'];
  const broad=['oakWide','oakTwist','oakHigh','beechA','beechIvy','beechB','beechHollow','birchA','youngA'];
  const habitats=[
    {name:'Lichter Laubwald',openness:.72,density:.69,wet:.12,rock:.10,light:.79,sky:'#8dc0a7',horizon:'#cbd8ac',ground:'#466349',trees:broad,plants:['fernWide','fernSmall','flowersWhite','flowersViolet','grassFern','bush','moss','blackberry']},
    {name:'Dichter Nadelwald',openness:.19,density:1.13,wet:.35,rock:.24,light:.38,sky:'#467b78',horizon:'#80a49a',ground:'#3a5240',trees:['pineA','pineB','pineA','pineB','beechHollow','youngB'],plants:['fernSmall','moss','cones','mossRock','blackberry','grassFern','leafLitter']},
    {name:'Waldlichtung',openness:1,density:.32,wet:.06,rock:.06,light:.96,sky:'#92cbd7',horizon:'#e0e8b9',ground:'#567742',trees:['oakWide','oakHigh','youngA','birchA','beechA'],plants:['flowersWhite','flowersViolet','flowersWhite','flowersViolet','grassFern','moss','fernSmall']},
    {name:'Alter Wald',openness:.30,density:.86,wet:.32,rock:.34,light:.48,sky:'#537f7b',horizon:'#91ae9f',ground:'#3c5540',trees:['ancientOak','oakHollow','oakTwist','beechIvy','beechHollow','deadTree','oakWide'],plants:['mushroomsBrown','mushroomsRed','fernWide','mossRock','stump','branch','moss','blackberry']},
    {name:'Birkenwald',openness:.76,density:.78,wet:.17,rock:.12,light:.83,sky:'#8dc9c1',horizon:'#cfdcbb',ground:'#59784c',trees:['birchA','birchB','birchA','birchB','beechA','youngA'],plants:['fernSmall','flowersWhite','grassFern','moss','bush','flowersViolet','leafLitter']},
    {name:'Felsiger Wald',openness:.52,density:.62,wet:.22,rock:.85,light:.65,sky:'#7c9f99',horizon:'#c3cbb0',ground:'#4d5e44',trees:['oakTwist','pineA','beechB','youngB','deadTree','birchB'],plants:['mossRock','boulders','mossRock','roots','fernSmall','moss','cones','branch']},
    {name:'Feuchter Wald',openness:.35,density:.78,wet:.94,rock:.38,light:.53,sky:'#629795',horizon:'#b2c9b2',ground:'#3d6651',trees:['beechIvy','ancientOak','birchA','pineA','oakHollow','youngB'],plants:['fernWide','fernWide','fernSmall','moss','mossRock','mushroomsBrown','grassFern','blackberry']}
  ];
  const specials=['cabin','lookout','ancientOak','signpost','pool','stoneArch','streamBridge','fallenLog','nest','mushroomBank','flowerCarpet','lantern'];
  const sections=[],specialsById=new Map();let seed=52183;
  function bag(group,arr,salt){
    return arr.map((value,i)=>({value,key:hash(seed+group*7919+i*911+salt)})).sort((a,b)=>a.key-b.key).map(q=>q.value);
  }
  function ensureSections(x){
    if(!sections.length)sections.push({id:0,start:-1800,end:1300,type:0});
    while(sections.at(-1).end<x+2500){
      const before=sections.at(-1),id=before.id+1;
      let type=bag(Math.floor((id-1)/7),[0,1,2,3,4,5,6],170)[(id-1)%7];
      if(type===before.type)type=(type+2+Math.floor(hash(id*23)*3))%7;
      const length=1320+Math.floor(hash(seed+id*173)*980);
      sections.push({id,start:before.end,end:before.end+length,type});
    }
  }
  function sectionIndex(x){
    ensureSections(x);let lo=0,hi=sections.length-1;
    while(lo<hi){const m=(lo+hi)>>1;if(x>=sections[m].end)lo=m+1;else hi=m;}
    return lo;
  }
  function sectionAt(x){return sections[sectionIndex(x)];}
  function profileAt(x){
    const i=sectionIndex(x),s=sections[i],p=habitats[s.type],edge=160;
    let other=p,t=0;
    if(i>0&&x<s.start+edge){other=habitats[sections[i-1].type];t=.5*(1-smooth((x-s.start)/edge));}
    else if(x>s.end-edge){other=habitats[sections[i+1].type];t=.5*smooth((x-s.end+edge)/edge);}
    const q={type:s.type,title:p.name,section:s,trees:p.trees,plants:p.plants};
    for(const k of ['openness','density','wet','rock','light'])q[k]=mix(p[k],other[k],t);
    for(const k of ['sky','horizon','ground'])q[k]=blend(p[k],other[k],t);
    return q;
  }
  function speciesAt(world,id){
    const s=sectionAt(world),i=s.id,edge=175;
    let type=s.type;
    if(i>0&&world<s.start+edge&&hash(id+19)<.5*(1-smooth((world-s.start)/edge)))type=sections[i-1].type;
    else if(world>s.end-edge&&hash(id+19)<.5*smooth((world-s.end+edge)/edge))type=sections[i+1].type;
    return pick(habitats[type].trees,id*277+seed);
  }
  // Only integer camera coordinates are used to paint static sprites; their
  // root positions and the floor under them are derived from the same world.
  function featureRange(start,width,spacing,offset,jitter,margin,callback){
    const a=Math.floor((start-offset-margin-jitter)/spacing),b=Math.ceil((start+width-offset+margin+jitter)/spacing);
    for(let i=a;i<=b;i++){
      const x=i*spacing+offset+Math.round((hash(seed+i*71+offset)-.5)*2*jitter);
      if(x<start-margin||x>start+width+margin)continue;
      callback(x,i,x-start);
    }
  }
  let atlas=null,variants={},loaded=false;
  const seenSprites=new Set();
  const asset=window.ForestSpriteData,art=asset?.meta||{};
  if(asset){
    const image=new Image();image.onload=()=>{
      atlas=image;
      const make=(tint,alpha)=>{const{c,g}=surface(image.naturalWidth,image.naturalHeight);g.drawImage(image,0,0);g.globalCompositeOperation='source-atop';g.fillStyle=tint;g.globalAlpha=alpha;g.fillRect(0,0,c.width,c.height);g.globalAlpha=1;g.globalCompositeOperation='source-over';return c;};
      variants={near:image,mid:make('#3a6b64',.48),far:make('#386a72',.79),shade:make('#193e3b',.29),sun:make('#c8bc72',.10),soft:make('#6b9583',.31)};
      loaded=true;document.dispatchEvent(new Event('forest-art-ready'));
    };image.src=asset.png;
  }
  function sprite(g,name,x,base,height,tone='near',flip=false,sway=0){
    const a=art[name];if(!a||!atlas)return;
    seenSprites.add(name);
    const h=Math.max(1,Math.round(height)),w=Math.max(1,Math.round(h*a.w/a.h));
    if(flip||Math.abs(sway)>.001){g.save();g.translate(Math.round(x),Math.round(base));if(flip)g.scale(-1,1);if(sway)g.transform(1,0,sway,1,0,0);g.drawImage(variants[tone]||atlas,a.x,a.y,a.w,a.h,-Math.round(w/2),-h,w,h);g.restore();}
    else g.drawImage(variants[tone]||atlas,a.x,a.y,a.w,a.h,Math.round(x-w/2),Math.round(base-h),w,h);
  }
  const cache=new Map(),CACHE_LIMIT=48;
  let prefetchQueue=new Map(),prefetchPending=false,cacheEpoch=0;
  function cached(key,make){
    if(cache.has(key)){const v=cache.get(key);cache.delete(key);cache.set(key,v);return v;}
    const v=make();cache.set(key,v);while(cache.size>CACHE_LIMIT)cache.delete(cache.keys().next().value);return v;
  }
  function plane(g,world,factor,key,builder,y=0){
    const start=Math.floor(world*factor),first=Math.floor(start/CHUNK),last=Math.floor((start+W-1)/CHUNK);
    for(let i=first;i<=last;i++){
      const tile=cached(key+':'+i,()=>builder(i*CHUNK,i));
      g.drawImage(tile,i*CHUNK-start,y);
    }
    // Prepare the next world chunk before the scrolling camera reaches it.
    enqueue(key+':'+(last+1),()=>builder((last+1)*CHUNK,last+1));
  }
  function enqueue(key,make){
    if(cache.has(key)||prefetchQueue.has(key))return;
    prefetchQueue.set(key,make);schedulePrefetch();
  }
  function schedulePrefetch(){
    if(prefetchPending||!prefetchQueue.size)return;prefetchPending=true;
    const epoch=cacheEpoch;
    const run=()=>{
      if(epoch!==cacheEpoch)return;
      prefetchPending=false;
      const task=prefetchQueue.entries().next().value;if(task){prefetchQueue.delete(task[0]);if(!cache.has(task[0]))cached(task[0],task[1]);}
      if(prefetchQueue.size)schedulePrefetch();
    };
    if(window.requestIdleCallback)window.requestIdleCallback(run,{timeout:220});else setTimeout(run,20);
  }
  const cloudShapes=Array.from({length:3},(_,id)=>{
    const{c,g}=surface(110,22);
    const clusters=[[12,14,13,5],[26,10,17,8],[44,7,17,7],[61,12,20,8],[82,14,17,5],[96,16,12,3]];
    for(const [x,y,rx,ry] of clusters)for(let yy=-ry;yy<=ry;yy++){
      const r=Math.sqrt(Math.max(0,1-(yy/ry)**2))*rx;rect(g,x-r,y+yy,2*r+1,1,'rgba(233,243,214,.65)');
    }
    for(let j=0;j<64;j++){const x=5+hash(id*877+j)*100,y=11+hash(j*397+id)*9;if(x<99)rect(g,x,y,2+hash(j+id)*4,1,'rgba(139,184,168,.22)');}
    return c;
  });
  function sky(g,state,world,top=0,bottom=H){
    const p=profileAt(world+120),grad=g.createLinearGradient(0,0,0,115);
    if(top<0){const upper=g.createLinearGradient(0,top,0,0);upper.addColorStop(0,color(shade(p.sky,.81)));upper.addColorStop(1,color(p.sky));g.fillStyle=upper;g.fillRect(0,top,W,-top+1);}
    grad.addColorStop(0,color(p.sky));grad.addColorStop(.65,color(blend(p.sky,p.horizon,.55)));grad.addColorStop(1,color(p.horizon));g.fillStyle=grad;g.fillRect(0,0,W,Math.max(0,bottom));
    const start=Math.floor(world*DEPTH.sky+state.frame*.045);
    featureRange(start,W,180,27,32,120,(wx,id,x)=>{
      const open=profileAt(wx/DEPTH.sky).openness;
      if(hash(id+337)>open*.72+.13)return;
      g.globalAlpha=.45+open*.27;g.drawImage(cloudShapes[mod(id,3)],x,12+Math.round(hash(id*81)*21));g.globalAlpha=1;
    });
  }
  function distantChunk(start,id,factor,mid){
    const{c,g}=surface(CHUNK,H+UP);
    g.translate(0,UP);
    const spacing=mid?49:33,offset=mid?13:21;
    // Trees in the remote layers are cached independently and clipped at
    // chunk boundaries, so adjacent chunks never leave a visible seam.
    const list=[],baseY=mid?104:89;
    const groundAt=wx=>baseY+Math.round(Math.sin(wx/84+factor*7)*5+Math.sin(wx/39+factor*11)*2.5);
    // Continuous rolling forest floors prevent the distant trunks from
    // appearing to hang in the bright sky between the nearer trees.
    for(let x=0;x<CHUNK;x++){
      const wx=start+x,p=profileAt(wx/factor),y=groundAt(wx);
      const fill=mid?blend(p.ground,[29,72,67],.58):blend(p.horizon,[38,91,91],.65);
      rect(g,x,y,1,H-y,color(fill));
      if(hash(wx*31+id)>.42)pixel(g,x,y,color(shade(fill,.91)));
    }
    featureRange(start,CHUNK,spacing,offset,mid?13:10,130,(wx,i,x)=>{
      const world=wx/factor,p=profileAt(world),chance=clamp(p.density*(mid?.95:1.17),.28,.98);
      if(hash(i*139+offset+seed)>chance)return;
      const name=speciesAt(world,i+offset),h=mid?80+hash(i*51)*51:62+hash(i*59)*50;
      const base=groundAt(wx)+3+Math.round(hash(i*29)*4);
      const tone=mid?'mid':'far';list.push({name,x,base,h,tone,flip:hash(i+75)>.5});
    });
    list.sort((a,b)=>a.base-b.base);list.forEach(o=>sprite(g,o.name,o.x,o.base,o.h,o.tone,o.flip));
    featureRange(start,CHUNK,mid?39:31,12,12,30,(wx,i,x)=>{
      if(hash(i+531)>.36)sprite(g,hash(i+12)>.55?'bush':'fernWide',x,groundAt(wx)+6,mid?12+hash(i*17)*8:8+hash(i*17)*5,mid?'mid':'far');
    });
    return c;
  }
  function groundNoise(x,y,id){
    return hash(Math.floor(x/3)*7631+Math.floor(y/2)*1741+id*331)*.52+hash(x*191+y*587+id*17)*.48;
  }
  function floorChunk(start,id,kind){
    const h=kind==='near'?27:kind==='path'?17:kind==='deep'?72:18,{c,g}=surface(CHUNK,h);
    const factor=kind==='near'?DEPTH.near:kind==='path'?DEPTH.path:DEPTH.front;
    const baseY=kind==='near'?105:kind==='path'?128:0;
    // A seeded ground surface is built in world coordinates, including the
    // irregular flecks at each edge. Chunks join without repeated strips.
    const image=g.createImageData(CHUNK,h),data=image.data;
    const samples=Array.from({length:Math.ceil(CHUNK/12)+1},(_,i)=>profileAt((start+i*12)/factor));
    for(let x=0;x<CHUNK;x++){
      const wx=start+x,k=Math.floor(x/12),t=(x%12)/12,a=samples[k],b=samples[k+1];
      const base=[0,1,2].map(i=>mix(a.ground[i],b.ground[i],t)),light=mix(a.light,b.light,t);
      const dirt=[mix(114,164,light*.45),mix(94,141,light*.45),mix(70,106,light*.45)];
      const topEdge=1.5+Math.sin(wx*.075)*.65+hash(Math.floor(wx/5)*771)*.8,bottomEdge=14.8+Math.sin(wx*.065+1.2)*.7-hash(Math.floor(wx/7)*129)*.75;
      const rut1=5+Math.sin(wx*.026)*1.1,rut2=11+Math.sin(wx*.032+1.5)*1.2;
      const dark=.19,baseGround=[mix(base[0],25,dark),mix(base[1],48,dark),mix(base[2],35,dark)];
      for(let y=0;y<h;y++){
        const noise=groundNoise(wx,y,kind.length+31),fine=hash(wx*137+y*53+179);
        let r,g0,b0;
        if(kind==='path'){
          const edge=smooth(Math.min(y-topEdge,bottomEdge-y)/2);
          const rut=.07*Math.exp(-((y-rut1)**2)/2.4)+.06*Math.exp(-((y-rut2)**2)/3);
          const earth=.92+noise*.29+(.08*Math.sin(wx*.027+y*.19))+.045*Math.sin(wx*.11+y*.81)-rut;
          const ground=.77+noise*.36;
          r=mix(base[0]*ground,dirt[0]*earth,edge);g0=mix(base[1]*ground,dirt[1]*earth,edge);b0=mix(base[2]*ground,dirt[2]*earth,edge);
          if(fine>.974&&y>3&&y<14){const q=.76+noise*.39;r=165*q;g0=153*q;b0=130*q;}
        }else{
          const d=kind==='deep'||kind==='front'?.83:.79;
          const f=d+noise*.60;r=baseGround[0]*f;g0=baseGround[1]*f;b0=baseGround[2]*f;
          if(fine>.96){const q=.65+noise*.3;r=119*q;g0=135*q;b0=76*q;}
        }
        const at=(y*CHUNK+x)*4;data[at]=r;data[at+1]=g0;data[at+2]=b0;
        data[at+3]=kind==='near'?Math.round(255*smooth((y-(1+Math.sin(wx*.045)*1.5+hash(Math.floor(wx/4)*379)*1.5))/5)):255;
      }
    }
    g.putImageData(image,0,0);
    const step=kind==='path'?9:6;
    for(let x=0;x<CHUNK;x+=step){
      const wx=start+x,n=hash(wx*71+459),y=Math.floor(hash(wx*13+201)*h);
      if(kind==='path'){
        if(n>.47&&y>2&&y<h-2){rect(g,x,y,1+Math.floor(n*3),1,n>.77?'#b3a18b':'#625745');if(n>.77)pixel(g,x,y-1,'#c3b69d');}
        if(n>.68){const edgeY=n>.85?15:1;line(g,x,edgeY,x+(n>.7?1:-1),edgeY-2,'#607e47');}
      }else{
        const green=n>.66?'#78945a':n>.38?'#53734a':'#284b37';
        line(g,x,y+2,x-1+(n>.5?1:-1),y-2-Math.floor(n*3),green);
      }
    }
    return c;
  }
  function prepare(distance=0,immediate=false,screenWidth=0,screenHeight=0){
    if(!loaded)return;
    const world=distance*.5;
    const tasks=[
      [world,DEPTH.far,'far',(x,id)=>distantChunk(x,id,DEPTH.far,false)],
      [world,DEPTH.mid,'mid',(x,id)=>distantChunk(x,id,DEPTH.mid,true)],
      [world,DEPTH.near,'near',(x,id)=>floorChunk(x,id,'near')],
      [world,DEPTH.path,'path',(x,id)=>floorChunk(x,id,'path')],
      [world,DEPTH.front,'front',(x,id)=>floorChunk(x,id,'front')]
    ];
    if(screenWidth&&screenHeight){
      const logical=Math.max(H,Math.ceil(screenHeight/screenWidth*W)),top=Math.floor((logical-H)/2);
      for(let y=160;y<logical-top;y+=72){const band=Math.floor(y/72);tasks.push([world+band*43,DEPTH.front,'deep:'+band,(x,id)=>floorChunk(x,id+band*17,'deep')]);}
    }
    for(const [offset,factor,key,build] of tasks){
      const start=Math.floor(offset*factor),first=Math.floor(start/CHUNK),last=Math.floor((start+W-1)/CHUNK);
      for(let i=first;i<=last+1;i++){
        const k=key+':'+i,fn=()=>build(i*CHUNK,i);
        if(immediate&&i<=last){prefetchQueue.delete(k);cached(k,fn);}else enqueue(k,fn);
      }
    }
  }
  const gradients=new Map();
  function radial(g,x,y,rx,ry,tone,alpha=1){
    const k=rx+':'+ry+':'+tone;
    if(!gradients.has(k)){
      const{c,g:a}=surface(rx*2+2,ry*2+2);a.translate(rx+1,ry+1);a.scale(1,ry/rx);
      const q=a.createRadialGradient(0,0,0,0,0,rx),rgb=tone==='shadow'?'14,32,27':tone==='gold'?'255,202,113':tone==='mist'?'174,217,196':'222,239,161';
      q.addColorStop(0,'rgba('+rgb+','+(tone==='shadow'?.55:.42)+')');q.addColorStop(.42,'rgba('+rgb+',.24)');q.addColorStop(1,'rgba('+rgb+',0)');a.fillStyle=q;a.fillRect(-rx,-rx,rx*2,rx*2);gradients.set(k,c);
    }
    g.save();g.globalAlpha*=alpha;g.drawImage(gradients.get(k),Math.round(x-rx-1),Math.round(y-ry-1));g.restore();
  }
  const shaftArt=Array.from({length:3},(_,i)=>{
    const{c,g}=surface(100,150),wide=30+i*9;
    const q=g.createLinearGradient(0,0,80,150);q.addColorStop(0,'rgba(247,250,198,.32)');q.addColorStop(.55,'rgba(232,242,184,.17)');q.addColorStop(1,'rgba(219,231,166,0)');
    g.fillStyle=q;g.beginPath();g.moveTo(9+i*3,0);g.lineTo(18+i*4,0);g.lineTo(75+wide/2,150);g.lineTo(75-wide/2,150);g.closePath();g.fill();return c;
  });
  function lightField(world){
    const p=profileAt(world),wave=.5+.5*Math.sin(world*.022+Math.sin(world*.008)*1.7);
    return clamp(p.light*.66+wave*.34,.2,1);
  }
  function fog(g,world,p,frame){
    const alpha=.10+p.wet*.14+(1-p.openness)*.045;
    const gr=g.createLinearGradient(0,75,0,125);gr.addColorStop(0,'rgba(166,201,187,0)');gr.addColorStop(.58,'rgba(166,201,187,'+alpha+')');gr.addColorStop(1,'rgba(166,201,187,0)');
    g.fillStyle=gr;g.fillRect(0,76,W,49);
    if(p.wet>.35)for(let i=0;i<3;i++){const x=mod(i*181-frame*.12-world*.04,W+140)-70;radial(g,x,111+i*3,75,15,'mist',p.wet*.22);}
  }
  function shafts(g,world,state,quality){
    const start=Math.floor(world*DEPTH.near);
    featureRange(start,W,135,54,34,100,(wx,i,x)=>{
      const p=profileAt(wx/DEPTH.near);
      if(hash(i*127+83)>p.openness*.75+.12)return;
      const opacity=.26+p.light*.45,shift=Math.round(Math.sin(state.frame*.012+i)*2);
      g.globalAlpha=opacity;g.drawImage(shaftArt[mod(i,3)],x-38+shift,-4);g.globalAlpha=1;
      const count=quality===0?2:quality===1?4:6;
      for(let j=0;j<count;j++){
        const phase=state.frame*(.02+hash(i*91+j)*.02)+i*11+j*27,yy=20+mod(phase,96),xx=x-28+yy*.44+Math.sin(phase*.31+j)*9+hash(j+i)*7;
        g.globalAlpha=.18+.29*(.5+.5*Math.sin(phase*.37));pixel(g,xx,yy,'#edf0b1');g.globalAlpha=1;
      }
    });
  }
  function specialFor(s){
    if(specialsById.has(s.id))return specialsById.get(s.id);
    const b=bag(Math.floor(s.id/specials.length),specials,2239),name=b[s.id%specials.length];
    const position=s.id===0?550:s.start+(s.end-s.start)*(.38+hash(seed+s.id*19)*.30);
    const out={name,world:position,layer:position*DEPTH.near,id:s.id};
    specialsById.set(s.id,out);return out;
  }
  function visibleSpecials(world){
    const start=world-220/DEPTH.near,end=world+(W+220)/DEPTH.near;
    const a=sectionIndex(start),b=sectionIndex(end),list=[];
    for(let i=Math.max(0,a-1);i<=Math.min(sections.length-1,b+1);i++)list.push(specialFor(sections[i]));
    return list.filter(o=>o.layer-world*DEPTH.near>-200&&o.layer-world*DEPTH.near<W+200);
  }
  const poolCache=new Map();
  function pool(g,x,y,width,frame,id,depth=10){
    const w=Math.round(width),h=Math.round(depth);
    // Irregular shallow surface, always contained within its own ground plane.
    const key=w+':'+h+':'+mod(id,9);
    if(!poolCache.has(key)){
      if(poolCache.size>70)poolCache.delete(poolCache.keys().next().value);
      const{c,g:a}=surface(w+2,h+2);
      for(let xx=-w/2;xx<w/2;xx++){
        const r=Math.sqrt(Math.max(0,1-(xx/(w/2))**2)),variation=.8+.2*hash(Math.floor(xx+mod(id,9))*91),hh=Math.max(1,Math.round(h*r*variation));
        rect(a,xx+w/2+1,(h+2-hh)/2,1,hh,'#253f44');if(hh>3)rect(a,xx+w/2+1,(h+2-hh)/2+1,1,hh-2,'#396565');
      }
      poolCache.set(key,c);
    }
    g.drawImage(poolCache.get(key),Math.round(x-w/2-1),Math.round(y-h/2-1));
    const count=Math.max(3,Math.floor(w/9));
    for(let j=0;j<count;j++){
      const a=hash(id*13+j*37),xx=x+(a-.5)*w*.82+Math.sin(frame*.046+j)*2,yy=y+(hash(j*99+id)-.5)*h*.65;
      rect(g,xx,yy,2+Math.floor(hash(j*19+id)*6),1,j%4===0?'#9eb8a4':'#578883');
    }
  }
  function drawSpecial(g,o,world,state){
    const x=Math.round(o.layer-world*DEPTH.near),id=o.id,name=o.name;
    if(name==='pool'){pool(g,x,118,90,state.frame,id,15);sprite(g,'mossRock',x-43,126,13,'near');sprite(g,'fernWide',x+36,126,21,'near');}
    else if(name==='streamBridge'){pool(g,x,116,116,state.frame,id,22);sprite(g,'bridge',x,125,30,'near');sprite(g,'fernWide',x-45,126,18);sprite(g,'fernSmall',x+44,126,15);}
    else if(name==='mushroomBank'){for(let j=0;j<5;j++)sprite(g,j%2?'mushroomsRed':'mushroomsBrown',x+(j-2)*14,126,8+hash(id*7+j)*9,'near',j%2===0);}
    else if(name==='flowerCarpet'){for(let j=0;j<7;j++)sprite(g,j%2?'flowersWhite':'flowersViolet',x+(j-3)*13,126,8+hash(j+id)*8,'sun',j%2===1);}
    else if(name==='nest'){sprite(g,'oakHollow',x,125,155,'near',false,Math.sin(state.frame*.022+id)*.007);sprite(g,'nest',x+18,56,15);}
    else if(name==='ancientOak')sprite(g,name,x,126,177,'near',false,Math.sin(state.frame*.015+id)*.005);
    else{
      const sizes={cabin:71,lookout:80,signpost:30,stoneArch:60,fallenLog:28,lantern:43};
      sprite(g,name,x,127,sizes[name]||34,'near',hash(id+992)>.65);
      if(name==='lantern'){const pulse=.75+.13*Math.sin(state.frame*.11+id);radial(g,x+8,99,21,26,'gold',pulse);radial(g,x+3,131,32,8,'gold',pulse*.6);}
      if(name==='cabin')radial(g,x-10,92,26,25,'gold',.18);
    }
  }
  function treeList(world,quality){
    const start=Math.floor(world*DEPTH.near),list=[],specials=visibleSpecials(world);
    featureRange(start,W,64,12,22,150,(wx,i,x)=>{
      const p=profileAt(wx/DEPTH.near),chance=clamp(p.density*.86,.24,.98);
      if(hash(i*137+seed)>chance||specials.some(o=>Math.abs(o.layer-wx)<(o.name==='nest'?64:49)))return;
      const name=speciesAt(wx/DEPTH.near,i+1139);
      let h=109+hash(i*41+531)*57;if(name.startsWith('young'))h*=.62;if(name.startsWith('pine'))h*=1.10;if(name==='ancientOak')h*=1.16;
      if(p.openness>.9)h*=.95;
      const base=119+Math.floor(hash(i*39+35)*9),tone=p.light<.49?'shade':p.light>.9?'sun':'near';
      list.push({name,x,wx,id:i,base,h,tone,flip:hash(i*17+8)>.55,profile:p});
    });
    list.sort((a,b)=>a.base-b.base);
    return {list,specials};
  }
  function wildlifeOnTree(g,o,state,quality){
    const r=hash(o.id*91+seed+42),phase=state.frame*.02+o.id*1.7;
    if(r>.79){
      // A perched animal stays with the entire tree, even while its crown sways.
      const y=o.base-o.h*.47,x=o.x+o.h*.06;
      if(r>.975&&o.profile.light<.58)sprite(g,Math.sin(phase*.8)>.94?'owlB':'owlA',x,y,14,'shade',o.flip);
      else if(r>.93)sprite(g,Math.sin(phase*5.4)>.72?'woodpeckerB':'woodpeckerA',x-2,y+13,13,'near',o.flip);
      else if(r>.85){const jump=mod(phase,8),lift=jump>5.8&&jump<7?Math.sin((jump-5.8)/1.2*Math.PI)*5:0;sprite(g,lift>1?'squirrelB':'squirrelA',x+Math.sin(phase)*5,y+3-lift,10,'near',o.flip);}
      else sprite(g,'birdA',x-12,y-7,8,'near',o.flip);
    }
  }
  function nearDetails(g,world,state,quality,drawAnimals=true){
    const {list,specials}=treeList(world,quality),start=Math.floor(world*DEPTH.near);
    g.save();g.beginPath();g.rect(0,-150,W,279);g.clip();
    // Back landscaping and occasional streams sit wholly behind the path.
    featureRange(start,W,91,37,28,90,(wx,i,x)=>{
      const p=profileAt(wx/DEPTH.near);
      if(p.wet>.65&&hash(i+941)>.71)pool(g,x,116,44+Math.floor(hash(i+7)*38),state.frame,i,10);
      if(p.rock>.6&&hash(i*7+42)>.38)sprite(g,'boulders',x,124,22+hash(i+42)*13,'shade',hash(i+12)>.5);
      if(hash(i*77+22)>.72)sprite(g,'fallenLog',x-16,125,19,'shade');
    });
    for(const o of list){
      const sway=quality>0?Math.sin(state.frame*(.012+hash(o.id*43)*.008)+o.id)*.008:0;
      sprite(g,o.name,o.x,o.base,o.h,o.tone,o.flip,sway);
      if(drawAnimals)wildlifeOnTree(g,o,state,quality);
    }
    // The old stable exit movement is preserved; a wooded rest station is
    // visible at the very beginning of the dedicated forest ride.
    if(world<165&&state.forestOnly){const x=35-start;sprite(g,'cabin',x,127,87,'near');radial(g,x-10,83,23,28,'gold',.14);}
    specials.forEach(o=>drawSpecial(g,o,world,state));
    featureRange(start,W,27,9,10,42,(wx,i,x)=>{
      const p=profileAt(wx/DEPTH.near);if(hash(i*293+7)>.78+p.density*.10)return;
      const n=pick(p.plants,i*391+seed),h=8+hash(i*83+55)*18,base=121+Math.round(hash(i*11)*7),tone=p.light<.48?'shade':'near';
      sprite(g,n,x,base,h,tone,hash(i+884)>.5,quality?Math.sin(state.frame*.03+i)*.025:0);
      if(hash(i+471)>.78)sprite(g,p.rock>.4?'mossRock':'moss',x+12,126,8+hash(i*119)*5,tone);
    });
    featureRange(start,W,93,63,26,40,(wx,i,x)=>{
      const p=profileAt(wx/DEPTH.near);if(hash(i+246)>p.density*.74+.14)return;
      const bushName=p.wet>.6?'fernWide':hash(i*113)>.5?'blackberry':'bush';
      sprite(g,bushName,x,126,18+hash(i+82)*8,p.light<.48?'shade':'near',hash(i+13)>.5,quality?Math.sin(state.frame*.025+i)*.016:0);
    });
    if(drawAnimals){
      featureRange(start,W,138,27,38,70,(wx,i,x)=>{
        const p=profileAt(wx/DEPTH.near),r=hash(i*691+seed),ph=state.frame*.044+i*4.1;
        if(r<.14){
          const jump=mod(ph,7),lift=jump<1.8?Math.sin(jump/1.8*Math.PI)*7:0;
          sprite(g,lift>1?'rabbitB':'rabbitA',x+Math.sin(ph*.35)*10,126-lift,10,'near',hash(i+332)>.5);
        }else if(r>.942&&p.openness<.8){
          sprite(g,Math.floor(ph*2)%2?'foxA':'foxB',x+Math.sin(ph*.38)*14,125,14,'shade',Math.sin(ph*.38)<0);
        }else if(r>.87&&r<.90){
          const lift=Math.abs(x-state.x*.5)<72||Math.sin(ph*.32)>.4;
          sprite(g,lift?'deerB':'deerA',x,122,lift?36:31,'mid',hash(i*41)>.5);
          sprite(g,lift?'deerB':'deerA',x+27,123,lift?30:25,'mid',false);
        }else if(p.openness>.62&&r<.39){
          const count=quality===0?1:2;
          for(let j=0;j<count;j++){const motion=ph*(1+j*.13)+j*2;const h=4+hash(i+j)*3;sprite(g,Math.floor(motion*6)%2?'butterflyA':'butterflyB',x+Math.sin(motion*.8)*12+j*9,119+Math.sin(motion)*4,h,'near',Math.cos(motion)<0);}
        }
      });
      // Existing pair and hedgehog events remain part of the forest.
      for(const pair of state.deerPairs||[]){
        const x=pair.x*.5,up=Math.abs(x-state.x*.5)<100;
        sprite(g,up?'deerB':'deerA',x,122,33*pair.scale,'mid',false);
        sprite(g,up?'deerB':'deerA',x+18,124,28*pair.scale,'mid',true);
      }
    }
    g.restore();
    return list;
  }
  function birdFlight(g,world,state,quality){
    if(quality===0)return;
    const start=Math.floor(world*DEPTH.mid);
    featureRange(start,W,280,111,44,82,(wx,i,x)=>{
      if(hash(i+531)>.39)return;
      const phase=state.frame*.024+i*2;
      const px=x+Math.sin(phase)*29,py=48+Math.sin(phase*1.4)*12+hash(i*39)*21;
      sprite(g,Math.floor(phase*7)%3?'birdB':'birdA',px,py,8,'soft',Math.cos(phase)<0);
    });
  }
  function groundDetails(g,world,state,trees,quality){
    const start=Math.floor(world),p=profileAt(world+120);
    // Tree shadows are tied to the tree origins, never to a second moving map.
    for(const o of trees)if(o.x>-45&&o.x<W+45)radial(g,o.x+18,135,36,5,'shadow',.35+(1-lightField(o.wx/DEPTH.near))*.33);
    featureRange(start,W,64,20,21,38,(wx,i,x)=>{
      const prof=profileAt(wx),light=lightField(wx);
      if(hash(i+521)>.27)radial(g,x,134,20+Math.floor(hash(i+828)*7),5,'sun',light*.38);
      if(prof.wet>.60&&hash(i*17+29)>.87)pool(g,x,136,14+Math.floor(hash(i*39)*18),state.frame,i,5);
      else if(hash(i+371)>.77)sprite(g,'leafLitter',x,130,3,'shade');
      if(hash(i+19)>.88)sprite(g,'branch',x+17,128,4,'shade');
    });
    // Existing mushroom opportunities are kept off the path.
    for(const group of state.mushrooms||[])for(const cap of group.caps||[])sprite(g,cap.type%2?'mushroomsRed':'mushroomsBrown',group.x*.5+cap.dx*.45,151,5+cap.height*.55,'near');
    if(p.wet>.2){
      featureRange(start,W,quality===0?175:110,66,27,40,(wx,i,x)=>{
        if(hash(i+888)>.55)return;
        const ph=state.frame*.07+i*4,yy=126+Math.sin(ph*.7)*3;
        if(hash(i+421)>.5)sprite(g,'bee',x+Math.sin(ph)*7,yy,3,'near',Math.cos(ph)<0);
        else sprite(g,'beetle',x+Math.sin(ph*.3)*4,128,3,'shade',Math.cos(ph*.3)<0);
      });
    }
  }
  function foreground(g,world,state,quality,top=144,bottom=160){
    const start=Math.floor(world*DEPTH.front);
    featureRange(start,W,20,4,8,32,(wx,i,x)=>{
      const p=profileAt(wx/DEPTH.front),n=pick(p.plants,i*823+seed),h=5+hash(i*41+17)*9;
      if(hash(i*73+77)>.84)return;
      // All foreground sprites are rooted below the road, never over rider
      // or gameplay. Taller foliage is still entirely beneath y=145.
      const base=bottom+1+Math.floor(hash(i*19)*3),height=Math.min(h,Math.max(2,base-top));
      sprite(g,n,x,base,height,p.light<.46?'shade':'near',hash(i+772)>.5,quality?Math.sin(state.frame*.04+i)*.035:0);
    });
    featureRange(start,W,63,32,19,27,(wx,i,x)=>{
      if(hash(i*79+top*293)>.66)return;
      const base=bottom+Math.floor(hash(i+top)*3)+1,h=Math.min(base-top,13+hash(i*13+top)*9);
      sprite(g,hash(i+top*19)>.3?'fernWide':'bush',x,base,h,'shade',hash(i+41)>.5,quality?Math.sin(state.frame*.024+i)*.026:0);
    });
    const p=profileAt(world+110);
    if(p.light<.62||p.wet>.55)featureRange(start,W,68,31,20,25,(wx,i,x)=>{
      if(hash(i+311)>.36)return;
      const count=quality===0?1:2+Math.floor(hash(i+27)*3);
      for(let j=0;j<count;j++){const ph=state.frame*.045+i*5+j*3,xx=x+j*3+Math.sin(ph)*4,yy=top+4+Math.cos(ph*.81)*6;
        radial(g,xx,yy,4,4,'gold',.29+.17*Math.sin(ph)**2);pixel(g,xx,yy,'#f1dc86');
      }
    });
    for(const animal of state.hedgehogs||[]){
      const x=animal.x*.5,y=154;
      if(art.hedgehogA)sprite(g,animal.curled?'hedgehogB':'hedgehogA',x,y,8,'near',true);
      else{
        // A tiny textured pixel silhouette is retained for older saves.
        rect(g,x-4,y-5,8,4,'#685542');rect(g,x-3,y-6,6,1,'#87745b');rect(g,x-5,y-2,10,2,'#483b32');
        if(!animal.curled){rect(g,x-6,y-3,4,2,'#bc9876');pixel(g,x-5,y-4,'#262620');}else rect(g,x-3,y-7,6,2,'#75614c');
      }
    }
  }
  function deepDecorations(g,world,state,top,bottom){
    const offset=Math.floor(top/72),start=Math.floor(world*DEPTH.front+offset*151),height=bottom-top;
    featureRange(start,W,28,7,14,35,(wx,i,x)=>{
      const id=i+offset*991,base=top+7+Math.floor(hash(id*71)*Math.max(1,height-7)),p=profileAt(wx/DEPTH.front);
      if(hash(id+613)>.74)return;
      const name=hash(id*89)>.55?'fernWide':pick(p.plants,id*131+7);
      const h=Math.min(base-top+5,8+hash(id+78)*24);
      sprite(g,name,x,base,h,'shade',hash(id+93)>.5,quality?Math.sin(state.frame*.018+id)*.014:0);
    });
  }
  const playerBuffer=surface(91,91),camera=surface(W,H,true);
  let quality=1,lastRender=0,slow=0,fast=0,lastTick=-1,lastPaintTime=0;
  function adapt(renderTime,state){
    if(state.frame===lastTick)return;lastTick=state.frame;
    const now=performance.now(),interval=lastPaintTime?now-lastPaintTime:0;lastPaintTime=now;
    if(renderTime>15||interval>35&&interval<250){slow++;fast=0;}else if(renderTime<7&&interval<25){fast++;slow=Math.max(0,slow-1);}else{slow=Math.max(0,slow-1);fast=0;}
    if(slow>=30){quality=Math.max(0,quality-1);slow=0;}
    if(fast>=220){quality=Math.min(2,quality+1);fast=0;}
  }
  function player(g,state,world){
    const x=Math.round(state.x*.5),y=Math.round(state.y*.5),light=lightField(world+x);
    radial(g,x-2,131,state.air?21:29,state.air?3:4,'shadow',state.air?.40:.85);
    if(state.running&&!state.air&&!state.starting){
      const d=state.distance,count=quality===0?3:6;
      for(let i=Math.max(0,Math.floor(d/15)-count+1);i<=Math.floor(d/15);i++){
        const age=(d-i*15)/15;if(age>count)continue;
        const a=.25*(1-age/count),xx=x-14-age*5.5,yy=131-age*1.4+hash(i*7)*3;
        g.globalAlpha=a;pixel(g,xx,yy,hash(i+5)>.85?'#7d8457':'#b5a07d');if(quality===2&&hash(i+45)>.86)pixel(g,xx-1,yy-1,'#998759');g.globalAlpha=1;
      }
    }
    if(!window.PonySprite)return;
    const p=PonySprite.pose(state,!!state.preview);if(!p)return;
    if(state.preview){PonySprite.paint(g,p,x,y,.69);return;}
    const {c,g:a}=playerBuffer,dim=c.width,scale=dim/181,ox=p.meta.originX*scale,oy=p.meta.originY*scale;
    a.clearRect(0,0,dim,dim);PonySprite.paint(a,p,ox,oy,.5);
    a.globalCompositeOperation='source-atop';
    if(light<.69)a.fillStyle='rgba(26,66,60,'+(.25*(1-light)/.8)+')';
    else a.fillStyle='rgba(249,224,158,'+Math.min(.17,(light-.65)*.44)+')';
    a.fillRect(0,0,dim,dim);a.globalCompositeOperation='source-over';
    g.drawImage(c,Math.round(x-ox),Math.round(y-oy));
  }
  function fallingLeaves(g,world,state,quality){
    const start=Math.floor(world*DEPTH.near),count=quality===0?3:quality===1?7:12;
    featureRange(start,W,51,16,18,30,(wx,i,x)=>{
      if(mod(i,14)>=count)return;
      const phase=mod(state.frame*(.23+hash(i+711)*.19)+i*31,142);
      const yy=phase-8;if(yy<3||yy>126)return;
      const xx=x+Math.sin(phase*.09+i)*5+phase*.03;
      const c=hash(i+3)>.65?'#b5aa65':'#6e985b';pixel(g,xx,yy,c);if(quality>0)pixel(g,xx+Math.round(Math.sin(phase*.3)),yy+1,'#567747');
    });
  }
  function render(dest,state,alpha=1){
    const before=performance.now(),world=state.distance*.5,g=camera.g,p=profileAt(world+120);
    sky(g,state,world);
    if(loaded){
      plane(g,world,DEPTH.far,'far',(x,id)=>distantChunk(x,id,DEPTH.far,false),-UP);
      fog(g,world,p,state.frame);
      plane(g,world,DEPTH.mid,'mid',(x,id)=>distantChunk(x,id,DEPTH.mid,true),-UP);
      plane(g,world,DEPTH.near,'near',(x,id)=>floorChunk(x,id,'near'),105);
      const trees=nearDetails(g,world,state,quality);
      const canopyShade=g.createLinearGradient(0,0,0,110);
      canopyShade.addColorStop(0,'rgba(9,34,30,'+(.05+(1-p.openness)*.22)+')');canopyShade.addColorStop(.66,'rgba(10,33,30,.025)');canopyShade.addColorStop(1,'rgba(10,33,30,0)');
      g.fillStyle=canopyShade;g.fillRect(0,0,W,110);
      birdFlight(g,world,state,quality);shafts(g,world,state,quality);fallingLeaves(g,world,state,quality);
      plane(g,world,DEPTH.path,'path',(x,id)=>floorChunk(x,id,'path'),128);
      plane(g,world,DEPTH.front,'front',(x,id)=>floorChunk(x,id,'front'),145);
      groundDetails(g,world,state,trees,quality);
      player(g,state,world);foreground(g,world,state,quality);
    }else{
      rect(g,0,104,W,25,'#43664e');rect(g,0,129,W,16,'#88775f');rect(g,0,145,W,15,'#3e6247');player(g,state,world);
    }
    dest.save();dest.globalAlpha*=alpha;dest.imageSmoothingEnabled=false;
    dest.drawImage(camera.c,0,0,dest.canvas.width,dest.canvas.height);dest.restore();
    lastRender=performance.now()-before;adapt(lastRender,state);
  }
  let expansion=surface(W,H,true);
  function extension(dest,state){
    const w=dest.canvas.width,h=dest.canvas.height,logical=Math.max(H,Math.ceil(h/w*W)),top=Math.floor((logical-H)/2),world=state.distance*.5;
    if(expansion.c.height!==logical)expansion=surface(W,logical,true);
    const g=expansion.g;g.save();g.translate(0,top);
    sky(g,state,world,-top,logical-top);
    if(loaded){
      if(top>0){
        g.save();g.beginPath();g.rect(0,-top,W,top+1);g.clip();
        plane(g,world,DEPTH.far,'far',(x,id)=>distantChunk(x,id,DEPTH.far,false),-UP);
        plane(g,world,DEPTH.mid,'mid',(x,id)=>distantChunk(x,id,DEPTH.mid,true),-UP);
        const trees=treeList(world,0);for(const o of trees.list)sprite(g,o.name,o.x,o.base,o.h,o.tone,o.flip,Math.sin(state.frame*.015+o.id)*.008);
        if(top>UP){
          // Above the actual treetops there is open air, not another row of
          // floating trunks. High clouds extend the same sky on tall screens.
          for(let row=0,y=-125;y>-top+12;y-=112,row++){
            const start=Math.floor(world*.035+state.frame*.04+row*137);
            featureRange(start,W,295,43+row*19,53,120,(wx,i,x)=>{
              if(hash(i+row*83)>.52)return;
              g.globalAlpha=.24+hash(i+row)*.17;
              g.drawImage(cloudShapes[mod(i+row,3)],x,y+Math.round((hash(i*83+row)-.5)*37));
              g.globalAlpha=1;
            });
          }
        }
        const p=profileAt(world+120),opacity=.05+(1-p.openness)*.22,q=g.createLinearGradient(0,-top,0,0);
        q.addColorStop(0,'rgba(9,34,30,'+Math.min(.34,opacity+.08)+')');q.addColorStop(1,'rgba(9,34,30,'+opacity+')');
        g.fillStyle=q;g.fillRect(0,-top,W,top);
        g.restore();
      }
      for(let y=160;y<logical-top;y+=72){
        plane(g,world+Math.floor(y/72)*43,DEPTH.front,'deep:'+Math.floor(y/72),(x,id)=>floorChunk(x,id+Math.floor(y/72)*17,'deep'),y);
        if(y<410)deepDecorations(g,world,state,y,Math.min(logical-top,y+72));
      }
      if(logical-top>225){const q=g.createLinearGradient(0,185,0,logical-top);q.addColorStop(0,'rgba(15,35,27,0)');q.addColorStop(1,'rgba(15,35,27,.64)');g.fillStyle=q;g.fillRect(0,185,W,logical-top-185);}
    }
    g.drawImage(camera.c,0,0);g.restore();dest.save();dest.imageSmoothingEnabled=false;dest.drawImage(expansion.c,0,0,w,h);dest.restore();
  }
  function reset(newSeed=52183){seed=newSeed|0;sections.length=0;specialsById.clear();cache.clear();seenSprites.clear();cacheEpoch++;prefetchQueue.clear();prefetchPending=false;ensureSections(0);quality=(navigator.deviceMemory&&navigator.deviceMemory<=4)||window.matchMedia('(pointer: coarse)').matches?0:1;slow=0;fast=0;lastTick=-1;lastPaintTime=0;previewEpoch=null;}
  let previewEpoch=null;
  const previewSurface=surface(W,H,true);
  function preview(dest,state){
    if(previewEpoch===null||state.frame<previewEpoch)previewEpoch=state.frame;
    const d=Math.max(0,(state.frame-previewEpoch)*5.2);
    render(previewSurface.g,{...state,distance:d,x:450,y:260,air:false,starting:false,running:true,forestOnly:false,preview:true,deerPairs:[],hedgehogs:[],mushrooms:[]});
    dest.save();dest.imageSmoothingEnabled=false;dest.drawImage(previewSurface.c,110,0,230,H,0,0,dest.canvas.width,dest.canvas.height);dest.restore();
  }
  reset();
  // A small public inspection surface also lets the actual game report the
  // current habitat and adapt its woodland soundscape to it.
  window.ForestArt={render,extension,preview,reset,prepare,ready:()=>loaded,section:distance=>profileAt(distance*.5+92),
    inspect:()=>({sections:sections.map(s=>({start:s.start,end:s.end,name:habitats[s.type].name,special:specialFor(s).name})),cache:cache.size,quality,lastRender,assets:Object.keys(art).length,seen:[...seenSprites],depths:{...DEPTH}})};
})();
