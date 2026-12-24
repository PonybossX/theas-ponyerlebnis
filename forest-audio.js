/* Original, synthesized woodland ambience. No downloaded recordings or music. */
(() => {
  'use strict';
  let audio=null,master=null,wind=null,water=null,noiseBuffer=null,enabled=true,volume=.32,active=false;
  let lastStride=-1,nextBird=0,nextRustle=0,nextOwl=0,nextPeck=0,nextCrack=0,lastWet=-1,lastAmbience=-1;
  try{enabled=localStorage.getItem('thea-forest-sound')!=='off';const stored=localStorage.getItem('thea-forest-volume'),v=Number(stored);if(stored!==null&&Number.isFinite(v))volume=Math.max(0,Math.min(1,v));}catch(_){}
  const random=(lo,hi)=>lo+Math.random()*(hi-lo);
  function save(){try{localStorage.setItem('thea-forest-sound',enabled?'on':'off');localStorage.setItem('thea-forest-volume',String(volume));}catch(_){}}
  function noise(){
    if(noiseBuffer)return noiseBuffer;
    const n=audio.createBuffer(1,audio.sampleRate*4,audio.sampleRate),d=n.getChannelData(0);let previous=0;
    for(let i=0;i<d.length;i++){previous=previous*.83+(Math.random()*2-1)*.17;d[i]=previous*.8+(Math.random()*2-1)*.16;}
    noiseBuffer=n;return n;
  }
  function ambient(freq,type,Q){
    const s=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
    s.buffer=noise();s.loop=true;filter.type=type;filter.frequency.value=freq;filter.Q.value=Q;gain.gain.value=0;
    s.connect(filter).connect(gain).connect(master);s.start();
    return {source:s,filter,gain};
  }
  async function unlock(){
    if(!audio){
      const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return false;
      try{audio=new Context();master=audio.createGain();master.gain.value=enabled?volume:0;master.connect(audio.destination);
        wind=ambient(420,'lowpass',.55);water=ambient(1150,'bandpass',.72);
      }catch(_){return false;}
    }
    if(audio.state==='suspended')try{await audio.resume();}catch(_){}
    return audio.state==='running';
  }
  function envelope(node,t,d,peak,attack=.018){
    node.gain.setValueAtTime(.0001,t);node.gain.exponentialRampToValueAtTime(Math.max(.0001,peak),t+Math.min(attack,d*.35));
    node.gain.exponentialRampToValueAtTime(.0001,t+d);
  }
  function tone(t,d,f0,f1,peak,type='sine'){
    if(!audio||!master)return;const o=audio.createOscillator(),g=audio.createGain();
    o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(35,f1),t+d*.85);
    envelope(g,t,d,peak,.012);o.connect(g).connect(master);o.start(t);o.stop(t+d+.015);
  }
  function burst(t,d,f,peak,Q=.7,type='bandpass'){
    if(!audio||!master)return;const s=audio.createBufferSource(),filter=audio.createBiquadFilter(),g=audio.createGain();
    s.buffer=noise();filter.type=type;filter.frequency.setValueAtTime(f,t);filter.frequency.exponentialRampToValueAtTime(Math.max(50,f*.7),t+d);
    filter.Q.value=Q;envelope(g,t,d,peak,.008);s.connect(filter).connect(g).connect(master);s.start(t,random(0,3));s.stop(t+d+.015);
  }
  function birds(t){
    const f=random(1850,2700),count=2+Math.floor(Math.random()*3);
    for(let i=0;i<count;i++){const a=t+i*random(.12,.18);tone(a,.10+random(0,.06),f*random(.84,1.1),f*random(1.08,1.35),random(.025,.045));}
  }
  function hoot(t){tone(t,.36,random(380,440),290,.046);tone(t+.52,.47,390,280,.033);}
  function pecker(t){for(let i=0;i<3+Math.floor(Math.random()*3);i++){burst(t+i*.078,.05,random(950,1500),.045,1.8);tone(t+i*.078,.03,160,92,.016);}}
  function hoof(t){burst(t,.10,random(160,280),random(.065,.095),.82,'lowpass');tone(t,.075,random(93,120),55,.031);burst(t+.016,.07,random(700,1200),.022,.6);}
  function reset(){lastStride=-1;nextBird=0;nextRustle=0;nextOwl=0;nextPeck=0;nextCrack=0;}
  function silence(){
    if(!audio||!active)return;active=false;const t=audio.currentTime;
    wind?.gain.gain.setTargetAtTime(0,t,.25);water?.gain.gain.setTargetAtTime(0,t,.25);lastStride=-1;lastWet=-1;
  }
  function update(state,profile){
    if(!audio||audio.state!=='running'||!enabled||volume===0||document.hidden||!state.running){silence();return;}
    const t=audio.currentTime;active=true;
    const wet=profile.wet||0,open=profile.openness||0;
    if(!nextBird){nextBird=t+random(1,5);nextRustle=t+random(2,6);nextOwl=t+random(8,19);nextPeck=t+random(5,12);nextCrack=t+random(4,10);}
    if(t-lastAmbience>.22){wind.gain.gain.setTargetAtTime(.07+open*.045+Math.sin(t*.37)*.018,t,.4);lastAmbience=t;
      if(Math.abs(wet-lastWet)>.015){water.gain.gain.setTargetAtTime(wet>.55?.075*wet:.008*wet,t,.7);lastWet=wet;}}
    if(t>=nextBird){if(Math.random()<.5+open*.45)birds(t);nextBird=t+random(3,8);}
    if(t>=nextRustle){burst(t,random(.25,.65),random(820,1600),.026,.6);nextRustle=t+random(3.5,9);}
    if(t>=nextOwl){if(profile.light<.55)hoot(t);nextOwl=t+random(12,26);}
    if(t>=nextPeck){if(profile.type!==2&&Math.random()<.75)pecker(t);nextPeck=t+random(9,20);}
    if(t>=nextCrack){burst(t,.11,random(450,800),.045,1.1);nextCrack=t+random(7,17);}
    const travel=state.starting?state.frame*5.2:state.distance;
    const stride=Math.floor(travel/39);
    if(!state.air&&stride!==lastStride){if(lastStride!==-1)hoof(t);lastStride=stride;}
    else if(state.air)lastStride=stride;
  }
  function setEnabled(value){enabled=!!value;save();if(master&&audio)master.gain.setTargetAtTime(enabled?volume:0,audio.currentTime,.07);if(!enabled)silence();}
  function setVolume(value){volume=Math.max(0,Math.min(1,Number(value)||0));save();if(master&&audio)master.gain.setTargetAtTime(enabled?volume:0,audio.currentTime,.07);}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();});
  window.ForestAudio={unlock,update,silence,reset,setEnabled,setVolume,get enabled(){return enabled;},get volume(){return volume;},inspect:()=>({active,enabled,volume,state:audio?.state||'uninitialized'})};
})();
