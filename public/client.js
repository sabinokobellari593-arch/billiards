(() => {
"use strict";
const $ = id => document.getElementById(id);
const canvas = $("table"), ctx = canvas.getContext("2d");
const W=1000,H=560, R=10, bounds={l:64,r:936,t:64,b:496};
const pockets=[[54,54],[500,47],[946,54],[54,506],[500,513],[946,506]];
const colors={1:"#f4c542",2:"#2878bd",3:"#c83d35",4:"#7443a8",5:"#e77d28",6:"#27885b",7:"#9c3038",8:"#17191b",9:"#f4c542",10:"#2878bd",11:"#c83d35",12:"#7443a8",13:"#e77d28",14:"#27885b",15:"#9c3038",0:"#f5f0e5"};
let socket=null, roomCode="", player=0, isHost=false, playerCount=0;
let balls=[], turn=1, groups={1:null,2:null}, winner=0, aiming=false, pointer={x:0,y:0}, power=0, simulating=false, raf=0;

function makeRack(){
  balls=[{n:0,x:280,y:280,vx:0,vy:0,alive:true}];
  const nums=[1,10,3,12,8,5,14,2,9,6,15,4,11,7,13];let k=0;
  for(let row=0;row<5;row++)for(let col=0;col<=row;col++){
    balls.push({n:nums[k++],x:690+row*17.4,y:280-row*10+col*20,vx:0,vy:0,alive:true});
  }
  turn=1;groups={1:null,2:null};winner=0;simulating=false;
}
function state(){return {balls,turn,groups,winner};}
function applyState(s){
  if(!s||!Array.isArray(s.balls)||s.balls.length!==16)return;
  balls=s.balls;turn=s.turn;groups=s.groups||{1:null,2:null};winner=s.winner||0;
  updateUI();draw();
}
function sendState(){if(isHost&&socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:"state",state:state()}));}
function connect(code){
  roomCode=code;
  const scheme=location.protocol==="https:"?"wss":"ws";
  socket=new WebSocket(`${scheme}://${location.host}`);
  $("net").textContent="CONNECTING";
  socket.onopen=()=>socket.send(JSON.stringify({type:"join",code}));
  socket.onmessage=e=>{
    let msg;try{msg=JSON.parse(e.data)}catch{return}
    if(msg.type==="joined"){
      player=msg.player;isHost=msg.host;$("roomCode").textContent=roomCode;
      $("lobby").classList.add("hidden");$("game").classList.remove("hidden");
      $("net").textContent="CONNECTED";$("netDot").style.background="#c7ed78";
      if(isHost){makeRack();sendState()}updateUI();draw();
    }else if(msg.type==="presence"){
      playerCount=msg.count;updateUI();
    }else if(msg.type==="state"&&!isHost){applyState(msg.state)}
    else if(msg.type==="shotRequest"&&isHost){
      if(playerCount===2&&turn===2&&!simulating&&!winner)shoot(msg.dx,msg.dy,msg.power);
    }else if(msg.type==="rematch"){
      makeRack();updateUI();draw();if(isHost)sendState();
    }else if(msg.type==="error"){
      $("lobbyMsg").textContent=msg.message;$("hint").textContent=msg.message;
    }
  };
  socket.onclose=()=>{$("net").textContent="DISCONNECTED";$("netDot").style.background="#c66";if(!$("game").classList.contains("hidden"))$("hint").textContent="Connection closed. Create a new room to play again."};
  socket.onerror=()=>{$("net").textContent="CONNECTION ERROR"};
}
function updateUI(){
  const name=g=>g?g.toUpperCase():"OPEN TABLE";
  $("type1").textContent=name(groups[1]);$("type2").textContent=playerCount<2?"NOT CONNECTED":name(groups[2]);
  $("turnText").textContent=winner?(winner===player?"YOU WIN!":"PLAYER "+winner+" WINS"):playerCount<2?"WAITING FOR OPPONENT":turn===player?"YOUR SHOT":"OPPONENT'S SHOT";
  $("player1").classList.toggle("active",turn===1);$("player2").classList.toggle("active",turn===2);
  $("hint").textContent=winner?"Match finished. The room creator can start a new match.":playerCount<2?"Share the room code and wait for your opponent.":"Aim from the cue ball, drag backwards to set power, then release.";
}
function draw(){
  ctx.clearRect(0,0,W,H);ctx.fillStyle="#3a2418";ctx.fillRect(0,0,W,H);
  ctx.fillStyle="#185039";ctx.fillRect(35,35,930,490);ctx.fillStyle="#17613f";ctx.fillRect(54,54,892,452);
  ctx.strokeStyle="#2d8056";ctx.lineWidth=3;ctx.strokeRect(64,64,872,432);
  for(const [x,y] of pockets){ctx.beginPath();ctx.arc(x,y,23,0,Math.PI*2);ctx.fillStyle="#070b09";ctx.fill();ctx.strokeStyle="#795437";ctx.lineWidth=4;ctx.stroke()}
  for(const b of balls){if(!b.alive)continue;
    ctx.beginPath();ctx.arc(b.x,b.y,R,0,Math.PI*2);ctx.fillStyle=colors[b.n];ctx.fill();ctx.strokeStyle="#ffffff66";ctx.lineWidth=1.2;ctx.stroke();
    if(b.n>8){ctx.beginPath();ctx.arc(b.x,b.y,7.1,0,Math.PI*2);ctx.fillStyle="#f5f0e5";ctx.fill()}
    if(b.n!==0){ctx.beginPath();ctx.arc(b.x,b.y,5.3,0,Math.PI*2);ctx.fillStyle=b.n>8?colors[b.n]:"#202020";ctx.fill();ctx.fillStyle="#fff";ctx.font="bold 7px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(b.n,b.x,b.y+.4)}
  }
  if(aiming&&turn===player&&!winner){const b=balls[0],dx=b.x-pointer.x,dy=b.y-pointer.y,len=Math.hypot(dx,dy)||1;
    ctx.setLineDash([7,8]);ctx.strokeStyle="#f3efdbbb";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x+dx/len*190,b.y+dy/len*190);ctx.stroke();ctx.setLineDash([]);
    ctx.strokeStyle="#c7ed78";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x+dx/len*(30+power*2),b.y+dy/len*(30+power*2));ctx.stroke();
  }
}
function canvasPoint(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}}
canvas.addEventListener("pointerdown",e=>{
  if(playerCount!==2||turn!==player||simulating||winner)return;
  const cue=balls[0];if(!cue?.alive)return;
  aiming=true;pointer=canvasPoint(e);power=0;canvas.setPointerCapture(e.pointerId);draw();
});
canvas.addEventListener("pointermove",e=>{
  if(!aiming)return;pointer=canvasPoint(e);const cue=balls[0];
  power=Math.min(100,Math.hypot(pointer.x-cue.x,pointer.y-cue.y)*.42);
  $("powerFill").style.width=power+"%";draw();
});
canvas.addEventListener("pointerup",e=>{
  if(!aiming)return;aiming=false;const cue=balls[0],p=canvasPoint(e);
  const dx=cue.x-p.x,dy=cue.y-p.y,len=Math.hypot(dx,dy)||1;
  if(power>3&&cue.alive){
    if(isHost)shoot(dx/len,dy/len,power);
    else if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:"shotRequest",dx:dx/len,dy:dy/len,power}));
  }
  power=0;$("powerFill").style.width="0%";draw();
});
canvas.addEventListener("pointercancel",()=>{aiming=false;power=0;$("powerFill").style.width="0%";draw()});

