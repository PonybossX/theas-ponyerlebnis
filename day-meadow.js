/* Sunny counterpart to the night meadow. Native 450x160 pixel camera,
   independent transparent sprites, layered terrain, and world-space anchors.
   This renderer never changes the runner's movement, hitbox or score. */
(()=>{
  'use strict';
  const W=450,H=160,ROAD=130,EDGE=144;
  const DEPTH={clouds:.035,distantForest:.061,distantHills:.103,farms:.171,pastures:.258,path:.5,foreground:.585};
  const mod=(a,b)=>((a%b)+b)%b,mix=(a,b,t)=>a+(b-a)*t,clamp=(a,l,h)=>Math.max(l,Math.min(h,a));
  const hash=n=>{n=Math.imul((n|0)^0x61c88647,0x27d4eb2d);n=Math.imul(n^(n>>>15),0x85ebca6b);return ((n^(n>>>13))>>>0)/4294967296;};
  const pick=(a,n)=>a[Math.floor(hash(n)*a.length)],rng=s=>()=>hash(s++);
  const treeNames=['oakWide','oakTall','youngTree','crookedTree'];
  const palette=['#3e6329','#577b28','#719a32','#89ad37','#a3be43','#c3cb50','#365d2b'];
  const rgb=c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];
  let seed=17431,atlas=null,ready=false,requested=false,pending=false,tiles={},variants={},windFrames=[],previewStart=null;
  const meta=window.DayMeadowSpriteData?.meta||{},used=new Set(),camera=surface(W,H,true),previewCanvas=surface(W,H,true);
  let expansion=surface(W,H,true);
  let counters={};
  function surface(w,h,opaque=false){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{alpha:!opaque});g.imageSmoothingEnabled=false;return {c,g};}
  function sheet(w,h,draw){const o=surface(w,h);draw(o.g);return o.c;}
  function rect(g,x,y,w,h,c){if(w<=0||h<=0)return;g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));}
  function px(g,x,y,c){rect(g,x,y,1,1,c);}
  function poly(g,p,color){g.fillStyle=color;g.beginPath();g.moveTo(Math.round(p[0][0]),Math.round(p[0][1]));for(let i=1;i<p.length;i++)g.lineTo(Math.round(p[i][0]),Math.round(p[i][1]));g.closePath();g.fill();}
  function line(g,x,y,X,Y,c,w=1){
    x=Math.round(x);y=Math.round(y);X=Math.round(X);Y=Math.round(Y);
    const dx=Math.abs(X-x),sx=x<X?1:-1,dy=-Math.abs(Y-y),sy=y<Y?1:-1;let e=dx+dy;
    for(;;){rect(g,x-Math.floor(w/2),y-Math.floor(w/2),w,w,c);if(x===X&&y===Y)break;const q=2*e;if(q>=dy){e+=dy;x+=sx;}if(q<=dx){e+=dx;y+=sy;}}
  }
  function ellipse(g,x,y,rx,ry,c){
    g.fillStyle=c;
    for(let yy=Math.ceil(-ry);yy<=Math.floor(ry);yy++){const d=Math.sqrt(Math.max(0,1-(yy/ry)**2))*rx;g.fillRect(Math.round(x-d),Math.round(y+yy),Math.max(1,Math.round(2*d)),1);}
  }
  function sprite(g,name,x,base,height,tone='near',sway=0){
    const a=meta[name];if(!a||!atlas)return;
    used.add(name);const h=Math.max(1,Math.round(height)),w=Math.max(1,Math.round(h*a.w/a.h)),c=variants[tone]||atlas;
    if(sway){g.save();g.translate(Math.round(x),Math.round(base));g.transform(1,0,sway,1,0,0);g.drawImage(c,a.x,a.y,a.w,a.h,-Math.round(w/2),-h,w,h);g.restore();}
    else g.drawImage(c,a.x,a.y,a.w,a.h,Math.round(x-w/2),Math.round(base-h),w,h);
  }
  function eachWorld(distance,factor,spacing,offset,margin,jitter,fn,salt=0){
    const start=Math.floor(distance*factor),a=Math.floor((start-offset-margin-jitter)/spacing),b=Math.ceil((start+W-offset+margin+jitter)/spacing);
    for(let i=a;i<=b;i++){
      const world=i*spacing+offset+Math.round((hash(seed+salt+i*71)-.5)*2*jitter),x=world-start;
      if(x>=-margin&&x<=W+margin)fn(x,i,world);
    }
  }
  function repeat(g,asset,distance,factor,y=0){
    const shift=-Math.floor(mod(distance*factor,asset.width));
    for(let x=shift;x<W;x+=asset.width)g.drawImage(asset,x,y);
  }
  const specs=[
    {id:'forest',w:1320,base:65,a:5,b:3,phase:1.4,speed:DEPTH.distantForest,shade:'#416e66',sun:'#8db77b',texture:['#578a72','#739d7a','#83ac7b']},
    {id:'distant',w:1460,base:74,a:8.5,b:3.5,phase:2.2,speed:DEPTH.distantHills,shade:'#527f48',sun:'#b6ca77',texture:['#6c9653','#87ad62','#aabd70']},
    {id:'farm',w:1620,base:83,a:8.5,b:3.6,phase:.3,speed:DEPTH.farms,shade:'#56813d',sun:'#cfcb57',texture:['#79a345','#a4bd52','#b3c761','#90b04b']},
    {id:'pasture',w:1340,base:96,a:8.5,b:4.0,phase:3.1,speed:DEPTH.pastures,shade:'#507c31',sun:'#c5c94e',texture:['#71963b','#8cae40','#a5ba46','#b8c84d']}
  ];
  function hillY(s,x){
    const z=mod(x,s.w)/s.w*Math.PI*2;
    return Math.round(s.base+s.a*Math.sin(z*3+s.phase)+s.b*Math.sin(z*7+s.phase*.8)+1.2*Math.sin(z*11+s.phase*1.5));
  }
  function wrapSprite(g,s,name,x,base,h,tone){
    sprite(g,name,x,base,h,tone);if(x<140)sprite(g,name,x+s.w,base,h,tone);if(x>s.w-140)sprite(g,name,x-s.w,base,h,tone);
  }
  function hillStrip(s,index){
    const rand=rng(1003+index*989);
    return sheet(s.w,H,g=>{
      // Each ridge has a continuous light field with broad, curved areas of
      // morning sun and shadow. The fine texture is a low-contrast dither,
      // not a uniform scattering of large bright squares.
      const img=g.createImageData(s.w,H),data=img.data,lo=rgb(s.shade),hi=rgb(s.sun);
      const cells=Math.round(s.w/8),smallCells=Math.round(s.w/3);
      for(let x=0;x<s.w;x++){
        const y0=hillY(s,x),z=x/s.w*Math.PI*2;
        const slope=Math.sin(z*3+s.phase+.88),curve=Math.sin(z*7+s.phase-.4);
        for(let y=y0;y<H;y++){
          const d=y-y0;
          let lit=.56+.19*slope+.12*curve+.12*Math.cos(z*4+d*.21+s.phase)+.075*Math.sin(z*9-d*.25);
          lit+=.13*Math.exp(-d*.27)-.15*Math.min(1,d/23);
          const xCell=mod(Math.floor(x/s.w*cells),cells),tinyCell=mod(Math.floor(x/s.w*smallCells),smallCells);
          lit+=.065*(hash(xCell*149+Math.floor(y/3)*591+index*107)-.5)+.065*(hash(tinyCell*191+Math.floor(y/2)*313+index*123)-.5);
          lit=clamp(Math.round(lit*22)/22,0,1);
          const at=(y*s.w+x)*4;
          for(let k=0;k<3;k++)data[at+k]=Math.round(mix(lo[k],hi[k],lit));data[at+3]=255;
        }
      }g.putImageData(img,0,0);
      // Fine sun-struck contours along the crest of several distinct hills.
      for(let i=0;i<24;i++){
        const x0=Math.floor(rand()*s.w),span=26+Math.floor(rand()*100),offset=2+rand()*14,col=s.texture[Math.floor(rand()*s.texture.length)];
        g.globalAlpha=.22+rand()*.28;
        for(let k=0;k<span;k++){
          const x=mod(x0+k,s.w),curve=Math.sin(k/span*Math.PI),y=hillY(s,x)+offset+Math.sin(k*.048+i)*1.4;
          if(curve>.18)rect(g,x,y,1,Math.max(1,2*curve),col);
        }
      }g.globalAlpha=1;
      // Distinct, irregular little fields and narrow tracks follow hills.
      if(index>=2)for(let start=35+Math.floor(rand()*120);start<s.w-70;start+=215+Math.floor(rand()*215)){
        const span=62+Math.floor(rand()*106),dy=2+Math.floor(rand()*8),depth=4+Math.floor(rand()*8),gold=rand()<.54;
        for(let xx=0;xx<span;xx++){
          const x=mod(start+xx,s.w),edge=Math.sin(xx/span*Math.PI),y=hillY(s,x)+dy+Math.round(Math.sin(xx*.045)*2);
          if(edge>.12){
            rect(g,x,y,1,Math.ceil(depth*edge),gold?'#bcaa49':'#91ad47');
            if(xx%4<2&&edge>.4)rect(g,x,y+1,1,Math.max(1,Math.ceil(depth*edge)-2),gold?'#d4c35c':'#abc15c');
            if(xx%7===0&&edge>.4)px(g,x,y,'#d9cb70');
          }
        }
        if(rand()<.7)for(let xx=-12;xx<span+22;xx++){
          const x=mod(start+xx,s.w),y=hillY(s,x)+dy+depth+1+Math.sin(xx*.045)*2;
          rect(g,x,y,1,1,index===2?'#c9bd7a':'#d9c77b');
        }
      }
      // Dense but correlated fine pixel texture, finer with increasing distance.
      for(let i=0;i<(index+1)*s.w*.62;i++){
        const x=Math.floor(rand()*s.w),y=hillY(s,x)+rand()*(125-hillY(s,x));
        if(y>124)continue;const c=s.texture[Math.floor(rand()*s.texture.length)];
        const thick=rand()>.96?2:1,wide=1+Math.floor(rand()*(index===0?2:3));
        g.globalAlpha=.18+rand()*.24;rect(g,x,y,wide,thick,c);g.globalAlpha=1;
      }
      if(index===0){
        // Irregular distant treeline. Individual far silhouettes are part of
        // this plane and their roots always share the same terrain coordinate.
        for(let x=-8;x<s.w+3;x+=7+Math.floor(rand()*10)){
          const h=6+rand()*8,base=hillY(s,x)+4+rand()*4;
          wrapSprite(g,s,pick(treeNames,Math.floor(rand()*10000)),mod(x,s.w),base,h,'far');
          if(rand()<.5)wrapSprite(g,s,'youngTree',mod(x+5,s.w),base+3,h*.64,'far');
        }
      }else if(index===1){
        for(let center=20;center<s.w;center+=44+Math.floor(rand()*85)){
          const count=2+Math.floor(rand()*5);
          for(let j=0;j<count;j++){const x=mod(center+j*(5+rand()*5),s.w),h=8+rand()*12,base=hillY(s,x)+4+rand()*6;
            wrapSprite(g,s,pick(treeNames,Math.floor(rand()*10000)),x,base,h,'distant');
          }
        }
      }else if(index===2){
        for(let x=25;x<s.w;x+=68+Math.floor(rand()*123)){
          const h=13+rand()*14,base=hillY(s,x)+5;
          wrapSprite(g,s,pick(treeNames,Math.floor(rand()*10000)),x,base,h,'middle');
          if(rand()<.6)wrapSprite(g,s,'bushLow',x+9,base+2,4+rand()*3,'middle');
        }
      }else{
        for(let x=48;x<s.w;x+=115+Math.floor(rand()*140)){
          const base=hillY(s,x)+5,h=9+rand()*10;
          wrapSprite(g,s,'youngTree',x,base,h,'middle');
          if(rand()<.6)wrapSprite(g,s,'bushLow',x+13,base+2,5,'middle');
        }
        // Small, sunlit flowers on some pastures.
        for(let i=0;i<360;i++){
          const x=rand()*s.w,y=hillY(s,x)+4+rand()*14;
          if(rand()>.4)px(g,x,y,rand()>.5?'#e7df80':'#c9d58c');
        }
      }
    });
  }
  function grassTile(width,height,seedValue,verge=false){
    const rand=rng(seedValue),colors=['#436b2c','#527a2a','#6b9130','#7da236','#92ad38','#a6bc40','#355e2b','#bcca50'];
    return sheet(width,height,g=>{
      const im=g.createImageData(width,height),a=im.data,lo=rgb(verge?'#456b2b':'#315c29'),hi=rgb(verge?'#acbf45':'#9eb73a');
      for(let x=0;x<width;x++){
        const z=x/width*Math.PI*2,top=verge?Math.max(0,Math.round(1+Math.sin(z*5)*1.6+Math.sin(z*9)*.9)):0;
        for(let y=top;y<height;y++){
          let lit=(verge?.66:.52)+.15*Math.sin(z*7+y*.14)+.09*Math.sin(z*13-y*.13)+.13*Math.sin(z*3-y*.21);
          lit+=.13*(hash(Math.floor(x/3)*337+Math.floor(y/2)*149+seedValue)-.5);
          lit=clamp(Math.round(lit*17)/17,0,1);
          const p=(y*width+x)*4;for(let q=0;q<3;q++)a[p+q]=Math.round(mix(lo[q],hi[q],lit));a[p+3]=255;
        }
      }g.putImageData(im,0,0);
      // Naturally clustered, slender grass blades, dark roots and bright tips.
      for(let i=0;i<width*height*.18;i++){
        const x=Math.floor(rand()*width),y=Math.floor(3+rand()*(height-2)),h=1+Math.floor(rand()*(verge?3:5));
        const shade=rand()<.38;
        if(verge&&y-h<1)continue;
        const lean=Math.floor(rand()*3)-1;
        g.globalAlpha=.48+rand()*.38;
        line(g,x,y,x+lean,y-h,shade?colors[0]:colors[2+Math.floor(rand()*4)]);
        if(!shade&&h>2&&rand()>.56)px(g,x+lean,y-h,colors[5+Math.floor(rand()*3)]);
      }g.globalAlpha=1;
    });
  }
  function roadTile(){
    return sheet(1400,16,g=>{
      const r=rng(8877),bands=['#a87b47','#d4ac67','#e0bd7e','#e5c284','#d8ad68','#c69b59','#d4ad72','#a98043'];
      for(let y=0;y<16;y++)rect(g,0,y,1400,1,bands[Math.min(7,Math.floor(y/2))]);
      for(let x=0;x<1400;x++){
        const top=Math.round(Math.sin(x/1400*Math.PI*16)*.65+Math.sin(x/1400*Math.PI*34)*.45);
        px(g,x,Math.max(0,top),'#d6bc71');if(hash(x*13)>.92)px(g,x,1,'#ece0a3');
        if(hash(x*19+5)>.76)px(g,x,14,'#a38543');
      }
      for(let i=0;i<1700;i++){
        const x=r()*1400,y=1+r()*13,w=1+Math.floor(r()*4),c=['#dcb87b','#eac98b','#bc955c','#c39b60','#e6c182','#cca16b'][Math.floor(r()*6)];
        rect(g,x,y,w,1,c);
        if(r()<.09){px(g,x,y+1,'#a78758');px(g,x,y,'#e5c99a');}
      }
      for(let i=0;i<45;i++){
        const x=r()*1400,y=3+r()*10,w=2+r()*3;
        rect(g,x,y,w,1,'#967d59');rect(g,x,y-1,Math.max(1,w-1),1,'#cdbc98');
      }
    });
  }
  function initialize(){
    if(ready||!atlas)return;
    const tint=(color,alpha)=>sheet(atlas.naturalWidth,atlas.naturalHeight,g=>{
      g.drawImage(atlas,0,0);g.globalCompositeOperation='source-atop';g.globalAlpha=alpha;g.fillStyle=color;g.fillRect(0,0,atlas.naturalWidth,atlas.naturalHeight);
      g.globalCompositeOperation='source-over';g.globalAlpha=1;
    });
    variants={near:atlas,far:tint('#387d80',.63),distant:tint('#5c9270',.36),middle:tint('#80ad59',.14)};
    for(const [i,s] of specs.entries())tiles[s.id]=hillStrip(s,i);
    tiles.verge=grassTile(1430,22,721,true);tiles.road=roadTile();
    // Enough actual foreground depth for tall phone displays, rather than
    // stacking little identical grass bands immediately below the road.
    tiles.foreground=grassTile(1440,490,908,false);
    // Rotating sails are individually baked with the windmill's axle at the
    // centre. The tower and blades share the exact same scrolling anchor.
    const a=meta.sail;
    windFrames=Array.from({length:64},(_,frame)=>sheet(54,54,g=>{
      g.translate(27,27);g.rotate(frame/64*Math.PI/2+Math.PI*.24);
      const h=22,w=Math.max(4,Math.round(h*a.w/a.h));
      for(let i=0;i<4;i++){g.save();g.rotate(i*Math.PI/2);g.drawImage(atlas,a.x,a.y,a.w,a.h,-Math.round(w/2),-h-1,w,h);g.restore();}
      ellipse(g,0,0,2,2,'#7c6245');px(g,0,-1,'#cfad73');
    }));
    ready=true;document.dispatchEvent(new Event('day-meadow-ready'));
  }
  // Decode the small atlas in advance, but leave the original night ride
  // free of daytime terrain construction until the new mode is selected.
  function prepare(){
    requested=true;
    if(!atlas||ready||pending)return;
    pending=true;
    setTimeout(()=>{pending=false;initialize();},0);
  }
  if(window.DayMeadowSpriteData){const img=new Image();img.onload=()=>{atlas=img;if(requested)prepare();};img.src=window.DayMeadowSpriteData.png;}
  function sky(g,state,top=0,bottom=H){
    const grad=g.createLinearGradient(0,0,0,83);
    grad.addColorStop(0,'#379de8');grad.addColorStop(.30,'#55b1ef');grad.addColorStop(.70,'#91d0f6');grad.addColorStop(1,'#d8e8d6');
    g.fillStyle=grad;g.fillRect(0,top,W,bottom-top);
    // Off-screen upper-right sunlight, not a solid cartoon sun disk.
    const glow=g.createRadialGradient(W-34,-20,5,W-34,-20,160);
    glow.addColorStop(0,'rgba(255,247,205,.20)');glow.addColorStop(.55,'rgba(254,247,215,.045)');glow.addColorStop(1,'rgba(254,247,215,0)');
    g.fillStyle=glow;g.fillRect(0,top,W,Math.min(bottom,82)-top);
    const d=state.distance,f=state.frame;
    const clouds=(factor,spacing,offset,base,minH,maxH,jitter,salt,names,tone,drift)=>{
      eachWorld(d+f*drift,factor,spacing,offset,120,jitter,(x,i)=>{
        const h=minH+Math.round(hash(seed+i*37+salt)*(maxH-minH)),y=base+Math.round((hash(seed+i*27+salt)-.5)*9);
        g.save();g.globalAlpha=tone;sprite(g,pick(names,seed+i*23+salt),x,y,h);g.restore();counters.clouds++;
      },salt);
    };
    clouds(.013,159,32,61,7,13,35,61,['cloudWide','cloudSmall'],.75,.7);
    clouds(DEPTH.clouds,221,100,32,15,24,52,91,['cloudWide','cloudSmall','cloudTall'],.98,.85);
    clouds(.052,310,210,45,29,43,55,41,['cloudTall','cloudWide','cloudSmall'],1,1.1);
    if(top<-18)for(let row=0,y=-24;y>top-54;y-=64,row++){
      clouds(.030+row%2*.009,365+row%3*55,110+row*119,y,20,40,82,150+row*33,['cloudTall','cloudWide','cloudSmall'],.88,.8);
    }
    // Small bird flocks fly independently of the landscape and cloud motion.
    eachWorld(d+f*1.6,.081,405,210,30,90,(x,i)=>{
      if(hash(seed+i*61+804)>.55)return;
      const count=3+Math.floor(hash(seed+i*27)*3),base=35+hash(i+334)*13;
      for(let k=0;k<count;k++){
        const xx=x+k*7,yy=base+Math.sin(k*1.55+i)*4+Math.sin(f*.032+k)*.8,flap=Math.sin(f*(.15+k*.012)+i*7+k);
        line(g,xx-3,yy+(flap>.2?-2:1),xx,yy,'#2e4b52');line(g,xx,yy,xx+3,yy+(flap>.2?-2:1),'#2e4b52');px(g,xx,yy+1,'#293e47');
      }counters.flocks++;
    },506);
  }
  function shadow(g,x,y,rx,ry,alpha=.29){
    g.save();g.globalAlpha=alpha;ellipse(g,x-rx*.16,y,rx,ry,'#38502a');g.globalAlpha=alpha*.54;ellipse(g,x-rx*.28,y+.5,rx*1.2,ry+.3,'#42532b');g.restore();
  }
  function farBuildings(g,state){
    const s=specs[2];
    eachWorld(state.distance,DEPTH.farms,448,160,100,40,(x,i,world)=>{
      const base=hillY(s,world)+8,houseWorld=world+89+Math.floor(hash(seed+i*9)*22);
      if(mod(i,3)!==2){
        sprite(g,'windmill',x,base,34,'middle');
        const rotor=windFrames[Math.floor(mod(state.frame*.16+i*9,windFrames.length))];
        if(rotor)g.drawImage(rotor,x+5-27,base-25-27);
        counters.windmills++;used.add('sail');
      }
      const houseX=x+houseWorld-world,hy=hillY(s,houseWorld)+8;
      sprite(g,'farmhouse',houseX,hy,29+Math.floor(hash(i+927)*5),'middle');counters.houses++;
      if(hash(seed+i*71+29)<.47)sprite(g,'haybale',x-41,base+4,5,'middle');
    },73);
  }
  function paddocks(g,state){
    const s=specs[3],dist=state.distance,depth=DEPTH.pastures;
    eachWorld(dist,depth,422,248,135,58,(x,i,world)=>{
      if(hash(seed+i*71+491)>.64&&i!==0)return;
      const y=(offset)=>hillY(s,world+offset)+4,width=93+Math.floor(hash(seed+i*77)*20);
      const start=-width*.5,end=width*.5;
      // Small wooden paddock on the contour, well behind the riding road.
      for(let a=start;a<end;a+=11){
        const b=Math.min(a+11,end),ay=y(a)-5,by=y(b)-5;
        line(g,x+a,ay,x+b,by,'#7a633b');line(g,x+a,ay+3,x+b,by+3,'#9d7b49');line(g,x+a,y(a)+1,x+a,y(a)-7,'#6e5536');
        px(g,x+a,y(a)-7,'#c19a60');
      }
      const bx=x-25,wx=x-1,by=y(-25)+3,wy=y(-1)+4;
      shadow(g,bx,by,8,1,.22);shadow(g,wx,wy,8,1,.22);
      sprite(g,'horseBrown',bx,by,11,'middle');sprite(g,'horseWhite',wx,wy,12,'middle');counters.paddocks++;
    },911);
    eachWorld(dist,depth,184,107,20,39,(x,i,world)=>{
      if(hash(seed+i*71+16)>.32)return;
      sprite(g,'haybale',x,hillY(s,world)+9,6+hash(i+447)*2,'middle');counters.haybales++;
    },926);
  }
  function fence(g,state){
    const shift=Math.floor(state.distance*DEPTH.path),spacing=32;
    const base=w=>119+Math.round(Math.sin(w*.023)*.7);
    const a=Math.floor((shift-32)/spacing),b=Math.ceil((shift+W+32)/spacing);
    for(let i=a;i<b;i++){
      const world=i*spacing,x=world-shift,y=base(world),Y=base(world+spacing);
      for(const offset of [13,6]){
        line(g,x,y-offset,x+spacing,Y-offset,'#704d2e',3);
        line(g,x,y-offset-1,x+spacing,Y-offset-1,'#c29358');
        line(g,x,y-offset+1,x+spacing,Y-offset+1,'#8e653a');
      }
    }
    for(let i=a;i<=b;i++){
      const w=i*spacing,x=w-shift,y=base(w);
      shadow(g,x-2,y+1,5,1.3,.27);
      rect(g,x-2,y-20,4,21,'#805332');rect(g,x-1,y-20,2,20,'#b48249');rect(g,x+1,y-19,1,19,'#5e422b');rect(g,x-2,y-20,4,1,'#e0ae66');
      px(g,x-1,y-12,'#4f3a26');px(g,x-1,y-5,'#4f3a26');
      if(hash(i+29)>.4)rect(g,x-1,y-17,1,3,'#ca9358');
    }
  }
  function tuft(g,x,y,h,phase,col){
    const lean=Math.round(Math.sin(phase)*1.2);
    line(g,x,y,x-2+lean,y-h,col);line(g,x,y,x+1+lean,y-h+1,col);
    px(g,x+2,y-1,phase%2>.5?'#a5be42':'#6b9230');
  }
  function flowers(g,x,y,count,id,frame){
    const colors=['#fff5d8','#eaca4c','#eabbd0','#a98adb','#e1a35e'];
    for(let j=0;j<count;j++){
      const h=2+Math.floor(hash(id+j*71)*4),xx=x+j*3+Math.round((hash(id*33+j)-.5)*2),ty=y-h,lean=Math.round(Math.sin(frame*.04+j+id)*.6);
      line(g,xx,y,xx+lean,ty,'#527c30');px(g,xx+lean-1,ty,colors[mod(id+j*3,colors.length)]);px(g,xx+lean+1,ty,colors[mod(id+j*3,colors.length)]);
      px(g,xx+lean,ty-1,colors[mod(id+j*3,colors.length)]);px(g,xx+lean,ty,'#e9c34d');
    }
  }
  function butterfly(g,x,y,frame,id){
    const flap=Math.sin(frame*.25+id*2),w=1+Math.floor(Math.abs(flap)*3),c=hash(id+79)>.5?'#efb640':'#a99de3';
    line(g,x,y-1,x,y+2,'#4e3829');
    line(g,x,y,x-w,y-2,'#4c392a');line(g,x,y,x+w,y-2,'#4c392a');
    if(w>1){rect(g,x-w,y-1,w-1,2,c);rect(g,x+2,y-1,w-1,2,c);px(g,x-w,y-2,'#f9d87a');px(g,x+w,y-2,'#f9d87a');}
  }
  function nearMeadow(g,state){
    const d=state.distance,f=state.frame;
    repeat(g,tiles.verge,d,DEPTH.path,108);fence(g,state);
    // Same location and exit direction as the existing night stable.
    const stallX=48-Math.floor(d*DEPTH.path);
    if(!state.preview&&stallX>-100){shadow(g,stallX,127,54,3,.22);sprite(g,'stable',stallX,127,64);counters.stables++;}
    eachWorld(d,DEPTH.path,135,110,50,30,(x,i)=>{
      if(i<0||hash(seed+i*177+3)>.66)return;
      const name=hash(seed+i*27+17)>.45?'bushRound':'bushLow',height=11+hash(i*13+45)*14;
      shadow(g,x,125,height*.8,1.8,.3);sprite(g,name,x,125,height,'near',Math.sin(f*.023+i)*.018);counters.bushes++;
    },84);
    // Mature trees are occasional, and every crown, trunk and its shadow
    // remains attached to the same world-space root until off-screen.
    eachWorld(d,DEPTH.path,424,364,144,65,(x,i,world)=>{
      if(world<200||hash(seed+i*107+45)>.87)return;
      const name=pick(['oakWide','oakWide','oakWide','oakWide','oakTall','oakTall','youngTree','crookedTree'],seed+i*137+2);
      const h=name==='youngTree'?65+hash(i+744)*15:name==='crookedTree'?77+hash(i+345)*12:102+hash(i+477)*12;
      shadow(g,x,126,Math.round(h*.45),3,.37);sprite(g,name,x,127,h,'near',Math.sin(f*.014+i)*.005);
      if(hash(seed+i+7)<.48)sprite(g,'rabbits',x-25,128,10);
      if(hash(seed+i+8)<.48)sprite(g,'grass',x+23,128,9,'near',Math.sin(f*.04+i)*.03);
      counters.trees++;
    },25);
    eachWorld(d,DEPTH.path,278,229,45,42,(x,i,world)=>{
      if(world<145||hash(seed+i*71+887)>.74)return;
      shadow(g,x+1,127,14,2,.26);sprite(g,'lantern',x,127,40+hash(i+773)*5);counters.lanterns++;
    },314);
    eachWorld(d,DEPTH.path,49,19,26,14,(x,i)=>{
      if(hash(seed+i*37+14)>.84)return;
      const type=pick(['daisies','daisies','lupins','grass','rock'],seed+i*443),y=126+Math.round(hash(i*76)*2),h=type==='rock'?5+hash(i+56)*4:5+hash(i+83)*6;
      sprite(g,type,x,y,h,'near',type==='rock'?0:Math.sin(f*.032+i)*.025);
      if(type!=='rock'){flowers(g,x+9,128,2+Math.floor(hash(i+163)*3),i*11,f);if(hash(seed+i*189)<.12)butterfly(g,x+7+Math.sin(f*.064+i)*6,y-10+Math.sin(f*.08+i)*4,f,i);}
    },642);
    eachWorld(d,DEPTH.path,8,2,9,3,(x,i)=>{const y=123+hash(i*71)*5;tuft(g,x,y,2+hash(i+229)*4,f*.038+i,pick(palette,i*79));},325);
    // The original gameplay flowers remain cosmetic; no obstacles added.
    for(const group of state.flowers||[]){
      const x=group.x*.5,y=128,count=clamp(group.blooms?.length||3,2,5);
      if(x< -25||x>W+25)continue;
      flowers(g,x,y,count,Math.round((group.phase||0)*1000),f);
      if(group.butterfly)butterfly(g,x+Math.sin(f*.06+group.phase)*10,y-10+Math.sin(f*.11)*4,f,Math.round(group.phase*21));
    }
  }
  function pond(g,x,y,width,depth,frame,id){
    const left=x-width*.5;
    const top=[],bottom=[];
    // Pixel-shaped, naturally curved edges with a broken fringe of grass.
    for(let j=0;j<=width;j++){
      const curve=Math.sqrt(Math.max(0,1-((j-width/2)/(width/2))**2));
      const rip=Math.sin(j*.092+id)*1.4+Math.sin(j*.24+id*.7)*.65;
      const a=Math.round(y+depth*.47-(depth*.47)*curve+rip),b=Math.round(y+depth*.47+(depth*.54)*curve+rip*.6);
      top.push([left+j,a]);bottom.unshift([left+j,b]);rect(g,left+j,a-1,1,b-a+3,'#476e33');
      if(hash(id+j*199)>.75)px(g,left+j,a-1,'#91a747');
    }
    const water=top.concat(bottom);
    g.save();g.beginPath();g.moveTo(water[0][0],water[0][1]);water.slice(1).forEach(([xx,yy])=>g.lineTo(xx,yy));g.closePath();g.clip();
    const grad=g.createLinearGradient(0,y,0,y+depth);grad.addColorStop(0,'#68b3bd');grad.addColorStop(.22,'#62aabc');grad.addColorStop(.68,'#488dad');grad.addColorStop(1,'#316a9b');
    g.fillStyle=grad;g.fillRect(left-6,y,width+12,depth+4);
    for(let j=0;j<41;j++){
      const yy=y+2+hash(id*29+j)*depth,xx=left+hash(id*97+j)*width+Math.sin(frame*.042+j)*3;
      const len=3+hash(id+j*77)*16;
      rect(g,xx,yy,len,1,j%5===0?'#d3e5d7':j%3===0?'#9fd5e4':'#468db0');
    }
    for(let j=0;j<6;j++){
      const xx=x+width*.23+Math.sin(frame*.06+j)*3+j*2,yy=y+4+j*2;
      rect(g,xx,yy,3+Math.floor(hash(j+id)*8),1,j%2?'#f5dd89':'#d9dcad');
    }
    for(let j=0;j<4;j++){
      const xx=x-width*.21+j*7+hash(id+j)*5,yy=y+7+Math.sin(j*3.1+id)*2;
      ellipse(g,xx,yy,4+hash(id+j*17)*3,1.6,'#426e38');ellipse(g,xx+.6,yy-.5,3.5+hash(id+j*18)*2,1,'#8fac48');px(g,xx+1,yy-1,'#b4c65d');
    }
    g.restore();
    sprite(g,'reeds',left+10,y+12,20+hash(id)*5,'near',Math.sin(frame*.034+id)*.025);
    sprite(g,'reeds',left+width-11,y+depth-2,18+hash(id+13)*4,'near',Math.sin(frame*.037-id)*.027);
    sprite(g,'rock',left+21,y+6,5);
  }
  function foreground(g,state,bottom=H){
    const d=state.distance,f=state.frame;
    g.save();g.beginPath();g.rect(0,EDGE,W,bottom-EDGE);g.clip();
    for(let y=EDGE;y<bottom;y+=tiles.foreground.height)repeat(g,tiles.foreground,d,DEPTH.foreground,y);
    eachWorld(d,DEPTH.foreground,335,244,120,65,(x,i)=>{
      if(hash(seed+i*89+12)>.75)return;
      pond(g,x,152,85+hash(i+67)*35,21+hash(i+261)*8,f,i+seed);counters.pools++;
    },450);
    eachWorld(d,DEPTH.foreground,49,25,42,15,(x,i)=>{
      if(hash(seed+i*83+67)>.84)return;
      const name=pick(['grass','daisies','lupins','rock','birdRock','grass'],seed+i*643+79);
      const h=name==='birdRock'?16:name==='rock'?10+hash(i+43)*5:14+hash(i+429)*8;
      const y=158+Math.round(hash(i+211)*4),sway=name==='rock'||name==='birdRock'?0:Math.sin(f*(.021+hash(i)*.02)+i)*.03;
      sprite(g,name,x,y,h,'near',sway);counters.frontPlants++;
      if(name!=='rock'&&name!=='birdRock')flowers(g,x+9,158,3,i*31,f);
    },468);
    eachWorld(d,DEPTH.foreground,11,4,10,3,(x,i)=>{
      if(hash(seed+i*29+13)>.74)return;
      const y=149+hash(i*17)*4,h=2+hash(i*71+8)*5;
      tuft(g,x,y,h,f*.037+i,pick(palette,i*89));
    },744);
    for(let y=164;y<bottom+40;y+=43){
      const row=Math.floor(y/43),spacing=40+Math.floor(hash(row*161+6)*26);
      eachWorld(d,DEPTH.foreground,spacing,7+mod(y*13,spacing),38,20,(x,i)=>{
        const id=i+row*313,base=y+hash(id*31)*43,h=9+hash(id+701)*15;
        if(hash(seed+id*87)<.58){
          const type=pick(['grass','grass','grass','lupins','daisies','daisies','rock'],seed+id*251);
          sprite(g,type,x,base,h,'near',type==='rock'?0:Math.sin(f*.029+id)*.021);
        }
      },601+y);
    }
    if(bottom>192){
      const deep=g.createLinearGradient(0,192,0,Math.max(193,bottom));deep.addColorStop(0,'rgba(27,51,23,0)');deep.addColorStop(1,'rgba(27,51,23,.29)');
      g.fillStyle=deep;g.fillRect(0,192,W,bottom-192);
    }
    g.restore();
  }
  function player(g,state){
    const x=Math.round(state.x*.5),y=Math.round(state.y*.5),s=state.air?.75:1;
    g.save();g.globalAlpha=state.air?.34:.50;ellipse(g,x-7,131,29*s,2*s,'#6c6048');g.globalAlpha=state.air?.12:.20;ellipse(g,x-12,131.5,35*s,2.5*s,'#6c6048');g.restore();
    if(state.running&&!state.air&&!state.starting)for(let i=Math.max(0,Math.floor(state.distance/22)-3);i<=Math.floor(state.distance/22);i++){
      const age=(state.distance-i*22)/22;if(age>3)continue;g.globalAlpha=.24*(1-age/3);px(g,x-19-age*8,130-age*1.8+hash(i+73)*2,'#dfc38a');g.globalAlpha=1;
    }
    const pose=window.PonySprite?.pose(state,!!state.preview);
    window.PonySprite?.paint(g,pose,x,y,state.preview?.72:.5);
  }
  function render(dest,state){
    const g=camera.g;g.imageSmoothingEnabled=false;
    counters={clouds:0,flocks:0,windmills:0,houses:0,paddocks:0,haybales:0,stables:0,trees:0,bushes:0,lanterns:0,pools:0,frontPlants:0};
    sky(g,state);
    if(ready){
      repeat(g,tiles.forest,state.distance,DEPTH.distantForest);repeat(g,tiles.distant,state.distance,DEPTH.distantHills);
      repeat(g,tiles.farm,state.distance,DEPTH.farms);farBuildings(g,state);
      repeat(g,tiles.pasture,state.distance,DEPTH.pastures);paddocks(g,state);
      nearMeadow(g,state);repeat(g,tiles.road,state.distance,DEPTH.path,129);foreground(g,state);
    }else{rect(g,0,63,W,66,'#95b849');rect(g,0,129,W,15,'#d8b77b');rect(g,0,144,W,16,'#739441');}
    player(g,state);
    dest.save();dest.imageSmoothingEnabled=false;dest.drawImage(camera.c,0,0,dest.canvas.width,dest.canvas.height);dest.restore();
  }
  function extension(dest,state){
    const w=dest.canvas.width,h=dest.canvas.height,logical=Math.max(H,Math.ceil(h/w*W)),top=Math.floor((logical-H)/2);
    if(expansion.c.height!==logical)expansion=surface(W,logical,true);
    const g=expansion.g,saved={...counters};g.save();g.translate(0,top);
    if(ready){sky(g,state,-top,logical-top);foreground(g,state,logical-top);}
    else {rect(g,0,-top,W,logical,'#6aabdf');rect(g,0,144,W,logical-top-144,'#6d913e');}
    g.drawImage(camera.c,0,0);g.restore();counters=saved;
    dest.save();dest.imageSmoothingEnabled=false;dest.drawImage(expansion.c,0,0,w,h);dest.restore();
  }
  function preview(dest,state){
    if(previewStart===null||state.frame<previewStart)previewStart=state.frame;
    const distance=Math.max(0,(state.frame-previewStart)*5.2)+410;
    render(previewCanvas.g,{...state,distance,x:450,y:260,air:false,starting:false,running:true,preview:true,flowers:[]});
    dest.save();dest.imageSmoothingEnabled=false;dest.drawImage(previewCanvas.c,110,0,230,H,0,0,dest.canvas.width,dest.canvas.height);dest.restore();
  }
  function reset(newSeed=17431){seed=newSeed|0;previewStart=null;used.clear();}
  window.DayMeadowArt={render,extension,preview,reset,prepare,ready:()=>ready,
    inspect:()=>({assets:Object.keys(meta).length,used:[...used],depths:{...DEPTH},counters:{...counters},road:ROAD,night:false,seed})};
})();
