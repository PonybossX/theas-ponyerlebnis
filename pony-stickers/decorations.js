/* Individual scrapbook pages. Stable, intentional compositions: no random
   placement on reload. The two friends share a photograph, but each of
   them owns a different set of drawings and their own greeting. */
(() => {
  'use strict';
  const s=(motif,zone,x,y,size,rotation,greeting=0)=>({motif,zone,x,y,size,rotation,greeting});
  const pages={
    Sunny:{
      tilt:-4.5,tape:{color:'#f5a9b9',pattern:'dots',x:54,width:57,angle:-5,height:43},
      nameMark:'pink',greetingMark:'green',endMark:'purple',markAngle:-2,markWidth:97,titleAlign:'center',photoAlign:'center',copyAlign:'start',
      stickers:[
        s('sonne','title-after',100,-5,80,8),
        s('herz-rosa','frame',54,49,46,-11),
        s('moehre','photo-bottom',24,49,82,-18),
        s('apfel-rot','photo-bottom',68,63,65,14),
        s('herzchen','end',80,48,68,-8)
      ]
    },
    Zita:{
      tilt:3.1,tape:{color:'#b7d3df',pattern:'diagonal',x:38,width:46,angle:7,height:37},
      nameMark:'orange',greetingMark:'blue',endMark:'green',markAngle:2.4,markWidth:84,titleAlign:'start',photoAlign:'center',copyAlign:'center',
      stickers:[
        s('hufeisen','title-before',0,7,63,-16),
        s('moehre','greeting-after',100,-4,56,19),
        s('futtereimer','photo-bottom',76,55,65,7),
        s('wassertraenke','photo-bottom',27,43,96,3)
      ]
    },
    Tobi:{
      tilt:-2.1,tape:{color:'#efc85c',pattern:'plain',x:66,width:43,angle:-9,height:35},
      nameMark:'green',greetingMark:'orange',endMark:'blue',markAngle:-3,markWidth:108,titleAlign:'end',photoAlign:'center',copyAlign:'start',
      stickers:[
        s('apfel-gruen','title-after',100,8,58,11),
        s('gras','frame',33,52,59,-7),
        s('heuballen','photo-bottom',27,56,97,-9),
        s('holzzaun','end',76,49,88,4)
      ]
    },
    Angie:{
      tilt:4.9,tape:{color:'#cbb2dd',pattern:'grid',x:60,width:58,angle:-4,height:41},
      nameMark:'purple',greetingMark:'pink',endMark:'green',markAngle:1.3,markWidth:95,titleAlign:'center',photoAlign:'center',copyAlign:'center',
      stickers:[
        s('blume-violett','title-before',0,3,62,-13),
        s('schmetterling','photo-top',73,53,61,15),
        s('herz-rot','frame',74,53,45,-6),
        s('tulpe','photo-bottom',24,54,70,-12),
        s('gaensebluemchen','end',22,49,66,12)
      ]
    },
    'Trüffel':{
      tilt:-5.2,tape:{color:'#c0d8a8',pattern:'dots',x:34,width:44,angle:5,height:37},
      nameMark:'pink',greetingMark:'purple',endMark:'orange',markAngle:-2.6,markWidth:86,titleAlign:'start',photoAlign:'center',copyAlign:'center',
      stickers:[
        s('schmetterling','greeting-before',0,-3,64,-14),
        s('marienkaefer','frame',23,49,48,14),
        s('blume-violett','photo-bottom',28,59,61,-8),
        s('gaensebluemchen','photo-bottom',76,39,69,15)
      ]
    },
    Bubi:{
      tilt:3.7,tape:{color:'#b4d09c',pattern:'split',x:51,width:60,angle:9,height:42},
      nameMark:'green',greetingMark:'green',endMark:'purple',markAngle:.8,markWidth:100,titleAlign:'center',photoAlign:'center',copyAlign:'start',
      stickers:[
        s('kleeblatt','greeting-after',100,-2,58,8,0),
        s('gaensebluemchen','photo-bottom',22,49,70,-12),
        s('herz-rosa','frame',35,53,49,-9)
      ]
    },
    Bummel:{
      tilt:-2.7,tape:{color:'#d8c3ed',pattern:'diagonal',x:60,width:47,angle:-4,height:38},
      nameMark:'blue',greetingMark:'blue',endMark:'purple',markAngle:-1.7,markWidth:103,titleAlign:'center',photoAlign:'center',copyAlign:'start',
      stickers:[
        s('hufabdruck','greeting-before',0,3,58,-16,1),
        s('regenbogen','photo-bottom',73,60,113,5),
        s('funkelsterne','end',82,49,83,-5,1)
      ]
    },
    Hoefke:{
      tilt:-3.3,tape:{color:'#f4bb7c',pattern:'grid',x:63,width:51,angle:-6,height:39},
      nameMark:'gold',greetingMark:'orange',endMark:'pink',markAngle:2,markWidth:105,titleAlign:'center',photoAlign:'center',copyAlign:'center',
      stickers:[
        s('krone','title-before',0,-13,82,-12),
        s('turnierschleife','frame',72,51,57,8),
        s('funkelsterne','photo-bottom',27,45,79,5),
        s('stern','end',83,53,57,12)
      ]
    },
    'Peppa Wutz':{
      tilt:2.7,tape:{color:'#ed94c1',pattern:'stripe',x:39,width:51,angle:5,height:40},
      nameMark:'purple',greetingMark:'pink',endMark:'blue',markAngle:-2.2,markWidth:91,titleAlign:'center',photoAlign:'start',copyAlign:'center',
      stickers:[
        s('luftballons','title-after',100,-7,74,7),
        s('sternschnuppe','photo-top',22,50,72,-9),
        s('schleife','frame',78,53,54,8),
        s('regenbogen','photo-bottom',45,54,115,-5),
        s('geschenk','end',24,48,73,-12)
      ]
    },
    Eddie:{
      tilt:-1.9,tape:{color:'#a9c9d9',pattern:'plain',x:37,width:55,angle:-3,height:37},
      nameMark:'blue',greetingMark:'gold',endMark:'pink',markAngle:1.6,markWidth:92,titleAlign:'end',photoAlign:'center',copyAlign:'center',
      stickers:[
        s('pony','title-before',0,11,90,-5),
        s('hufeisen','frame',24,53,53,14),
        s('herz-rot','photo-bottom',31,52,83,-10),
        s('herz-rosa','end',75,50,77,15)
      ]
    }
  };
  // A single shared photograph, with separately attributable compositions.
  // The two colored halves of the tape are a small echo of the friendship.
  const shared={...pages.Bubi,tape:{...pages.Bubi.tape,secondColor:pages.Bummel.tape.color},nameMark:'purple'};
  window.PonyDecorationPages=Object.freeze(pages);
  window.PonyDecorationFor=name=>{
    const owners=name==='Bubi & Bummel'?['Bubi','Bummel']:[name];
    const base=owners.length===2?shared:pages[name];
    if(!base)return null;
    return {...base,stickers:owners.flatMap(owner=>pages[owner].stickers.map(sticker=>({...sticker,owner}))),owners};
  };
})();
