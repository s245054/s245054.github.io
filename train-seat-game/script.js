const faces=['character_gakusei_man_blazer_01_black','character_gakusei_woman_blazer_01_black','character_gakusei_man_blazer_02_brown','character_gakusei_woman_blazer_02_brown','character_gakusei_woman_sailor_01_white','character_gakusei_man_gakuran_02_gray','character_shakaijin_man_01_black_black','character_shakaijin_woman_01_black','character_shakaijin_man_02_gray_black','character_shakaijin_woman_02_gray','character_shakaijin_man_03_black_black','character_shakaijin_woman_03_black','character_shakaijin_man_silver_black','character_shakaijin_woman_04_gray','character_shakaijin_woman_05_black'];
const names=['はると','さくら','りく','かなで','まなみ','あおい','ゆう','ふみ','こはる','たくみ','もも','そうた','なぎ','ゆき','れん'];
function portrait(id){return `<img src="assets/dot-illust/${faces[id]}.png" alt="${names[id]}のドット絵" draggable="false">`}

const stagePassengers=[
  [0, 1],
  [2, 3, 4],
  [6, 7, 5],
  [8, 9, 12],
  [10, 11, 13],
  [14, 0, 1],
  [2, 3, 4, 5],
  [6, 7, 8, 9],
  [12, 13, 14],
  [10, 11, 0, 1],
  [4, 5, 8, 9],
  [6, 7, 12, 13]
];

const basePreferenceTypes=['coupler','door_end','middle','quiet','door_end','middle','friend','friend','coupler','door_end','friend','friend','coupler','middle','quiet'];
const preferenceCopy={
  stand_strap:['もうすぐ降りるから立っていたい','吊り革につかまりたい'],
  near_driver:['運転席の近くがいい','前の景色を見たい！'],
  side_north:['景色が見やすい赤い席がいい','赤い席に座りたい'],
  side_south:['青い席がいい','青い席が落ち着く']
};

const stagePreferenceOverrides={
  0:{1:'stand_strap'},
  3:{12:'near_driver'},
  4:{13:'stand_strap'},
  5:{14:'side_south',0:'side_north'},
  6:{2:'near_driver'},
  7:{8:'stand_strap'},
  8:{12:['near_driver','side_south']},
  9:{1:['near_driver','side_north']},
  10:{4:['near_driver','stand_strap'],5:['side_north','middle'],8:'stand_strap'},
  11:{12:'near_driver',13:'stand_strap'}
};

const stages=[
  ['小倉駅','連結部か吊り革に注目。','希望をすべてかなえる',2,2],
  ['平和通駅','乗車中の人に注意。','希望をすべてかなえる',3,3],
  ['旦過駅','ゆう・ふみを隣同士に。','友だちの希望をかなえる',3,3],
  ['香春口三萩野駅','運転席側・連結部に注目。','座席位置の希望をかなえる',3,3],
  ['片野駅','もも・そうたを隣同士に。','友だちの希望をかなえる',3,3],
  ['城野駅','上側・下側の希望を確認。','希望をすべてかなえる',3,3],
  ['北方駅','一人で静かに座れる席へ。','ひとり席を確保',4,4],
  ['競馬場前駅','ペアと吊り革の希望を確認。','希望をすべてかなえる',4,4],
  ['守恒駅','運転席近く＋下側。','複合条件をクリア',3,3],
  ['徳力公団前駅','ペアと上側席を確認。','希望をすべてかなえる',4,4],
  ['徳力嵐山口駅','運転席近く・上側・吊り革。','希望をすべてかなえる',4,4],
  ['志井駅','乗車中の人を避けてペア席へ。','友だち同士で隣席に',4,4]
];

let stage=0,total=0,stageScores=[],reachedGoal=false,assigned={},lockedAssigned={},selected=null,tutorialDismissed=false,tutorialCurrentStep=null,tutorialCurrentTarget=null,isTraveling=false,drawnStationStage=-1,forecastHiddenStage=-1,forecastBaselineCache={};
function passengerIds(){return stagePassengers[stage]}
const friendOf={6:7,7:6,10:11,11:10};
const slotData=[...Array.from({length:14},(_,id)=>({id,type:'seat',side:id<7?'north':'south',isNearDriver:[5,6].includes(id%7)})),...Array.from({length:4},(_,i)=>({id:14+i,type:'strap',side:'center',isNearDriver:i===3}))];
const slotById=Object.fromEntries(slotData.map(slot=>[slot.id,slot]));

function singlePrefText(type,id){
  if(type==='friend')return `友だちの${names[friendOf[id]]}さんのとなりがいい`;
  if(preferenceCopy[type])return preferenceCopy[type][id%preferenceCopy[type].length];
  return {coupler:'連結部に近い席がいい',door_end:'ドアの横の席がいい',middle:'真ん中の席がいい',quiet:'静かに一人で座りたい'}[type];
}

function preferenceFor(id,stageIndex=stage){
  const raw=stagePreferenceOverrides[stageIndex]?.[id]||basePreferenceTypes[id];
  const types=Array.isArray(raw)?raw:[raw];
  const text=types.map((t,idx)=>{
    const str=singlePrefText(t,id);
    return idx===0?str:str.replace(/がいい$|たい$\vert{}落ち着く$/,'');
  }).join(' ＋ ');
  return {types,text};
}

