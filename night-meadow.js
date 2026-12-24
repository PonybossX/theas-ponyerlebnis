/* The night meadow is drawn to a native 450 x 160 pixel-art camera.
   Its reusable transparent sprites and vertically stacked, scrolling tiles
   are independent of the pony runner's simulation and collision coordinates. */
(() => {
  'use strict';
  const WIDTH=450, HEIGHT=160, ROAD=130, TILE=720;
  const C=['#050e21','#09172e','#0e2241','#153453','#214d66'];
  const mod=(x,n)=>((x%n)+n)%n;
  const hash=(n)=>{n=Math.imul(n^61,0x27d4eb2d);n=Math.imul(n^(n>>>15),0x85ebca6b);return ((n^(n>>>13))>>>0)/4294967296;};
  const rng=(seed)=>()=>hash(seed++);
  const n=(a,b,t)=>a+(b-a)*t;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function surface(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  function sheet(w,h,paint){const c=surface(w,h);paint(c.getContext('2d'));return c;}
  function rect(g,x,y,w,h,c){if(w<=0||h<=0)return;g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));}
  function pix(g,x,y,c){rect(g,x,y,1,1,c);}
  function polygon(g,pts,c){
    const y0=Math.floor(Math.min(...pts.map(p=>p[1]))),y1=Math.ceil(Math.max(...pts.map(p=>p[1])));
    g.fillStyle=c;
    for(let y=y0;y<y1;y++){const xs=[];for(let i=0,j=pts.length-1;i<pts.length;j=i++){
      const [a,b]=pts[j],[d,e]=pts[i];if((b<=y+.5&&e>y+.5)||(e<=y+.5&&b>y+.5))xs.push(a+(y+.5-b)*(d-a)/(e-b));
    }xs.sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2){const x=Math.round(xs[k]);g.fillRect(x,y,Math.max(1,Math.round(xs[k+1])-x),1);}}
  }
  function ellipse(g,x,y,rx,ry,c){g.fillStyle=c;for(let i=Math.ceil(-ry);i<=ry;i++){const w=Math.sqrt(Math.max(0,1-(i/ry)**2))*rx;g.fillRect(Math.round(x-w),Math.round(y+i),Math.round(w*2)+1,1);}}
  function line(g,x0,y0,x1,y1,c,width=1){
    x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
    const dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1;let err=dx+dy;
    for(;;){rect(g,x0-Math.floor(width/2),y0-Math.floor(width/2),width,width,c);if(x0===x1&&y0===y1)break;const e=2*err;if(e>=dy){err+=dy;x0+=sx;}if(e<=dx){err+=dx;y0+=sy;}}
  }
  function shade(hex,amount){
    const value=parseInt(hex.slice(1),16),r=value>>16,g=(value>>8)&255,b=value&255;
    if(amount<0)return '#'+[r,g,b].map(v=>Math.round(v*(1+amount)).toString(16).padStart(2,'0')).join('');
    return '#'+[r,g,b].map((v,i)=>Math.round(n(v,[178,205,233][i],amount)).toString(16).padStart(2,'0')).join('');
  }
  const glowcache=new Map();
  function glow(g,x,y,rx,ry,color='gold',opacity=1){
    const key=rx+':'+ry+':'+color;
    if(!glowcache.has(key))glowcache.set(key,sheet(rx*2+2,ry*2+2,p=>{
      p.save();p.translate(rx+1,ry+1);p.scale(1,ry/rx);
      const grd=p.createRadialGradient(0,0,0,0,0,rx);
      const rgb=color==='gold'?'255,187,79':color==='moon'?'183,216,255':'255,242,171';
      grd.addColorStop(0,'rgba('+rgb+',.58)');grd.addColorStop(.26,'rgba('+rgb+',.25)');grd.addColorStop(.65,'rgba('+rgb+',.075)');grd.addColorStop(1,'rgba('+rgb+',0)');
      p.fillStyle=grd;p.fillRect(-rx,-rx,2*rx,2*rx);p.restore();
    }));
    g.save();g.globalAlpha*=opacity;g.drawImage(glowcache.get(key),Math.round(x)-rx-1,Math.round(y)-ry-1);g.restore();
  }
  function repeat(g,asset,distance,factor,y=0){
    const x=-Math.floor(mod(distance*factor,asset.width));
    for(let p=x;p<WIDTH;p+=asset.width)g.drawImage(asset,p,y);
  }
  function eachWorld(distance,factor,spacing,offset,margin,fn){
    const d=Math.floor(distance*factor);
    for(let i=Math.floor((d-offset-margin)/spacing);i<=Math.ceil((d-offset+WIDTH+margin)/spacing);i++)
      fn(i*spacing+offset-d,i,i*spacing+offset);
  }
  function eachOrganic(distance,factor,spacing,offset,margin,jitter,fn){
    const d=Math.floor(distance*factor);
    for(let i=Math.floor((d-offset-margin-jitter)/spacing);i<=Math.ceil((d-offset+WIDTH+margin+jitter)/spacing);i++){
      const world=i*spacing+offset+Math.round((hash(i*89+offset)-.5)*jitter*2);
      fn(world-d,i,world);
    }
  }

  // Seamless, textured hills. Each band has its own wavelength, palette and speed.
  const hillSpecs=[
    {y:67,a:9,b:4,phase:.2,base:'#132c50',light:'#24456a',dark:'#102443',seed:11},
    {y:81,a:10,b:4,phase:2.5,base:'#193b55',light:'#2b5068',dark:'#142e46',seed:91},
    {y:95,a:9,b:4,phase:4.5,base:'#244953',light:'#325c60',dark:'#1c3a46',seed:174},
    {y:109,a:8,b:3,phase:1.1,base:'#294b45',light:'#375b4d',dark:'#203d40',seed:295}
  ];
  function hillY(s,x){return Math.round(s.y+s.a*Math.sin(x/TILE*Math.PI*4+s.phase)+s.b*Math.sin(x/TILE*Math.PI*8+s.phase*.75));}
  const hills=hillSpecs.map((s,index)=>sheet(TILE,HEIGHT,g=>{
    const random=rng(s.seed);
    for(let x=0;x<TILE;x++){const y=hillY(s,x);rect(g,x,y,1,HEIGHT-y,s.base);pix(g,x,y,s.light);}
    // Clustered stippling, with texture following the ridge rather than a uniform noise screen.
    for(let i=0;i<(index+1)*1250;i++){
      const x=Math.floor(random()*TILE),y=hillY(s,x)+Math.floor(random()*(HEIGHT-hillY(s,x)));
      const distance=y-hillY(s,x);const color=random()<.57?s.dark:s.light;
      rect(g,x,y,random()<.16?3:1,random()<.18&&distance>6?2:1,color);
    }
    if(index===1||index===2)for(let center=22;center<TILE-15;center+=48+Math.floor(random()*75)){
      // Small groves gather naturally in hollows instead of a uniform row of identical symbols.
      const count=3+Math.floor(random()*5);
      for(let j=0;j<count;j++){
        const x=center+j*4,y=hillY(s,x)+3,h=5+Math.floor(random()*8),r=2+Math.floor(random()*3);
        rect(g,x,y-h,1,h,s.dark);
        ellipse(g,x-1,y-h+2,r,Math.round(r*.9),s.dark);
        ellipse(g,x+1,y-h+1,r,Math.round(r*.95),s.dark);
        if(random()>.35){ellipse(g,x+1,y-h-1,Math.max(1,r-2),Math.max(1,r-2),s.base);pix(g,x+2,y-h-2,s.light);}
      }
    }
  }));

  function makeTree(seed,birch=false){
    const random=rng(seed),leaf=['#102728','#19372f','#284a37','#385943','#4d6b46','#63804b','#87965a'];
    return sheet(104,108,g=>{
      const trunk=birch?['#2a3a40','#667673','#a1a599','#c6c7a3']:['#211f24','#352b2a','#533b31','#75513a'];
      polygon(g,[[44,106],[37,107],[42,100],[45,85],[44,66],[40,49],[31,31],[35,29],[45,45],[50,64],[54,46],[66,34],[76,28],[78,32],[68,40],[59,52],[54,74],[55,94],[62,106],[67,108],[55,107],[49,102]],trunk[0]);
      polygon(g,[[46,103],[47,82],[45,63],[47,55],[51,69],[52,91],[56,105],[51,104]],trunk[2]);
      line(g,50,85,52,102,trunk[3]);line(g,46,74,45,91,trunk[1],2);
      const branches=[[[50,70],[36,49],[20,43]],[[51,60],[49,37],[57,21]],[[52,66],[67,48],[84,43]],[[46,58],[31,36],[19,32]],[[53,54],[69,30],[85,23]]];
      branches.forEach(b=>{for(let i=1;i<b.length;i++){line(g,...b[i-1],...b[i],trunk[0],i===1?5:2);line(g,b[i-1][0]+1,b[i-1][1],b[i][0]+1,b[i][1],trunk[2],1);}});
      if(birch)for(let i=0;i<12;i++){const y=53+i*4;rect(g,46+(i%2)*3,y,3,1,trunk[0]);}
      // Overlapping clusters have dark underside, a midtone crown and bright moonlit top edges.
      const lobes=[[14,35,12,13],[27,22,17,16],[46,13,18,12],[66,17,14,16],[84,32,16,17],[83,49,15,12],[60,44,17,15],[35,44,17,12],[16,49,12,8],[51,30,22,18]]
        .map(([x,y,a,b],j)=>[x+Math.round((hash(seed+j*31)-.5)*11),y+Math.round((hash(seed+j*88)-.5)*9),a+Math.round((hash(seed+j*17)-.5)*4),b]);
      for(const [x,y,rx,ry] of lobes)ellipse(g,x,y+3,rx,ry,leaf[0]);
      for(let l=0;l<lobes.length;l++){
        const [x,y,rx,ry]=lobes[l];ellipse(g,x,y,rx-1,ry-2,leaf[1]);ellipse(g,x+1,y-3,rx-4,Math.max(2,ry-5),leaf[2]);
        // Layer small, irregular leaf masses over the larger rounded crown.
        for(let j=0;j<20;j++){
          const dx=(random()-.5)*rx*1.65,dy=(random()-.5)*ry*1.6;if((dx/rx)**2+(dy/ry)**2>.7)continue;
          const radius=2+Math.floor(random()*3),col=leaf[dy>2?1:dy<-3?3:2],px=Math.round(x+dx),py=Math.round(y+dy);
          ellipse(g,px,py+1,radius,Math.max(1,radius-1),leaf[1]);ellipse(g,px,py,radius,Math.max(1,radius-1),col);
          if(dy<0)line(g,px,py-radius+1,px+radius-1,py-1,leaf[4]);
        }
        // Broad shaded masses carry the silhouette; a small number of lit leaf groups give it texture.
        for(let j=0;j<83;j++){
          const dx=(random()-.5)*2*rx,dy=(random()-.5)*2*ry;
          if((dx/rx)**2+(dy/ry)**2>.91)continue;
          const color=leaf[clamp(Math.floor(1.8+(dy<0?1.6:0)+(dx>0?.5:0)+random()*1.8),1,leaf.length-1)];
          const w=1+Math.floor(random()*3);rect(g,x+dx,y+dy,w,1+Math.floor(random()*2),color);
          if(random()<.15&&dy<-3&&dx>1)pix(g,x+dx,y+dy-1,leaf[6]);
        }
      }
      // Gaps in the crown reveal the forked trunk and short branches.
      polygon(g,[[48,72],[43,59],[36,47],[33,47],[38,56],[44,68],[45,76]],trunk[0]);
      line(g,48,69,65,54,trunk[1],2);line(g,62,56,76,46,trunk[0]);
      line(g,51,63,55,43,trunk[0],2);line(g,44,66,36,50,trunk[2]);
      // Separated twig and leaf groups make an irregular silhouette around the branches.
      for(let i=0;i<75;i++){const a=random()*Math.PI*2,rx=36+random()*12,ry=22+random()*11,x=52+Math.cos(a)*rx,y=35+Math.sin(a)*ry;if(y<5||y>63)continue;rect(g,x,y,2+random()*2,1+random()*2,leaf[1+Math.floor(random()*4)]);}
      line(g,49,94,43,104,trunk[2],2);line(g,52,93,60,105,trunk[1],2);
      for(let i=0;i<22;i++){const y=78+random()*21;pix(g,47+random()*7,y,trunk[1+Math.floor(random()*2)]);}
    });
  }
  const trees=[makeTree(322),makeTree(712),makeTree(2229),makeTree(418,true)];
  function animateTree(g,asset,x,y,w,h,frame,id){
    // The complete artwork is attached to one world point. Shifting a cut
    // canopy independently made a visible seam through the branches.
    g.drawImage(asset,Math.round(x),Math.round(y),w,h);
    if(hash(id+217)>.55){
      const phase=mod(frame*.035+id*7.1,12);
      if(phase<2){g.globalAlpha=.42*(1-phase/2);pix(g,x+w*.7+Math.sin(phase)*2,y+h*.24+phase*4,'#92a76d');g.globalAlpha=1;}
    }
  }
  const distantTree=sheet(25,32,g=>{
    rect(g,11,15,3,17,'#173039');
    [[8,14,7,9],[12,8,7,7],[19,15,6,8],[13,17,9,7]].forEach(([x,y,a,b])=>ellipse(g,x,y,a,b,'#17333d'));
    const random=rng(19);for(let i=0;i<90;i++){const x=4+random()*18,y=5+random()*15;if(((x-12)/11)**2+((y-12)/10)**2<1)rect(g,x,y,2,1,['#28484c','#315355','#1d3946'][i%3]);}
  });
  function makeCloud(seed){return sheet(132,38,g=>{
    const random=rng(seed),lobes=[[18,26,15,9],[31,17,17,13],[52,13,20,12],[69,19,18,12],[87,25,16,8],[108,27,19,6]];
    for(const [x,y,a,b] of lobes)ellipse(g,x,y,a,b,'#112640');
    for(const [x,y,a,b] of lobes){ellipse(g,x,y-2,a-1,b-2,'#1c3651');ellipse(g,x-2,y-5,a-4,Math.max(2,b-4),'#284863');
      for(let i=0;i<55;i++){const dx=(random()-.5)*a*2,dy=(random()-.5)*b*2;if((dx/a)**2+(dy/b)**2>.72)continue;rect(g,x+dx,y+dy-2,1+random()*3,1+random()*2,dy<0?'#31536e':'#1a304b');}}
    for(let i=0;i<22;i++){const x=7+random()*119,y=29+random()*5;rect(g,x,y,3+random()*8,1,'#1a3049');}
  });}
  const clouds=[makeCloud(109),makeCloud(227)];
  const skyTile=sheet(WIDTH,HEIGHT,g=>{
    const grad=g.createLinearGradient(0,0,0,116);C.forEach((c,i)=>grad.addColorStop(i/4,c));g.fillStyle=grad;g.fillRect(0,0,WIDTH,HEIGHT);
    const random=rng(628);
    for(let i=0;i<880;i++){const x=random()*WIDTH,y=random()*112;pix(g,x,y,i%3?'rgba(50,95,141,.13)':'rgba(108,147,180,.12)');}
  });
  const constellations=[
    [[0,4],[7,0],[15,4],[22,1],[29,5]],[[0,3],[6,0],[13,4],[11,11],[3,11]],
    [[0,2],[7,6],[14,0],[21,6],[29,2]],[[0,0],[4,8],[12,12],[19,8],[24,0]],
    [[0,6],[7,1],[13,6],[19,0],[24,7],[17,12]],[[0,9],[6,5],[13,0],[19,4],[26,10],[19,14]]
  ];
  const moonArt=sheet(31,31,g=>{
    for(let y=-14;y<=14;y++)for(let x=-14;x<=14;x++){
      const d=x*x+y*y,cut=(x-7)**2+(y+1)**2;
      if(d<=14.2**2&&cut>12.1**2)pix(g,x+15,y+15,hash(x*391+y*97)>.76?'#d5d9c4':d>12.5**2?'#e6e6cc':'#fff1c7');
    }
  });
  function sky(g,state,top=0,bottom=HEIGHT){
    if(top<0){rect(g,0,top,WIDTH,-top,C[0]);}
    g.drawImage(skyTile,0,0);
    // A stable star field extends into newly revealed vertical camera space.
    const step=12;
    for(let gy=Math.floor(top/step);gy<=Math.ceil(Math.min(bottom,94)/step);gy++)for(let gx=0;gx<Math.ceil(WIDTH/step);gx++){
      const seed=gy*193+gx*977+548;if(hash(seed)<.61)continue;
      const x=gx*step+Math.floor(hash(seed+1)*step),y=gy*step+Math.floor(hash(seed+2)*step);
      const bright=hash(seed+3),twinkle=.85+.15*Math.sin(state.frame*.025+seed);
      if(bright>.95){glow(g,x,y,4,4,'moon',.24*twinkle);pix(g,x,y,'#f9efd0');}
      else pix(g,x,y,bright>.7?'#9abacb':bright>.35?'#6086a6':'#385c84');
    }
    eachWorld(state.distance,.019,230,69,30,(x,i)=>{
      const p=constellations[mod(i,constellations.length)],y=11+mod(i,3)*9;
      for(let j=0;j<p.length;j++){if(j)line(g,x+p[j-1][0],y+p[j-1][1],x+p[j][0],y+p[j][1],'#385777');pix(g,x+p[j][0],y+p[j][1],'#bdd5dc');}
    });
    const mx=WIDTH-47,my=24;
    glow(g,mx,my,31,31,'moon',.62);
    g.drawImage(moonArt,mx-15,my-15);
    eachWorld(state.distance+state.frame*.7,.043,180,22,145,(x,i)=>{
      if(mod(i,4)===2)return;
      g.save();g.globalAlpha=.86;g.drawImage(clouds[mod(i,2)],x,5+mod(i,3)*15);g.restore();
    });
    const cycle=mod(state.frame,920),epoch=Math.floor(state.frame/920);
    if(cycle>215&&cycle<252){const p=(cycle-215)/37,x=70+hash(epoch+715)*260+p*48,y=4+hash(epoch+99)*33+p*19;
      for(let i=1;i<15;i++){g.globalAlpha=(1-i/15)*.8;pix(g,x-i,y-i*.4,'#b8d5ec');}g.globalAlpha=1;pix(g,x,y,'#fff7d9');
    }
  }

  // Two different farm buildings and a windmill stay in the far landscape.
  const farmhouse=sheet(57,40,g=>{
    polygon(g,[[0,22],[20,6],[41,21],[55,24],[55,37],[2,37]],'#25323f');
    rect(g,5,21,32,17,'#575448');rect(g,37,25,18,13,'#414749');
    polygon(g,[[0,22],[20,4],[40,20],[59,24],[55,27],[37,25],[20,10],[5,26]],'#192634');
    line(g,1,22,20,5,'#546272');line(g,20,6,39,20,'#6a7273');
    for(let y=12;y<24;y+=3)line(g,11+Math.max(0,22-y),y,Math.min(39,y+9),y,'#344453');
    rect(g,40,9,5,13,'#343638');rect(g,39,8,7,2,'#555556');
    [[10,25],[27,25],[44,28]].forEach(([x,y])=>{rect(g,x-1,y-1,6,7,'#171e27');rect(g,x,y,4,5,'#e7a44e');pix(g,x+1,y+1,'#ffdab1');rect(g,x+2,y,1,5,'#8a573c');});
    rect(g,18,29,7,9,'#242b2c');rect(g,20,30,3,7,'#e4a55a');
    line(g,4,36,55,36,'#1b2a32');
  });
  const stable=sheet(85,92,g=>{
    const random=rng(45);
    polygon(g,[[1,31],[42,2],[82,30],[82,91],[3,91]],'#211f2a');
    rect(g,5,32,75,58,'#54413b');
    for(let x=6;x<80;x+=5){rect(g,x,33,1,57,'#372e32');rect(g,x+1,33,1,57,'#775247');}
    for(let i=0;i<330;i++){const x=7+random()*70,y=34+random()*54;rect(g,x,y,1,2,i%2?'#614840':'#403436');}
    polygon(g,[[0,33],[42,0],[84,31],[77,35],[42,8],[6,36]],'#29313e');
    for(let y=8;y<32;y+=3){const a=42-(y-4)*1.25,b=42+(y-4)*1.25;line(g,a,y,b,y,'#435260');}
    line(g,0,32,42,0,'#66717c',2);line(g,42,0,84,31,'#495561',2);
    rect(g,7,35,4,53,'#8a6250');rect(g,74,35,4,53,'#715143');
    rect(g,19,50,42,42,'#101825');rect(g,22,53,36,39,'#091421');
    rect(g,18,49,3,42,'#9a724f');rect(g,58,49,3,42,'#8a5e46');rect(g,18,48,43,3,'#a47a54');
    [[12,36],[62,36]].forEach(([x,y])=>{rect(g,x-1,y-1,11,10,'#251d24');rect(g,x,y,9,8,'#c3894c');rect(g,x,y,9,3,'#f7c875');rect(g,x+4,y,1,8,'#6d503c');rect(g,x,y+4,9,1,'#6d503c');});
    rect(g,4,89,76,3,'#343339');
  });
  const windmillBase=sheet(27,36,g=>{
    const x=13,y=35;
    polygon(g,[[x-10,y],[x+9,y],[x+5,y-25],[x-6,y-25]],'#3a4148');
    polygon(g,[[x-12,y-25],[x,y-34],[x+12,y-25]],'#202f40');line(g,x-12,y-25,x,y-34,'#6c7380');
    rect(g,x-6,y-18,3,13,'#4f5558');rect(g,x-2,y-10,4,5,'#e1a654');
  });
  const windmillBlades=Array.from({length:64},(_,i)=>sheet(57,57,g=>{
    const x=28,cy=28,angle=i/64*Math.PI/2;
    for(let j=0;j<4;j++){
      const a=angle+j*Math.PI/2,dx=Math.cos(a),dy=Math.sin(a),px=-dy,py=dx;
      const p=(d,w)=>[Math.round(x+dx*d+px*w),Math.round(cy+dy*d+py*w)];
      line(g,x,cy,...p(24,0),'#6a7176',1);
      polygon(g,[p(7,0),p(25,0),p(25,4),p(7,4)],'#4c5c69');
      for(let d=8;d<26;d+=4)line(g,...p(d,0),...p(d,4),'#93928a');
      line(g,...p(7,4),...p(25,4),'#75828b');
    }
    rect(g,x-2,cy-2,5,5,'#9b8061');pix(g,x,cy,'#cfb07a');
  }));
  function drawWindmill(g,x,y,state){
    g.drawImage(windmillBase,x-13,y-35);
    const i=Math.floor(mod((state.frame*.006+1)/(Math.PI/2),1)*64);
    g.drawImage(windmillBlades[i],x-28,y-54);
  }

  const grassColors=['#152e2e','#1e3b34','#284939','#31563e','#446647','#58754b','#82945d'];
  function grassPatch(g,x,y,height,color,lean=0){
    line(g,x,y,x-2+lean,y-height,color);line(g,x,y,x+1+lean,y-height+1,color);pix(g,x+2,y-2,color);
  }
  const verge=sheet(TILE,26,g=>{
    const r=rng(11191);rect(g,0,0,TILE,26,'#29483d');
    for(let i=0;i<2500;i++){const x=r()*TILE,y=r()*26,col=grassColors[Math.floor(r()*4)];rect(g,x,y,1+r()*3,1+r()*2,col);}
    for(let i=0;i<490;i++){const x=r()*TILE,y=8+r()*17;grassPatch(g,x,y,2+r()*7,grassColors[2+Math.floor(r()*4)]);}
  });
  const foreground=sheet(TILE,80,g=>{
    const r=rng(4539);
    for(let y=0;y<80;y++)rect(g,0,y,TILE,1,y<10?'#24453a':y<34?'#1b382f':'#102b2c');
    for(let i=0;i<4200;i++){const y=r()*80,x=r()*TILE,col=grassColors[Math.floor(r()*(y>35?3:4))];rect(g,x,y,1+r()*4,1+r()*2,col);}
    for(let i=0;i<1280;i++){const x=r()*TILE,y=r()*80;grassPatch(g,x,y,2+r()*8,grassColors[Math.floor(r()*(y>35?4:6))]);}
  });
  const deepForeground=sheet(TILE,80,g=>{
    const r=rng(9024);rect(g,0,0,TILE,80,'#1b382f');
    for(let i=0;i<4400;i++){const x=r()*TILE,y=r()*80;rect(g,x,y,1+r()*4,1+r()*2,grassColors[Math.floor(r()*4)]);}
    for(let i=0;i<1280;i++){const x=r()*TILE,y=r()*80;grassPatch(g,x,y,3+r()*8,grassColors[1+Math.floor(r()*4)]);}
  });
  const road=sheet(TILE,15,g=>{
    const r=rng(176);for(let y=0;y<15;y++)rect(g,0,y,TILE,1,['#34463f','#645745','#88735d','#8d7963','#7d6a58','#776553','#7c6b5a','#877360','#88745f','#7c6a54','#74604d','#695947','#685545','#4e463d','#36483c'][y]);
    const colors=['#66574c','#756657','#87735b','#a08b70','#958065','#7d6c5a','#695b4e'];
    for(let i=0;i<1400;i++){const y=1+r()*13,x=r()*TILE;rect(g,x,y,1+r()*5,1,colors[Math.floor(r()*colors.length)]);}
    for(let i=0;i<55;i++){const x=r()*TILE,y=2+r()*11;rect(g,x,y,2+r()*3,1,'#524b48');rect(g,x,y-1,2,1,'#9e9684');}
  });
  const rock=sheet(28,14,g=>{
    polygon(g,[[0,13],[4,6],[10,2],[19,2],[24,7],[28,13]],'#1a2b35');
    polygon(g,[[3,11],[7,4],[13,1],[19,2],[25,8],[18,9],[14,5],[10,8],[6,12]],'#566774');
    polygon(g,[[9,4],[13,1],[19,2],[20,4],[14,4],[10,7]],'#88909a');
    line(g,6,9,10,6,'#74828c');line(g,19,5,23,9,'#3d4d5d');rect(g,8,12,9,1,'#263943');
  });
  const bush=sheet(43,22,g=>{
    const r=rng(743);[[10,13,10,8],[21,10,11,9],[32,14,10,7]].forEach(([x,y,w,h])=>ellipse(g,x,y,w,h,'#152e2e'));
    for(let i=0;i<220;i++){const x=r()*43,y=r()*20;if(((x-21)/22)**2+((y-13)/12)**2<.9)rect(g,x,y,1+r()*3,1+r()*2,grassColors[1+Math.floor(r()*5)]);}
  });
  function flowers(g,x,y,blooms,seed,phase=0){
    const palette=['#e4e5d4','#e9b744','#9d87bf','#b6a0d7','#e7d68b'];
    for(let i=0;i<blooms;i++){
      const d=hash(seed+i*47),dx=i*4+hash(seed+i*92)*3,h=4+Math.floor(d*7),c=palette[i%palette.length],lean=Math.sin(phase*.035+i)*.65;
      const bx=Math.round(x+dx),by=Math.round(y-h),tx=bx+Math.round(lean);
      line(g,bx,y,tx,by,'#527a46');line(g,bx,y-2,bx-2,y-5,'#729052');
      pix(g,tx-1,by,c);pix(g,tx+1,by,c);pix(g,tx,by-1,c);pix(g,tx,by+1,c);pix(g,tx,by,'#e3b457');
      if(i%3===2){pix(g,tx,by-3,c);pix(g,tx+1,by-2,c);}
    }
  }
  function fence(g,state){
    eachWorld(state.distance,.5,37,0,45,(x,i)=>{
      const yy=113+mod(i,4)*.4;
      rect(g,x,yy-2,37,3,'#323b3b');rect(g,x,yy-2,37,1,'#6d6250');
      rect(g,x,yy+7,37,3,'#2d3735');rect(g,x,yy+7,37,1,'#575244');
      rect(g,x,yy-8,5,24,'#292d30');rect(g,x+1,yy-8,3,20,'#51483f');rect(g,x+1,yy-8,1,20,'#82705a');
      rect(g,x-1,yy-9,7,2,'#726453');pix(g,x+3,yy-1,'#b2a08a');pix(g,x+3,yy+8,'#8b8275');
      for(let j=0;j<7;j++)rect(g,x+6+hash(i*67+j)*29,yy-1,2+hash(i+j)*5,1,'#555044');
    });
  }
  function lantern(g,x,y,frame,id,light=true){
    const pulse=.82+.09*Math.sin(frame*.071+id)+.06*Math.sin(frame*.171+id*11);
    if(light){glow(g,x-13,y-31,29,32,'gold',pulse);glow(g,x-13,y+2,43,11,'gold',pulse*1.4);glow(g,x-13,y+2,21,7,'fire',pulse*.85);}
    rect(g,x-3,y-55,7,55,'#302720');rect(g,x-2,y-54,4,54,'#654934');rect(g,x-2,y-54,1,54,'#ad7750');
    rect(g,x-20,y-53,23,5,'#493426');rect(g,x-20,y-53,23,1,'#a6754b');line(g,x-3,y-44,x-14,y-51,'#9a6c47',2);
    rect(g,x-16,y-48,1,9,'#b1875b');polygon(g,[[x-20,y-40],[x-14,y-44],[x-8,y-40]],'#a77948');
    rect(g,x-19,y-39,11,17,'#624527');rect(g,x-17,y-37,7,13,'#ea9e38');rect(g,x-16,y-36,5,11,'#ffcf66');rect(g,x-14,y-34,2,7,'#fff2bd');
    rect(g,x-18,y-39,9,1,'#e9bb74');rect(g,x-19,y-25,11,2,'#9a6b3a');rect(g,x-19,y-23,11,2,'#513a2b');rect(g,x-13,y-39,1,14,'#91603a');
    line(g,x+1,y-40,x+1,y-2,'#795337');rect(g,x-4,y-1,9,2,'#302e28');
  }
  function water(g,x,y,width,frame,id){
    const points=[[x,y+4],[x+10,y],[x+width-9,y],[x+width,y+6],[x+width-4,y+15],[x+width*.74,y+19],[x+15,y+17],[x+2,y+13]];
    polygon(g,points,'#0b2232');polygon(g,[[x+4,y+6],[x+17,y+2],[x+width-8,y+3],[x+width-3,y+7],[x+width-11,y+15],[x+23,y+16],[x+7,y+12]],'#1e4257');
    for(let i=0;i<63;i++){const yy=y+3+hash(id*31+i)*12,dx=6+mod(hash(id+i*13)*width+frame*.07,width-13);
      rect(g,x+dx,yy,1+hash(i*71)*6,1,i%8===0?'#88a8b1':i%3?'#325c70':'#132d49');}
    const cx=x+width*.72;
    for(let i=0;i<18;i++){const yy=y+3+i*.72,w=(4+hash(id+i)*13)*(1+.25*Math.sin(frame*.04+i));rect(g,cx-w/2+Math.sin(frame*.03+i)*3,yy,w,1,i%4===0?'#e1d5a6':'#769eaf');}
    for(let i=0;i<7;i++){const xx=x+5+hash(id+77*i)*12,yy=y+14+hash(id+i)*4;grassPatch(g,xx,yy,8+hash(id+i)*9,'#122a2d');}
  }
  function movingGrass(g,state,y0,y1){
    eachWorld(state.distance,.5,9,1,8,(x,i)=>{
      const y=y0+hash(i*75+28)*(y1-y0),h=3+hash(i*81+545)*5,lean=Math.round(Math.sin(state.frame*.045+i*.91)*1.3);
      grassPatch(g,x,y,h,grassColors[2+Math.floor(hash(i*91)*4)],lean);
    });
  }
  function background(g,state){
    sky(g,state);
    hills.forEach((layer,i)=>repeat(g,layer,state.distance,[.027,.06,.105,.17][i]));
    eachOrganic(state.distance,.105,156,16,35,24,(x,i,world)=>{
      if(hash(i+599)>.25){const y=d=>hillY(hillSpecs[2],mod(world+d,TILE))+10;
        g.drawImage(distantTree,x-12,y(-12)-20,17,20);g.drawImage(distantTree,x,y(0)-28,22,28);g.drawImage(distantTree,x+15,y(15)-24,19,24);}
    });
    eachOrganic(state.distance,.105,500,190,90,34,(x,i,world)=>{const y=hillY(hillSpecs[2],mod(world,TILE))+3;
      if(mod(i,2)===0){const fy=hillY(hillSpecs[2],mod(world+38,TILE))+3;drawWindmill(g,x,y,state);g.drawImage(farmhouse,x+38,fy-37);glow(g,x+58,fy-7,12,7,'gold',.36);}
      else {g.drawImage(farmhouse,x,y-38);glow(g,x+22,y-6,14,8,'gold',.38);}
    });
    repeat(g,verge,state.distance,.5,111);
    // The upper part of the fence stays visible above the grass, allowing the road to read clearly.
    fence(g,state);
    // Distant stable is a separate asset, fully off-screen as the ride proceeds.
    const sx=2-Math.floor(state.distance*.5);
    if(sx>-87){g.drawImage(stable,sx,38);glow(g,sx+17,78,10,9,'gold',.43);glow(g,sx+66,78,10,9,'gold',.43);}
    eachOrganic(state.distance,.5,98,37,28,28,(x,i)=>{
      if(hash(i+123)>.3)g.drawImage(bush,x,106+Math.floor(hash(i+230)*7));
      if(hash(i+933)>.32)g.drawImage(rock,x+27,117,19,10);
      flowers(g,x+8,128,3+Math.floor(hash(i)*4),i*11,state.frame);
    });
    movingGrass(g,state,123,130);
    // Existing tree spawn positions are kept, but trees are now behind the rider and road.
    state.scenery.forEach((tree,i)=>{
      if(tree.kind!=='tree')return;
      const id=tree.species==='birch'?3:Math.floor(hash(Math.round(tree.scale*1000))*3),h=79+Math.round(tree.scale*12);
      animateTree(g,trees[id],Math.round(tree.x*.5-h*.46),ROAD-3-h,Math.round(h*.96),h,state.frame,id);
    });
    // Additional trees are spaced in world coordinates, never spawned within view.
    eachOrganic(state.distance,.5,490,313,105,75,(x,i)=>{
      if(i<0)return;
      const h=94+Math.floor(hash(i+737)*10);
      animateTree(g,trees[mod(i,3)],x-48,ROAD-4-h,Math.round(h*.96),h,state.frame,i);
    });
    repeat(g,road,state.distance,.5,129);repeat(g,foreground,state.distance,.5,144);
    eachOrganic(state.distance,.5,222,408,48,43,(x,i)=>{
      if(i<0)return;lantern(g,x,128,state.frame,i,true);
    });
  }
  function foregroundDetails(g,state,top=144,bottom=160){
    // Occasional pools, rocks, flowering patches and long grasses are independent of the track.
    if(top<=148&&bottom>=145)eachOrganic(state.distance,.5,390,245,150,60,(x,i)=>{if(hash(i+934)>.17)water(g,x,148,100+Math.round(hash(i+433)*35),state.frame,i);});
    eachOrganic(state.distance,.5,104,52,48,27,(x,i)=>{
      const y=150+Math.floor(hash(i+470)*6);
      if(y<top-6||y>bottom+9)return;
      g.drawImage(rock,x,y-1,19,10);flowers(g,x+24,y+6,4+Math.floor(hash(i+735)*3),i*31,state.frame);
    });
    state.flowers.forEach((group,i)=>{
      const x=group.x*.5,y=group.y*.5+1;
      if(y>=top-8&&y<bottom+10)flowers(g,x,y,group.blooms.length,Math.round(group.phase*10007)+22,state.frame);
    });
    movingGrass(g,state,top+1,bottom+4);
    state.flowers.forEach(group=>{
      if(!group.fireflies)return;
      group.fireflies.forEach(f=>{
        const p=state.frame*f.speed+f.phase,x=group.x*.5+f.dx*.5+Math.sin(p)*2,y=group.y*.5-f.height*.5+Math.cos(p*.82)*2;
        if(y<top-16||y>bottom) return;
        const pulse=.68+.32*Math.sin(p*.8)**2;
        glow(g,x,y,5,5,'fire',pulse*.8);pix(g,x,y,'#fff1a5');
      });
    });
  }

  // The player is a transparent, frame-by-frame raster animation. The ground
  // shadow and flashlight are independent of the horse/rider artwork.
  function drawPlayer(g,state){
    const x=Math.round(state.x*.5),y=Math.round(state.y*.5),shadowScale=state.air?.74:1;
    g.save();g.globalAlpha=.6;ellipse(g,x-1,131,28*shadowScale,2.2,'#14242a');g.restore();
    if(state.running&&!state.air&&!state.starting){
      const d=state.distance;
      for(let i=Math.max(0,Math.floor(d/21)-3);i<=Math.floor(d/21);i++){const age=(d-i*21)/21;if(age>3)continue;g.globalAlpha=.21*(1-age/3);pix(g,x-17-age*10,131-age*2+hash(i+34)*2,'#b1a08b');}g.globalAlpha=1;
    }
    const pose=window.PonySprite?.pose(state);
    const light=state.night!==false?window.PonySprite?.flashlightLight(g,pose,x,y,.5,ROAD):null;
    window.PonySprite?.paint(g,pose,x,y,.5);
    window.PonySprite?.flashlightBody(g,light);
  }
  const camera=surface(WIDTH,HEIGHT),cg=camera.getContext('2d');cg.imageSmoothingEnabled=false;
  function render(dest,state){
    cg.clearRect(0,0,WIDTH,HEIGHT);background(cg,state);foregroundDetails(cg,state);drawPlayer(cg,state);
    dest.save();dest.imageSmoothingEnabled=false;dest.clearRect(0,0,dest.canvas.width,dest.canvas.height);dest.drawImage(camera,0,0,dest.canvas.width,dest.canvas.height);dest.restore();
  }
  // Vertical screen expansion renders more sky and meadow, never enlarges or crops the original width.
  let extra=surface(WIDTH,HEIGHT);
  function extension(dest,state){
    const w=dest.canvas.width,h=dest.canvas.height,logical=Math.max(HEIGHT,Math.ceil(h/w*WIDTH)),top=Math.floor((logical-HEIGHT)/2);
    if(extra.height!==logical)extra.height=logical;
    const g=extra.getContext('2d');g.clearRect(0,0,WIDTH,logical);g.save();g.translate(0,top);
    sky(g,state,-top);
    for(let y=160;y<logical-top;y+=deepForeground.height)repeat(g,deepForeground,state.distance+Math.floor(y/80)*73,.5,y);
    if(top>110){
      // A little high cloud drifts through the newly revealed sky in tall displays.
      for(let y=-100;y>-top+20;y-=145){
        const row=Math.floor(-y/100),dy=Math.floor((hash(row*71+14)-.5)*42),spacing=420+Math.floor(hash(row+8)*110);
        eachWorld(state.distance+state.frame*.8,.032,spacing,Math.round(hash(row+22)*WIDTH),135,(x,i)=>{
          if(hash(i*3+row*17)>.82)return;
          const w=80+Math.floor(hash(row*15+i)*55);g.save();g.globalAlpha=.46;g.drawImage(clouds[mod(i+row,2)],x,y+dy,w,Math.round(w*38/132));g.restore();
        });
      }
    }
    for(let y=160;y<Math.min(logical-top,300);y+=44){eachWorld(state.distance,.5,105,15+(y%37),30,(x,i)=>{const yy=y+hash(i+y)*30;if(hash(i+y+46)>.48)g.drawImage(rock,x,yy,24,12);flowers(g,x+20,yy+8,4+Math.floor(hash(i+y+65)*3),i+y,state.frame);});movingGrass(g,state,y,y+44);}
    if(logical-top>220){
      const dark=g.createLinearGradient(0,190,0,logical-top);dark.addColorStop(0,'rgba(6,18,24,0)');dark.addColorStop(1,'rgba(6,18,24,.65)');g.fillStyle=dark;g.fillRect(0,190,WIDTH,logical-top-190);
    }
    g.drawImage(camera,0,0);g.restore();
    dest.save();dest.imageSmoothingEnabled=false;dest.clearRect(0,0,w,h);dest.drawImage(extra,0,0,w,h);dest.restore();
  }
  const lobbyCamera=surface(230,160),lobbyCtx=lobbyCamera.getContext('2d');
  function preview(dest,state){
    const p=lobbyCamera,g=lobbyCtx;g.clearRect(0,0,230,160);
    // The same sprite is live in the lobby, shown at a larger readable size.
    g.drawImage(skyTile,0,0,WIDTH,HEIGHT,0,0,230,160);
    g.drawImage(hills[1],100,0,230,160,0,0,230,160);g.drawImage(hills[3],100,0,230,160,0,0,230,160);
    const shift=Math.floor(mod(state.frame*3.95,350));
    g.drawImage(verge,shift,0,230,26,0,105,230,26);
    g.drawImage(road,shift,0,230,15,0,129,230,15);g.drawImage(foreground,shift,0,230,16,0,144,230,16);
    g.save();g.imageSmoothingEnabled=false;ellipse(g,115,132,36,3,'#14242a');if(window.PonySprite)PonySprite.paint(g,PonySprite.pose(state,true),115,130,.76);g.restore();
    dest.save();dest.imageSmoothingEnabled=false;dest.drawImage(p,0,0,dest.canvas.width,dest.canvas.height);dest.restore();
  }
  window.NightMeadowArt={render,extension,preview};
})();