function shoot(dx,dy,p){
  if(!isHost||simulating||winner||turn<1||turn>2)return;
  const cue=balls[0];cue.vx=dx*Math.min(10.5,p*.105);cue.vy=dy*Math.min(10.5,p*.105);
  simulating=true;animateShot();
}
function animateShot(){
  let frame=0, potted=[], scratch=false;
  function step(){
    frame++;let moving=false;
    for(const b of balls){
      if(!b.alive)continue;
      b.x+=b.vx;b.y+=b.vy;b.vx*=.987;b.vy*=.987;
      if(Math.hypot(b.vx,b.vy)<.055)b.vx=b.vy=0;else moving=true;
      let pocketed=false;
      for(const [px,py] of pockets)if(Math.hypot(b.x-px,b.y-py)<21){pocketed=true;break}
      if(pocketed){b.alive=false;potted.push(b.n);if(b.n===0)scratch=true;continue}
      if(b.x<bounds.l+R||b.x>bounds.r-R){b.vx*=-.91;b.x=Math.max(bounds.l+R,Math.min(bounds.r-R,b.x))}
      if(b.y<bounds.t+R||b.y>bounds.b-R){b.vy*=-.91;b.y=Math.max(bounds.t+R,Math.min(bounds.b-R,b.y))}
    }
    for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){
      const a=balls[i],b=balls[j];if(!a.alive||!b.alive)continue;
      let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),min=R*2;
      if(d>0&&d<min){const nx=dx/d,ny=dy/d,over=(min-d)/2;a.x-=nx*over;a.y-=ny*over;b.x+=nx*over;b.y+=ny*over;
        const rel=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;if(rel>0){a.vx-=rel*nx;a.vy-=rel*ny;b.vx+=rel*nx;b.vy+=rel*ny}moving=true}
    }
    if(frame%3===0){sendState();draw()}
    if(moving&&frame<900){raf=requestAnimationFrame(step)}
    else{simulating=false;completeShot(potted,scratch);sendState();draw()}
  }
  raf=requestAnimationFrame(step);
}
function completeShot(potted,scratch){
  const current=turn, other=3-current;
  const objectPots=potted.filter(n=>n>0&&n<16&&n!==8);
  if(!groups[1]&&objectPots.length){
    const first=objectPots[0],g=first<8?"solids":"stripes";
    groups[current]=g;groups[other]=g==="solids"?"stripes":"solids";
  }
  if(potted.includes(8)){
    const own=groups[current];
    const remaining=own?balls.some(b=>b.alive&&(own==="solids"?b.n>=1&&b.n<=7:b.n>=9&&b.n<=15)):true;
    winner=(!scratch&&own&&!remaining)?current:other;
  }else if(scratch){
    turn=other;const cue=balls[0];cue.alive=true;cue.x=280;cue.y=280;cue.vx=cue.vy=0;
  }else if(groups[current]){
    const ownPot=objectPots.some(n=>groups[current]==="solids"?n<=7:n>=9);
    if(!ownPot)turn=other;
  }else if(!objectPots.length)turn=other;
  updateUI();
}
$("create").onclick=()=>{
  const code=Math.random().toString(36).slice(2,8).toUpperCase();
  $("roomInput").value=code;connect(code);
};
$("join").onclick=()=>{
  const code=$("roomInput").value.trim().toUpperCase().replace(/[^A-Z0-9]/g,"");
  if(code.length!==6){$("lobbyMsg").textContent="Enter a six-character room code.";return}
  connect(code);
};
$("roomInput").addEventListener("input",()=>{$("roomInput").value=$("roomInput").value.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6)});
$("copy").onclick=async()=>{
  try{await navigator.clipboard.writeText(roomCode);$("copy").textContent="COPIED";setTimeout(()=>$("copy").textContent="COPY",1400)}
  catch{$("hint").textContent="Your room code is "+roomCode+" — copy it manually."}
};
$("rematch").onclick=()=>{
  if(!isHost){$("hint").textContent="Only the room creator can start a new match.";return}
  if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:"rematch"}));
  makeRack();updateUI();draw();sendState();
};
makeRack();draw();
})();