function areNeighbors(a,b){
  if(a===undefined||b===undefined||a>=14||b>=14)return false;
  let bankA=Math.floor(a/7),bankB=Math.floor(b/7),posA=a%7,posB=b%7;
  let groupA=posA<=1?0:posA<=4?1:2,groupB=posB<=1?0:posB<=4?1:2;
  return bankA===bankB&&groupA===groupB&&Math.abs(posA-posB)===1;
}

function positionTutorialBubble(){
  const bubble=document.getElementById('tutorialBubble');
  const target=document.querySelector('.tutorial-spotlight');
  if(!target)return;
  const rect=target.getBoundingClientRect();
  if(!bubble||bubble.hidden)return;
  const width=bubble.offsetWidth||Math.min(420,window.innerWidth-28);
  const bubbleHeight=bubble.offsetHeight||106;
  const left=Math.max(14,Math.min(window.innerWidth-width-14,rect.left+(rect.width-width)/2));
  const top=Math.max(10,Math.min(window.innerHeight-bubbleHeight-10,rect.top-bubbleHeight-12));
  bubble.style.left=left+'px';
  bubble.style.top=top+'px';
}
window.addEventListener('scroll',positionTutorialBubble,{passive:true});
window.addEventListener('resize',positionTutorialBubble);

function updateTutorial(){
  const layer=document.getElementById('tutorialLayer');
  const bubble=document.getElementById('tutorialBubble');
  const stepLabel=document.getElementById('tutorialStep');
  const message=document.getElementById('tutorialMessage');
  document.querySelectorAll('.tutorial-spotlight').forEach(el=>el.classList.remove('tutorial-spotlight'));
  if(stage!==0||tutorialDismissed){
    layer.hidden=true;
    bubble.hidden=true;
    tutorialCurrentStep=null;
    tutorialCurrentTarget=null;
    return;
  }
  const ids=passengerIds();
  const assignedCount=Object.keys(assigned).length;
  let step,target,instruction;
  if(assignedCount>=ids.length){
    step=4;
    target=document.getElementById('next');
    instruction='全員そろったよ！『採点する』を押そう！';
  }else if(assignedCount===0&&selected===null){
    step=1;
    target=document.getElementById('passengers');
    instruction='まずは1人目の乗客をタップして選ぼう！';
  }else if(assignedCount===0){
    step=2;
    target=document.querySelector('.car-shell');
    instruction='希望を見て、車内の席か吊り革をタップしよう！';
  }else if(selected===null){
    step=3;
    target=document.getElementById('passengers');
    instruction='いい調子！もう1人の乗客も同じように配置しよう！';
  }else{
    step=3;
    target=document.querySelector('.car-shell');
    instruction='もう1人の希望に合わせて席か吊り革をタップしよう！';
  }
  stepLabel.textContent='STEP '+step+'/4：';
  message.textContent=instruction;
  layer.hidden=false;
  bubble.hidden=false;
  target.classList.add('tutorial-spotlight');
  if(tutorialCurrentStep!==step||tutorialCurrentTarget!==target){
    if(!window.matchMedia('(max-width:1100px)').matches)target.scrollIntoView({block:'center',behavior:'smooth'});
    tutorialCurrentStep=step;
    tutorialCurrentTarget=target;
  }
  positionTutorialBubble();
}

document.getElementById('tutorialClose').onclick=()=>{
  tutorialDismissed=true;
  updateTutorial();
};

const landscapeThemes=[
  {kind:'downtown'},
  {kind:'river'},
  {kind:'road'},
  {kind:'shops'},
  {kind:'school'},
  {kind:'open'},
  {kind:'campus'},
  {kind:'race'},
  {kind:'housing'},
  {kind:'housingHills'},
  {kind:'riverHills'},
  {kind:'base'}
];

function landscapeSvg(index){
  const kind=landscapeThemes[2].kind;
  const sceneColors=getComputedStyle(document.documentElement);
  const sky=sceneColors.getPropertyValue('--scene-sky').trim()||'#bce6ef';
  const ground=sceneColors.getPropertyValue('--scene-ground').trim()||'#c5d99d';
  const parts=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 90" preserveAspectRatio="none" aria-hidden="true">'];
  const add=(s)=>parts.push(s);
  const tree=(x,base=62,scale=1,color='#63936f')=>{
    const trunkW=4*scale, trunkH=10*scale, crownW=20*scale, crownH=18*scale;
    add('<rect x="'+(x-trunkW/2)+'" y="'+(base-trunkH)+'" width="'+trunkW+'" height="'+trunkH+'" fill="#806e55"/>');
    add('<rect x="'+(x-crownW/2)+'" y="'+(base-trunkH-crownH)+'" width="'+crownW+'" height="'+crownH+'" fill="'+color+'"/>');
    add('<rect x="'+(x-crownW/2+4*scale)+'" y="'+(base-trunkH-crownH-5*scale)+'" width="'+(crownW-8*scale)+'" height="'+(crownH*.45)+'" fill="#78a57b"/>');
  };
  const horse=(x,base,coat,mane)=>{
    add('<rect x="'+(x+2)+'" y="'+(base-6)+'" width="9" height="3" fill="'+coat+'"/>');
    add('<rect x="'+(x+9)+'" y="'+(base-8)+'" width="3" height="5" fill="'+coat+'"/>');
    add('<rect x="'+(x+11)+'" y="'+(base-10)+'" width="3" height="3" fill="'+coat+'"/>');
    add('<rect x="'+(x+13)+'" y="'+(base-8)+'" width="2" height="2" fill="'+coat+'"/>');
    add('<rect x="'+(x+9)+'" y="'+(base-9)+'" width="2" height="3" fill="'+mane+'"/>');
    add('<rect x="'+(x+1)+'" y="'+(base-7)+'" width="2" height="3" fill="'+mane+'"/>');
    add('<rect x="'+x+'" y="'+(base-5)+'" width="2" height="2" fill="'+mane+'"/>');
    add('<rect x="'+(x+3)+'" y="'+(base-3)+'" width="2" height="3" fill="'+mane+'"/>');
    add('<rect x="'+(x+6)+'" y="'+(base-3)+'" width="2" height="3" fill="'+mane+'"/>');
    add('<rect x="'+(x+10)+'" y="'+(base-3)+'" width="2" height="3" fill="'+mane+'"/>');
    add('<rect x="'+(x+13)+'" y="'+(base-3)+'" width="2" height="3" fill="'+mane+'"/>');
    add('<rect x="'+(x+12)+'" y="'+(base-9)+'" width="1" height="1" fill="#282521"/>');
  };
  const building=(x,w,top,color,base=62,apartment=false)=>{
    add('<rect x="'+x+'" y="'+top+'" width="'+w+'" height="'+(base-top)+'" fill="'+color+'" stroke="#637d77" stroke-width="1"/>');
    add('<rect x="'+(x+3)+'" y="'+(base-3)+'" width="'+(w-6)+'" height="3" fill="#7e8e79"/>');
    for(let y=top+6;y<base-6;y+=8)for(let col=x+6;col<x+w-4;col+=apartment?11:13){
      add('<rect x="'+col+'" y="'+y+'" width="'+(apartment?6:5)+'" height="4" fill="#e8f0d9"/>');
    }
  };

  add('<rect width="600" height="90" fill="'+sky+'"/>');
  add('<rect y="62" width="600" height="28" fill="'+ground+'"/>');
  if(index>=10){
    add('<path d="M0 62C34 62 44 60 72 56C114 49 147 37 184 37C228 37 247 50 285 53C323 56 349 47 382 41C418 35 450 38 480 49C516 60 548 62 600 62Z" fill="#739974"/>');
    add('<path d="M0 62C42 62 63 60 100 57C140 54 165 45 202 46C244 47 258 58 300 59C348 60 371 51 412 48C454 45 488 57 520 60C548 62 572 62 600 62Z" fill="#91b77b"/>');
  }

  if(['housingHills','riverHills','base'].includes(kind)){
    add('<path d="M0 62L58 42L115 60L180 34L245 62L315 38L382 62L455 33L520 60L600 62V90H0Z" fill="#789d72"/>');
    add('<path d="M0 62L83 49L145 62L238 44L308 62L390 47L470 62L550 46L600 62V90H0Z" fill="#9cba80"/>');
  }

  if(kind==='downtown'){
    building(24,52,23,'#829baa');
    building(92,62,13,'#a9b9bb');
    building(170,52,31,'#8ea5ad');
    building(238,60,9,'#d3c7a7');
    building(314,56,18,'#9daeb0');
    building(386,60,5,'#d0ad83');
    building(462,58,22,'#91a5ad');
    building(536,40,32,'#a6b4b1');
    add('<path d="M18 49H168M181 49H293M308 49H434M450 49H582" stroke="#d88e69" stroke-width="4"/>');
    add('<path d="M0 62H600" stroke="#8c806b" stroke-width="3"/>');
  }

  if(kind==='river'){
    add('<path d="M0 62L90 49L155 56L245 44L330 55L420 48L505 57L600 62V90H0Z" fill="#9fbd7a"/>');
    add('<rect x="0" y="62" width="600" height="20" fill="#70b9c7"/>');
    add('<path d="M0 68H600M0 76H600" stroke="#a9dfe0" stroke-width="2" stroke-dasharray="15 9"/>');
    for(let x=24;x<570;x+=72)tree(x,62,.8,x%144?'#60936d':'#77a477');
    add('<path d="M0 58H600" stroke="#7b7969" stroke-width="4"/>');
    add('<path d="M0 61Q150 36 300 61T600 61" fill="none" stroke="#8e8774" stroke-width="5"/>');
    add('<path d="M0 53H600" stroke="#e6dfc6" stroke-width="2"/>');
    for(let x=50;x<600;x+=125)add('<rect x="'+x+'" y="57" width="8" height="18" fill="#8e8774"/>');
  }

  if(kind==='road'){
    if(index===7){
      add('<rect x="22" y="35" width="556" height="13" fill="#d9d8c8" stroke="#657c74" stroke-width="2"/>');
      add('<path d="M8 36L52 17H548L592 36Z" fill="#f4f1df" stroke="#657c74" stroke-width="2"/>');
      add('<path d="M20 37H580" stroke="#fffdf3" stroke-width="3"/>');
      add('<rect x="35" y="38" width="530" height="8" fill="#b9c9c1"/>');
      for(let x=40;x<560;x+=20){
        add('<rect x="'+x+'" y="39" width="12" height="6" fill="#93b9bd" stroke="#74877d" stroke-width="1"/>');
        add('<rect x="'+(x+2)+'" y="40" width="3" height="3" fill="#e9f0dc"/>');
      }
      add('<path d="M28 47H572M28 49H572" stroke="#9ba795" stroke-width="1"/>');
      add('<rect x="292" y="43" width="16" height="5" fill="#8f8064"/>');
    }else{
      building(18,54,23,'#9faeac',66);
      building(86,62,13,'#b9c4bf',66,true);
      building(164,58,29,'#879da5',66);
      building(236,66,19,'#d0c8ae',66);
      building(316,56,10,'#aebcb7',66,true);
      building(386,64,25,'#91a5a7',66);
      building(464,54,17,'#c4bca3',66);
      building(530,52,30,'#8fa3a7',66);
    }
    add('<rect y="64" width="600" height="26" fill="#71786f"/>');
    add('<rect y="64" width="600" height="4" fill="#d7d0b8"/>');
    add('<path d="M0 80H600" stroke="#f5e8b5" stroke-width="2" stroke-dasharray="20 14"/>');
    add('<path d="M0 88H600" stroke="#59635e" stroke-width="2"/>');
    if(index===7){
      add('<rect x="0" y="48" width="600" height="14" fill="#85b871"/>');
      add('<path d="M0 49H600M0 61H600" stroke="#fff9e8" stroke-width="1"/>');
      for(let x=4;x<600;x+=24)add('<rect x="'+x+'" y="49" width="2" height="13" fill="#f5f0dc"/>');
      horse(145,60,'#a7633d','#493229');
      horse(294,60,'#dfd7bf','#69675d');
      horse(443,60,'#70462f','#302622');
    }
  }
  if(kind==='shops'){
    building(20,75,30,'#c7aa89');
    building(111,82,25,'#aeb9a5');
    building(209,72,33,'#d0bea0');
    building(297,82,21,'#b2b7a4');
    building(395,72,29,'#c3a785');
    building(481,95,24,'#aab8ae');
    for(let x=20;x<580;x+=95){
      add('<rect x="'+x+'" y="54" width="76" height="8" fill="'+(x%2?'#d1836c':'#e0bb70')+'"/>');
      add('<rect x="'+(x+7)+'" y="44" width="4" height="10" fill="#fff0ce"/>');
    }
    add('<path d="M0 62H600" stroke="#9c896e" stroke-width="3"/>');
  }

  if(kind==='school'||kind==='campus'){
    const x=kind==='school'?195:155, w=kind==='school'?220:290, top=kind==='school'?31:25;
    add('<rect x="'+(x-7)+'" y="'+(top+7)+'" width="'+(w+14)+'" height="'+(62-top-7)+'" fill="#dfd5b8" stroke="#71877d" stroke-width="2"/>');
    add('<path d="M'+(x-18)+' '+(top+8)+'L'+(x+w/2)+' '+top+'L'+(x+w+18)+' '+(top+8)+'Z" fill="#a56859"/>');
    const bodyTop=top+7;
    for(let bx=x+12;bx<x+w-6;bx+=26){
      for(let row=0;row<2;row++){
        const wy=bodyTop+5+row*10;
        if(wy+6<62)add('<rect x="'+bx+'" y="'+wy+'" width="13" height="6" fill="#9bc6ca"/>');
      }
    }
    add('<rect x="'+(x+w/2-10)+'" y="52" width="20" height="10" fill="#89785d"/>');
    for(let tx=55;tx<600;tx+=125)tree(tx,62,.9);
  }

  if(kind==='open'){
    for(let i=0;i<6;i++){
      const x=24+i*94, h=18+(i%3)*5, w=54;
      add('<rect x="'+x+'" y="'+(62-h)+'" width="'+w+'" height="'+h+'" fill="'+(i%2?'#d7c69e':'#c8b78e')+'" stroke="#7d8872"/>');
      add('<path d="M'+(x-4)+' '+(62-h)+'L'+(x+w/2)+' '+(56-h)+'L'+(x+w+4)+' '+(62-h)+'Z" fill="#a8735e"/>');
      add('<rect x="'+(x+10)+'" y="'+(62-h+7)+'" width="10" height="8" fill="#a5cbd0"/>');
      add('<rect x="'+(x+34)+'" y="'+(62-h+7)+'" width="10" height="8" fill="#a5cbd0"/>');
    }
    for(let tx=75;tx<600;tx+=145)tree(tx,62,1);
  }

  if(kind==='race'){
    add('<rect y="62" width="600" height="28" fill="#8fbd72"/>');
    add('<rect x="100" y="31" width="400" height="31" fill="#d8d8c9" stroke="#677d76" stroke-width="2"/>');
    add('<path d="M72 33L105 15H495L528 33Z" fill="#f4f0dc" stroke="#71827a" stroke-width="2"/>');
    add('<path d="M87 35H513" stroke="#fffdf0" stroke-width="4"/>');
    for(let x=118;x<490;x+=27){
      add('<rect x="'+x+'" y="39" width="16" height="14" fill="#9fc6c7" stroke="#73857c"/>');
      add('<rect x="'+(x+4)+'" y="42" width="8" height="7" fill="#e7f0dc"/>');
    }
    add('<rect x="92" y="57" width="416" height="5" fill="#82948a"/>');
    add('<path d="M0 70H600M0 78H600" stroke="#fff9e8" stroke-width="2"/>');
    for(let x=12;x<600;x+=35)add('<rect x="'+x+'" y="67" width="3" height="14" fill="#fff9e8"/>');
  }

  if(kind==='housing'||kind==='housingHills'){
    const base=63;
    for(let i=0;i<8;i++){
      const x=16+i*73,w=54+(i%2)*7,h=28+(i*5)%14,top=base-h;
      building(x,w,top,i%3===0?'#e6e4d7':i%3===1?'#d5ddd1':'#c9d2c7',base,true);
      add('<rect x="'+(x-2)+'" y="'+base+'" width="'+(w+4)+'" height="3" fill="#71866b" opacity=".7"/>');
      add('<rect x="'+(x-5)+'" y="'+(base+3)+'" width="'+(w+10)+'" height="5" fill="#7fa16e"/>');
    }
  }

  if(kind==='riverHills'){
    add('<rect y="58" width="600" height="10" fill="#9fbd7a"/>');
    add('<rect y="68" width="600" height="14" fill="#70b9c7"/>');
    add('<path d="M0 73H600M0 79H600" stroke="#a9dfe0" stroke-width="2" stroke-dasharray="16 9"/>');
    for(let i=0;i<5;i++){
      const x=24+i*112,w=54,h=18+(i%2)*5;
      building(x,w,68-h,i%2?'#c8bea0':'#c0cbb2',68);
    }
    for(let x=80;x<600;x+=145)tree(x,68,.8);
    add('<path d="M0 64H600" stroke="#8b897a" stroke-width="5"/>');
    add('<path d="M0 68Q150 45 300 68T600 68" fill="none" stroke="#8b897a" stroke-width="4"/>');
    for(let x=60;x<600;x+=150)add('<rect x="'+x+'" y="62" width="9" height="19" fill="#8b897a"/>');
  }

  if(kind==='base'){
    add('<rect y="62" width="600" height="28" fill="#a8c77e"/>');
    add('<rect x="115" y="27" width="370" height="39" fill="#c8c9b8" stroke="#667a72" stroke-width="2"/>');
    add('<path d="M102 28L135 13H465L498 28Z" fill="#dddcc9" stroke="#667a72" stroke-width="2"/>');
    add('<rect x="130" y="42" width="72" height="24" fill="#77877c" stroke="#5c7069"/>');
    add('<rect x="215" y="42" width="72" height="24" fill="#77877c" stroke="#5c7069"/>');
    add('<rect x="300" y="42" width="72" height="24" fill="#77877c" stroke="#5c7069"/>');
    add('<rect x="385" y="42" width="72" height="24" fill="#77877c" stroke="#5c7069"/>');
    for(let y=47;y<62;y+=5)for(let x=135;x<457;x+=85)add('<path d="M'+x+' '+y+'H'+(x+62)+'" stroke="#bdc9bf" stroke-width="1"/>');
    add('<rect y="68" width="600" height="22" fill="#858b7b"/>');
    for(let x=0;x<600;x+=24)add('<rect x="'+x+'" y="68" width="5" height="22" fill="#665f50"/>');
    add('<path d="M0 73H600M0 81H600M0 89H600" stroke="#4e5c56" stroke-width="3"/>');
    add('<path d="M0 71H600M0 79H600M0 87H600" stroke="#c7b892" stroke-width="2"/>');
  }

  parts.push('</svg>');
  return parts.join('');
}

function drawStationView(){
  if(drawnStationStage===stage)return;
  const fromIndex=Math.max(0,Math.min(11,stage));
  const track=document.getElementById('landscapeTrack');
  track.classList.remove('moving');
  track.innerHTML=landscapeSvg(fromIndex)+landscapeSvg(fromIndex);
  document.getElementById('outsideStation').textContent=stages[stage][0];
  document.getElementById('platformScene').hidden=false;
  document.getElementById('routeStatus').hidden=true;
  drawnStationStage=stage;
}


function forecastConditionMet(type,slot,id,placements,fixed){
  if(!slot)return false;
  switch(type){
    case 'stand_strap':return slot.type==='strap';
    case 'near_driver':return slot.isNearDriver;
    case 'side_north':return slot.type==='seat'&&slot.side==='north';
    case 'side_south':return slot.type==='seat'&&slot.side==='south';
    case 'coupler':return slot.type==='seat'&&slot.id%7===0;
    case 'door_end':return slot.type==='seat'&&[1,2,4,5].includes(slot.id%7);
    case 'middle':return slot.type==='seat'&&slot.id%7===3;
    case 'friend':return areNeighbors(slot.id,placements[friendOf[id]]);
    case 'quiet':return slot.type==='seat'&&!Object.entries({...fixed,...placements}).some(([otherId,otherSlot])=>Number(otherId)!==id&&areNeighbors(slot.id,otherSlot));
    default:return true;
  }
}

function canFutureStageReachAll(targetStage,fixed={}){
  const ids=stagePassengers[targetStage]||[];
  const used=new Set(Object.values(fixed));
  const freeSlots=slotData.filter(slot=>!used.has(slot.id));
  if(ids.length>freeSlots.length)return false;
  const prefs=new Map(ids.map(id=>[id,preferenceFor(id,targetStage)]));
  const ordered=[...ids].sort((a,b)=>{
    const count=id=>freeSlots.filter(slot=>prefs.get(id).types.every(type=>type==='friend'||type==='quiet'||forecastConditionMet(type,slot,id,{},fixed))).length;
    return count(a)-count(b);
  });
  const placements={};
  function search(index){
    if(index===ordered.length){
      return ids.every(id=>{
        const slot=slotById[placements[id]];
        return prefs.get(id).types.every(type=>forecastConditionMet(type,slot,id,placements,fixed));
      });
    }
    const id=ordered[index],pref=prefs.get(id);
    for(const slot of freeSlots){
      if(used.has(slot.id))continue;
      if(!pref.types.every(type=>type==='friend'||type==='quiet'||forecastConditionMet(type,slot,id,placements,fixed)))continue;
      used.add(slot.id);placements[id]=slot.id;
      if(search(index+1))return true;
      delete placements[id];used.delete(slot.id);
    }
    return false;
  }
  return search(0);
}

function nextStationWarning(){
  const targetStage=stage+1;
  if(targetStage>=stages.length||Object.keys(assigned).length===0)return null;
  if(forecastBaselineCache[targetStage]===undefined)forecastBaselineCache[targetStage]=canFutureStageReachAll(targetStage,{});
  if(!forecastBaselineCache[targetStage]||canFutureStageReachAll(targetStage,assigned))return null;
  const ids=stagePassengers[targetStage]||[];
  const occupied=Object.values(assigned);
  const directlyBlocked=ids.filter(id=>{
    const types=preferenceFor(id,targetStage).types;
    return !slotData.some(slot=>!occupied.includes(slot.id)&&types.every(type=>type==='friend'||forecastConditionMet(type,slot,id,{},assigned)));
  });
  const affected=directlyBlocked.length?directlyBlocked:ids;
  const namesText=affected.map(id=>names[id]).join('・');
  return {station:stages[targetStage][0],message:directlyBlocked.length
    ?`次は${stages[targetStage][0]}。 ${namesText}さんの希望をかなえにくくなりそう。今の席を入れ替えてね。`
    :`次は${stages[targetStage][0]}。希望をかなえられる組み合わせが足りなくなりそう。今の席を入れ替えてね。`};
}

function updateNextStationWarning(){
  const dock=document.getElementById('warningDock');
  const bubble=document.getElementById('nextStationWarning');
  const message=document.getElementById('warningMessage');
  const toggle=document.getElementById('warningToggle');
  if(!dock||!bubble||!message||!toggle)return;
  const warning=nextStationWarning();
  if(!warning){dock.hidden=true;return}
  dock.hidden=false;
  const isOpen=forecastHiddenStage!==stage;
  bubble.hidden=!isOpen;
  message.textContent=warning.message;
  toggle.hidden=isOpen;
  toggle.setAttribute('aria-expanded',String(isOpen));
}
function render(){
  const [title,desc]=stages[stage];
  const ids=passengerIds();
  const count=ids.length;
  document.getElementById('stageLabel').textContent=`STAGE ${stage+1} / ${stages.length}`;
  document.getElementById('stageTitle').textContent=title;
  document.getElementById('stageDesc').textContent=desc;
  const nextStage=stages[stage+1];
  const nextStation=document.getElementById('nextStation');
  const isLastStage=stage===stages.length-1;
  nextStation.classList.toggle('goal-station',isLastStage);
  nextStation.textContent=nextStage?`次：${nextStage[0]}`:'次：企救丘駅（終点）';
  drawStationView();
  document.getElementById('totalScore').textContent=total;
  document.getElementById('progress').innerHTML=stages.map((_,i)=>`<i class="pip ${i<stage?'done':''} ${i===stage?'current':''}"></i>`).join('');

  const grid=document.getElementById('seatGrid');
  grid.innerHTML='<div class="window-strip" style="grid-column:2/4;grid-row:1" aria-label="窓"></div><div class="window-strip" style="grid-column:5/8;grid-row:1" aria-label="窓"></div><div class="window-strip" style="grid-column:9/11;grid-row:1" aria-label="窓"></div><div class="window-strip" style="grid-column:2/4;grid-row:5" aria-label="窓"></div><div class="window-strip" style="grid-column:5/8;grid-row:5" aria-label="窓"></div><div class="window-strip" style="grid-column:9/11;grid-row:5" aria-label="窓"></div><div class="aisle-row" style="grid-column:1/11;grid-row:3"><div class="strap-spots" id="strapSpots"></div></div><div class="coupler-gap" style="grid-column:1;grid-row:1/6" title="連結部">連結部</div>';
  const seatColumns=[2,3,5,6,7,9,10];

  for(const slot of slotData.filter(s=>s.type==='seat')){
    let i=slot.id,el=document.createElement('div');
    let lockedWho=Object.keys(lockedAssigned).find(k=>lockedAssigned[k]===i);
    let currentWho=Object.keys(assigned).find(k=>assigned[k]===i);
    let who=lockedWho!==undefined?lockedWho:currentWho;
    let isLocked=lockedWho!==undefined;
    let bank=Math.floor(i/7),pos=i%7;
    el.className='seat '+(bank===0?'top-bank':'bottom-bank')+(pos===0?' coupler-seat':pos===6?' wall-seat':pos===3?' middle-seat':' door-end-seat')+([0,2,5].includes(pos)?' group-start':'')+([1,4,6].includes(pos)?' group-end':'')+(who!==undefined?' occupied':'')+(isLocked?' locked':'')+(selected!==null&&assigned[selected]===i?' selected':'');
    el.style.gridColumn=String(seatColumns[pos]);
    el.style.gridRow=String(bank===0?2:4);
    el.innerHTML=`${who!==undefined?`<span class="avatar">${portrait(Number(who))}</span>`:''}<span class="num">${i+1}</span>`;
    el.onclick=()=>seatClick(i);
    grid.appendChild(el);
  }

  for(let bank=0;bank<2;bank++){
    for(const col of [4,8]){
      let door=document.createElement('div');
      door.className='car-door';
      door.style.gridColumn=String(col);
      door.style.gridRow=String(bank===0?2:4);
      door.innerHTML='<span>ドア</span>';
      grid.appendChild(door);
    }
  }

  let strapSpots=document.getElementById('strapSpots');
  for(const slot of slotData.filter(s=>s.type==='strap')){
    let spotId=slot.id;
    let lockedWho=Object.keys(lockedAssigned).find(k=>lockedAssigned[k]===spotId);
    let currentWho=Object.keys(assigned).find(k=>assigned[k]===spotId);
    let who=lockedWho!==undefined?lockedWho:currentWho;
    let isLocked=lockedWho!==undefined;
    let spot=document.createElement('div');
    spot.className='strap-spot'+(who!==undefined?' occupied':'')+(isLocked?' locked':'')+(selected!==null&&assigned[selected]===spotId?' selected':'');
    spot.innerHTML=`<i class="strap-cord"></i><i class="strap-handle"></i>${who!==undefined?`<span class="standing-avatar">${portrait(Number(who))}</span>`:'<span class="standing-label">立</span>'}`;
    spot.title=isLocked?'前の駅から乗車中':'吊り革につかまって立つ';
    spot.onclick=()=>seatClick(spotId);
    strapSpots.appendChild(spot);
  }

  document.getElementById('passengers').innerHTML=ids.map(id=>{
    const wish=preferenceFor(id).text;
    const wishLength=Array.from(wish).length;
    const wishSize=wishLength>34?'wish-long':wishLength>22?'wish-medium':'wish-short';
    return `<div class="person ${selected===id?'active':''} ${assigned[id]!==undefined?'done':''}" data-id="${id}"><div class="person-head"><span class="face">${portrait(id)}</span><span class="pname">${names[id]}</span></div><div class="wish ${wishSize}">${wish}</div></div>`;
  }).join('');
  document.querySelectorAll('.person').forEach(p=>p.onclick=()=>{let id=Number(p.dataset.id);selected=selected===id?null:id;render()});
  document.getElementById('next').disabled=Object.keys(assigned).length<count;
  const lockedCount=Object.keys(lockedAssigned).length;
  document.getElementById('toast').textContent=Object.keys(assigned).length===count?'配置OK！採点しよう':(lockedCount>0?`乗車中 ${lockedCount}人`:'');
  updateTutorial();
  updateNextStationWarning();
}

function seatClick(i){
  const isLocked=Object.values(lockedAssigned).includes(i);
  if(isLocked){
    document.getElementById('toast').textContent='前の駅から乗っているお客さんが座っているよ。';
    return;
  }
  const occupant=Object.keys(assigned).find(id=>assigned[id]===i);
  if(selected===null){
    if(occupant!==undefined){
      selected=Number(occupant);
      render();
      return;
    }
    document.getElementById('toast').textContent='乗客を選んでね。';
    return;
  }
  if(occupant!==undefined){
    if(Number(occupant)===selected){
      selected=null;
      render();
      return;
    }
    document.getElementById('toast').textContent=`${names[occupant]}さんが使用中だよ。空いている場所を選んでね。`;
    return;
  }
  const previousSlot=assigned[selected];
  if(previousSlot!==undefined)delete assigned[selected];
  assigned[selected]=i;
  selected=null;
  render();
}

function singleConditionMet(type,slot,id){
  if(!slot)return false;
  const allOccupied={...lockedAssigned,...assigned};
  switch(type){
    case 'stand_strap':return slot.type==='strap';
    case 'near_driver':return slot.isNearDriver;
    case 'side_north':return slot.type==='seat'&&slot.side==='north';
    case 'side_south':return slot.type==='seat'&&slot.side==='south';
    case 'coupler':return slot.type==='seat'&&slot.id%7===0;
    case 'door_end':return slot.type==='seat'&&[1,2,4,5].includes(slot.id%7);
    case 'middle':return slot.type==='seat'&&slot.id%7===3;
    case 'quiet':return slot.type==='seat'&&!Object.entries(allOccupied).some(([otherId,otherSlot])=>Number(otherId)!==id&&areNeighbors(slot.id,otherSlot));
    case 'friend':return areNeighbors(slot.id,assigned[friendOf[id]]);
  }
  return false;
}

function preferenceMet(pref,slot,id){
  if(!slot)return false;
  return pref.types.every(type=>singleConditionMet(type,slot,id));
}

function score(){
  let ids=passengerIds(),outcomes=ids.map(id=>{const pref=preferenceFor(id),slot=slotById[assigned[id]],met=preferenceMet(pref,slot,id);return {id,pref,met}}),satisfied=outcomes.filter(x=>x.met).length;
  let points=Math.round(100*satisfied/ids.length);stageScores[stage]=points;total=stageScores.reduce((sum,value)=>sum+(value||0),0);
  document.getElementById('resultStars').textContent=points===100?'★★★':points>=60?'★★☆':'★☆☆';
  document.getElementById('resultTitle').textContent=points===100?'100%達成！完璧な案内！':points>=60?'いい感じの旅！':'次はもっといい旅に';
  document.getElementById('resultText').innerHTML=`満足度 <b>${points}%</b><br>希望達成 ${satisfied} / ${ids.length}人`;
  if(stage===0){document.getElementById('resultText').innerHTML+='<span class="carryover-note">配置した人は次の駅まで乗車</span>';}
  document.getElementById('resultFeedback').innerHTML=outcomes.map(({id,pref,met})=>`<div class="feedback-row ${met?'feedback-ok':'feedback-miss'}"><b>${met?'✓ 達成':'・未達'} ${names[id]}</b><span class="feedback-pref">：${pref.text}</span></div>`).join('');
  document.getElementById('resultIcon').textContent=points===100?'':'';
  document.getElementById('resultNext').textContent='つぎの駅へ →';
  document.getElementById('result').classList.add('show');
}

function showFinalSummary(){
  const average=Math.round(total/stages.length);
  const stars=average===100?'★★★':average>=60?'★★☆':'★☆☆';
  document.getElementById('finalTotalScore').textContent=`${total.toLocaleString('ja-JP')} / ${(stages.length*100).toLocaleString('ja-JP')} pt`;
  document.getElementById('finalAverage').textContent=average+'%';
  document.getElementById('finalStars').textContent=stars;
  document.getElementById('finalStageResults').innerHTML=stages.map(([station],i)=>{
    const points=stageScores[i]||0;
    const stationStars=points===100?'★★★':points>=60?'★★☆':'★☆☆';
    return `<div class="final-stage-row"><span>${String(i+1).padStart(2,'0')}　${station}</span><span class="final-stage-rating"><span>${stationStars}</span><b>${points} pt</b></span></div>`;
  }).join('');
  const finalResult=document.getElementById('finalResult');
  finalResult.classList.add('show');
  finalResult.setAttribute('aria-hidden','false');
  document.body.classList.add('final-result-open');
  document.getElementById('playAgain').focus({preventScroll:true});
}

document.getElementById('next').onclick=score;
document.getElementById('reset').onclick=()=>{assigned={};selected=null;render()};
function startJourney(){
  if(isTraveling||reachedGoal)return;
  const fromIndex=Math.max(0,Math.min(11,stage));
  const toIndex=Math.max(0,Math.min(11,stage+1));
  const from=stages[stage][0].replace(/駅$/,'');
  const to=stages[stage+1]?stages[stage+1][0].replace(/駅$/,''):'企救丘';
  isTraveling=true;
  tutorialDismissed=true;
  updateTutorial();
  document.getElementById('result').classList.remove('show');
  document.body.classList.add('is-traveling');
  document.querySelector('.scene').classList.add('is-running');
  document.querySelector('.car-shell').classList.add('is-running');
  document.querySelector('.car').classList.add('is-running');
  document.getElementById('routeStatus').textContent=from+' ➔ '+to+' 走行中…';
  document.getElementById('routeStatus').hidden=false;
  document.getElementById('platformScene').hidden=true;
  const track=document.getElementById('landscapeTrack');
  track.innerHTML=landscapeSvg(fromIndex)+landscapeSvg(toIndex);
  track.classList.remove('moving');
  void track.offsetWidth;
  track.classList.add('moving');
  window.setTimeout(()=>{
    isTraveling=false;
    document.body.classList.remove('is-traveling');
    document.querySelector('.scene').classList.remove('is-running');
    document.querySelector('.car-shell').classList.remove('is-running');
    document.querySelector('.car').classList.remove('is-running');
    if(stage<stages.length-1){
      lockedAssigned={...assigned};
      stage++;
      assigned={};
      selected=null;
      render();
      return;
    }
    reachedGoal=true;
    lockedAssigned={};
    assigned={};
    selected=null;
    track.classList.remove('moving');
    track.innerHTML=landscapeSvg(toIndex)+landscapeSvg(toIndex);
    document.getElementById('outsideStation').textContent='企救丘駅';
    document.getElementById('platformScene').hidden=false;
    document.getElementById('routeStatus').hidden=true;
    document.getElementById('stageLabel').textContent='GOAL / 終点';
    document.getElementById('stageTitle').textContent='企救丘駅';
    document.getElementById('stageDesc').textContent='12ステージ完走！おつかれさまでした。';
    document.getElementById('nextStation').textContent='🏁 ゴール！';
    document.getElementById('nextStation').classList.add('goal-station');
    document.getElementById('progress').innerHTML=stages.map(()=>'<i class="pip done"></i>').join('');
    showFinalSummary();
  },3000);
}

document.getElementById('resultNext').onclick=()=>{
  if(isTraveling)return;
  startJourney();
};

document.getElementById('playAgain').onclick=()=>{
  document.getElementById('finalResult').classList.remove('show');
  document.getElementById('finalResult').setAttribute('aria-hidden','true');
  document.body.classList.remove('final-result-open');
  document.getElementById('result').classList.remove('show');
  stage=0;total=0;stageScores=[];reachedGoal=false;lockedAssigned={};tutorialDismissed=false;tutorialCurrentStep=null;tutorialCurrentTarget=null;
  assigned={};selected=null;drawnStationStage=-1;render();
};

function openHowto(){
  document.getElementById('howtoOverlay').hidden=false;
}
function closeHowto(){
  document.getElementById('howtoOverlay').hidden=true;
  if(stage===0)tutorialDismissed=true;
  updateTutorial();
}
function continueHowto(){
  document.getElementById('howtoOverlay').hidden=true;
  if(stage===0){
    tutorialDismissed=false;
    tutorialCurrentStep=null;
    tutorialCurrentTarget=null;
  }
  if(window.matchMedia('(orientation:landscape) and (max-height:600px) and (max-width:1100px)').matches){
    document.querySelector('.game').scrollIntoView({block:'start',behavior:'smooth'});
  }
  updateTutorial();
}
document.getElementById('howtoTrigger').onclick=openHowto;
document.getElementById('howtoClose').onclick=closeHowto;
document.getElementById('howtoStart').onclick=continueHowto;

render();
openHowto();


document.getElementById('warningToggle').onclick=()=>{
  forecastHiddenStage=-1;
  updateNextStationWarning();
};
document.getElementById('warningClose').onclick=()=>{
  forecastHiddenStage=stage;
  updateNextStationWarning();
};
