"use strict";
(() => {
  const $=id=>document.getElementById(id);
  const canvas=$("field"),c=canvas.getContext("2d",{alpha:false});
  const TAU=2*Math.PI,rand=(a,b)=>a+Math.random()*(b-a);
  const fmt=n=>n.toLocaleString("ja-JP");
  const stroke=new Blade.Stroke();
  let w,h,dpr,size,bg,mode="home",returnTo,dragging=false,ptr=null;
  let left,score,count,bestChain,combo,expiry,spawn,wave,freeze,shake;
  let enemies=[],fragments=[],sparks=[],labels=[],trail=[],fanfare=[];
  let audio,noise,music,clock=0,lastFrame=performance.now();
  const touch=matchMedia("(pointer: coarse)").matches;
  const saved=key=>{try{return localStorage.getItem("kamiyo."+key)}catch{return null}};
  function save(key,val){try{localStorage.setItem("kamiyo."+key,val)}catch{}}
  let best=Number(saved("best"))||0,drag=saved("mode")==="drag",sound=saved("sound")!=="off";
  $("sense").value=saved("level")||5;
  let musicOn=saved("music")!=="off";
  $("volume").value=saved("volume")??55;
  function syncMusic(){
    if(mode==="play"&&left>0&&musicOn&&sound&&audio&&Number($("volume").value)>0){
      music??=new Music.Player(audio);
      music.play(Number($("volume").value)/100,left);
    }else music?.stop(mode==="result"||mode==="home");
  }
  function clearInput(){stroke.reset();trail=[];dragging=false;ptr=null}
  function resize(){
    const oldW=w,oldH=h;
    w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,2);
    size=Math.min(w*.11,h*.079);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    c.setTransform(dpr,0,0,dpr,0,0);bg=Art.sky(w,h,dpr);
    for(const e of enemies){
      e.x*=w/oldW;e.y*=h/oldH;e.r=e.scale*size;e.vx*=w/oldW;e.vy*=h/oldH;e.gravity*=h/oldH;
    }
    clearInput();
  }
  function unlock(){
    if(!sound || !window.AudioContext)return;
    if(!audio){
      audio=new AudioContext();
      noise=audio.createBuffer(1,Math.floor(audio.sampleRate*.25),audio.sampleRate);
      const data=noise.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=rand(-1,1);
    }
    if(audio.state==="suspended")audio.resume();
  }
  function tone(hz,duration,vol,delay=0,end=hz){
    if(!sound||!audio)return;
    const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+delay;
    o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
    g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(vol,t+.007);
    g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(g).connect(audio.destination);o.start(t);o.stop(t+duration);
    return o;
  }
  let lastImpact=-1;
  function sliceSound(){
    if(!sound||!audio)return;
    const simultaneous=audio.currentTime-lastImpact<.034;
    lastImpact=audio.currentTime;
    music?.duck();
    const o=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain(),t=audio.currentTime;
    o.buffer=noise;f.type="bandpass";f.frequency.setValueAtTime(7400,t);
    f.frequency.exponentialRampToValueAtTime(480,t+.145);
    g.gain.setValueAtTime(simultaneous?.085:.28,t);g.gain.exponentialRampToValueAtTime(.0001,t+.17);
    o.connect(f).connect(g).connect(audio.destination);o.start();
    const note=[392,440,523,587,659,784,880,1046,1175,1318][Math.min(combo,10)-1];
    if(!simultaneous)tone(168,.16,.22,0,48);
    tone(note,.4,simultaneous?.06:.12,.018);tone(note*2.01,.21,simultaneous?.018:.05,.018);
  }
  function updatePrefs(){
    $("swing").setAttribute("aria-pressed",!drag);$("drag").setAttribute("aria-pressed",drag);
    $("explain").textContent=drag?"左ボタンを押したまま動かすと、ゆっくりでも斬れます。":"クリック不要。マウスを素早く振ると斬れます。ゆっくり動かして狙いを定めましょう。";
    $("hint").textContent=drag?"左ドラッグで斬る":"マウスを振って斬る";
    if(touch){
      $("hint").textContent="指でなぞって斬る";
      $("explain").textContent="画面に触れたまま指を滑らせて、狐面を斬りましょう。";
    }
    $("reminder").textContent=$("hint").textContent;
    $("music").setAttribute("aria-pressed",musicOn);
    $("music").textContent=musicOn?"オン":"オフ";
    $("volumeText").textContent=$("volume").value+"%";
    $("muted").hidden=sound;
    $("level").textContent=drag?"速度判定なし":$("sense").value+" / 9";
    $("sense").disabled=drag;
    $("sound").title=sound?"音を消す":"音を出す";
    $("sound").querySelector("use").setAttribute("href",sound?"#vol":"#mute");
    $("best").textContent=fmt(best);
  }
  function show(next){
    if(mode==="result")for(const note of fanfare.splice(0))note?.stop();
    mode=next;clearInput();document.activeElement.blur();
    document.body.classList.toggle("play",mode==="play");
    for(const id of ["home","foot"])$(id).hidden=mode!=="home";
    for(const id of ["hud","stop"])$(id).hidden=mode!=="play";
    for(const id of ["config","breakPanel","result"])$(id).hidden=mode!==id;
    $("veil").hidden=["home","play"].includes(mode);
    if(mode==="play")unlock();
    syncMusic();
    lastFrame=performance.now();updatePrefs();
  }
  function begin(event){
    left=60;score=count=combo=bestChain=expiry=wave=spawn=freeze=shake=0;
    lastImpact=-1;
    enemies=[];fragments=[];sparks=[];labels=[];show("play");
    if(event?.detail && !drag && !touch)move(event);
    tone(147,.43,.11);tone(293,.32,.06,.06);
    hud();
  }
  function end(){
    $("record").textContent=score>best?"最高得点を更新":"獲得得点";
    best=Math.max(best,score);save("best",best);
    $("points").textContent=fmt(score);
    $("stats").textContent="斬った数 "+count+" 体　 最大 "+bestChain+" 連斬";
    show("result");fanfare=[392,523,587,784].map((n,i)=>tone(n,.75,.12,i*.105));
  }
  function pause(){if(mode==="play")show("breakPanel")}
  function options(){returnTo=mode==="play"?"breakPanel":mode;show("config")}
  $("start").onclick=$("retry").onclick=begin;
  $("stop").onclick=pause;
  $("resume").onclick=()=>show("play");
  $("options").onclick=$("guide").onclick=options;
  $("close").onclick=()=>show(returnTo);
  for(const b of document.querySelectorAll(".back"))b.onclick=()=>show("home");
  for(const id of ["drag","swing"]) $(id).onclick=()=>{drag=id==="drag";save("mode",id);updatePrefs()};
  $("sense").oninput=()=>{save("level",$("sense").value);updatePrefs()};
  $("music").onclick=()=>{musicOn=!musicOn;save("music",musicOn?"on":"off");updatePrefs();syncMusic()};
  $("volume").oninput=()=>{save("volume",$("volume").value);updatePrefs();syncMusic()};
  $("sound").onclick=()=>{sound=!sound;save("sound",sound?"on":"off");updatePrefs();unlock();syncMusic();tone(587,.28,.1);$("sound").blur()};
  $("full").onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{$("full").hidden=true}
    $("full").blur();
  };
  window.addEventListener("blur",pause);
  window.addEventListener("pagehide",pause);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)pause()});
  window.addEventListener("resize",resize);
  window.addEventListener("keydown",e=>{
    if(e.repeat)return;
    if(e.key==="Escape"){
      if(mode==="config")show(returnTo);
      else if(mode==="breakPanel")show("play");
      else pause();
    }
    if(e.code==="Space" && !e.target.closest("button,input")){
      e.preventDefault();
      if(mode==="home"||mode==="result")begin();
      else if(mode==="breakPanel")show("play");
      else pause();
    }
  });
  function group(){
    // Every sixth flock lines up for a single stroke across the sky.
    const rush=wave%6===5;
    const routes=["launch","right","drop","left","launch","launch"];
    let route=routes[wave%6];
    if(Math.floor(wave/6)%2){
      if(route==="right")route="left";
      else if(route==="left")route="right";
    }
    const n=rush?7:wave===0?3:Math.min(6,2+Math.floor(rand(0,2.8))+Math.floor((60-left)/22));
    const spread=rush?w*.128:Math.min(size*2.45,w*.77/(n-1));
    const cx=wave===0||rush?w/2:rand(.16,.84)*(w-spread*(n-1))+spread*(n-1)/2;
    const peak=wave===0?.41:rush?.36:rand(.29,.55),flight=wave===0?1.18:rush?1.32:rand(1.01,1.28);
    const slope=wave===0||rush?0:rand(-.042,.042);
    if(rush){tone(392,.55,.09);tone(784,.55,.1,.14)}
    for(let i=0;i<n;i++){
      const j=i-(n-1)/2,scale=rush?Math.min(1,w*.056/size):Math.min(rand(.8,1.11),spread*.53/size),r=size*scale;
      const y=h+size*1.3,top=h*(peak+j*slope);
      const gravity=2*(y-top)/flight**2;
      const e={route,x:cx+spread*j,y,r,scale,k:rush?(i===3?2:1):wave%3===2&&i===1?2:(wave+i)%2,
        a:rand(-.4,.4),spin:rand(-.65,.65),vx:(w/2-cx)*.31+(rush?0:j*rand(-8,8)),vy:-gravity*flight,gravity};
      if(route==="drop"){
        e.y=-r*1.35-i*size*.42;
        e.vx=0;e.vy=h*.28;e.gravity=h*.42;
      }else if(route!=="launch"){
        const dir=route==="right"?1:-1;
        const gap=Math.min(h*.59/(n-1),size*2.15);
        e.scale=Math.min(scale,gap*.49/size);e.r=e.scale*size;
        e.x=(dir===1?0:w)-dir*(size*1.35+i*w*.055);
        e.y=h*.54+j*gap;
        e.vx=dir*(w+size*2.7)/(flight*1.85);
        e.vy=-h*.14;e.gravity=h*.14/flight;
      }
      enemies.push(e);
    }
    spawn=wave===0?1.48:rand(.96,1.27)-.005*(60-left);wave++;
  }
  function cut(e,hit){
    e.dead=true;count++;combo++;bestChain=Math.max(combo,bestChain);expiry=1.25;
    const amount=(e.k===2?300:100)*Math.min(10,combo);score+=amount;
    const a=hit.angle+e.a,nx=-Math.sin(a),ny=Math.cos(a);
    const x=e.x+nx*hit.offset*e.r/100,y=e.y+ny*hit.offset*e.r/100;
    for(const side of [-1,1]){
      const speed=rand(2,3)*size;
      fragments.push({...e,...hit,side,vx:e.vx*.4+nx*speed*side,vy:e.vy*.14+ny*speed*side-size*1.7,spin:side*rand(.7,2.4),life:.68});
    }
    for(let i=0;i<21;i++){
      const dir=a+rand(-1.7,1.7)+(i%2?Math.PI:0),v=rand(1.6,8)*size;
      sparks.push({x,y,vx:Math.cos(dir)*v,vy:Math.sin(dir)*v,life:rand(.21,.64),a:dir,
        color:i%3?Art.colors[e.k]:"#fff8bb",r:rand(.025,.105)*size,streak:i<11});
    }
    labels.push({x,y,amount,life:.66,a});
    freeze=.039;shake=Math.min(6,1.2+combo*.42);
    sliceSound();hud();
  }
  function move(event){
    const p={x:event.clientX,y:event.clientY,t:event.timeStamp};
    ptr=p;
    const held=dragging && ((event.buttons&1)||event.pointerType==="touch");
    if(drag&&!held){stroke.reset();return}
    const segments=stroke.move(p,Number($("sense").value),drag||event.pointerType==="touch");
    for(const [from,to] of segments){
      if(!trail.length||trail.at(-1).p!==from)trail.push({p:from,birth:clock,start:true});
      trail.push({p:to,birth:clock});
      const hits=[];
      for(const e of enemies){
        if(e.dead||e.y-e.r*1.45>=h||e.y+e.r*1.45<=0||e.x+e.r*1.45<=0||e.x-e.r*1.45>=w)continue;
        const hit=Blade.intersect(from,to,e);
        if(hit)hits.push({e,hit});
      }
      hits.sort((a,b)=>a.hit.t-b.hit.t);
      for(const {e,hit} of hits)cut(e,hit);
    }
  }
  canvas.onpointerdown=e=>{
    if(mode!=="play"||e.button!==0||!e.isPrimary)return;
    dragging=true;stroke.reset();move(e);
  };
  canvas.onpointermove=e=>{
    if(mode!=="play"||!e.isPrimary)return;
    const batch=e.getCoalescedEvents?.();
    if(batch?.length)for(const ev of batch)move(ev);else move(e);
  };
  canvas.onpointerup=e=>{
    if(!e.isPrimary)return;
    dragging=false;
    if(drag||e.pointerType==="touch")stroke.reset();
    if(e.pointerType==="touch")ptr=null;
  };
  canvas.onpointerleave=canvas.onpointercancel=e=>{
    if(!e.isPrimary)return;
    if(e.pointerType==="touch" && e.type==="pointerleave"){
      stroke.reset();ptr=null;dragging=false;
    }else clearInput();
  };
  function hud(){
    $("score").textContent=fmt(score);$("time").textContent=Math.ceil(left);
    const remaining=left===0?enemies.filter(e=>!e.dead).length:0;
    $("remaining").textContent=remaining?"　残り "+remaining+" 体":"";
    $("timePanel").style.color=left<10?"#ff744d":"";
    $("bar").style.transform="scaleX("+left/60+")";
    $("chain").textContent=combo>1?combo+" 連斬　×"+Math.min(10,combo):"";
    $("chain").style.opacity=Math.min(1,expiry*4);
  }
  // Flocks are created outside the canvas, with staggered entry times.
  // At the bell keep only masks that have already appeared in the last frame.
  function onScreen(e){
    const cos=Math.cos(e.a)*e.r/100,sin=Math.sin(e.a)*e.r/100;
    return Blade.outline.some(([u,v])=>{
      const x=e.x+u*cos-v*sin,y=e.y+u*sin+v*cos;
      return x>=0&&x<=w&&y>=0&&y<=h;
    });
  }
  function tick(dt){
    if(left>0){
      left=Math.max(0,left-dt);
      if(left===0){
        spawn=Infinity;
        enemies=enemies.filter(e=>!e.dead&&onScreen(e));
        music?.stop(true);
      }
    }
    if((expiry-=dt)<=0)combo=0;
    freeze-=dt;shake=Math.max(0,shake-32*dt);
    const step=freeze>0?dt*.12:dt;
    if(left>0){
      spawn-=step;
      if(spawn<=0)group();
    }
    for(const e of enemies){
      e.x+=e.vx*step;e.y+=e.vy*step;e.vy+=e.gravity*step;e.a+=e.spin*step;
    }
    enemies=enemies.filter(e=>{
      if(e.dead)return false;
      if(e.route==="right")return e.x<w+e.r*1.6;
      if(e.route==="left")return e.x>-e.r*1.6;
      return e.vy<0||e.y<h+Math.max(size*1.5,e.r*1.45);
    });
    for(const f of [...fragments,...sparks]){
      f.life-=step;f.x+=f.vx*step;f.y+=f.vy*step;f.vy+=h*step*(f.side?1.56:.73);
      f.a+=step*(f.spin||4);
    }
    for(const l of labels)l.life-=dt;
    labels=labels.filter(l=>l.life>0);fragments=fragments.filter(f=>f.life>0);sparks=sparks.filter(f=>f.life>0);
    trail=trail.filter(t=>clock-t.birth<.164);
    hud();
    if(left===0&&!enemies.length&&!fragments.length&&!sparks.length&&!labels.length)end();
  }

  function blade(){
    c.save();c.globalCompositeOperation="lighter";c.lineCap=c.lineJoin="round";
    for(let i=1;i<trail.length;i++){
      const b=trail[i],a=trail[i-1];if(b.start)continue;
      const life=1-(clock-b.birth)/.164;
      const p=a.p,q=b.p;
      const prev=trail[i-2]?.p;
      const start=a.start||!prev?p:{x:(prev.x+p.x)/2,y:(prev.y+p.y)/2};
      const next=trail[i+1];
      const end=next&&!next.start?{x:(p.x+q.x)/2,y:(p.y+q.y)/2}:q;
      c.beginPath();c.moveTo(start.x,start.y);c.quadraticCurveTo(p.x,p.y,end.x,end.y);
      for(const [width,color] of [[24,"#278cff32"],[11,"#5ceaff99"],[3.5,"#ffffef"]]){
        c.lineWidth=life*width;c.globalAlpha=life;
        c.strokeStyle=combo>=7?(width===24?"#ff502440":width===11?"#ffb62bbb":"#ffffea"):color;
        c.stroke();
      }
    }
    c.globalAlpha=1;
    if(ptr){
      Art.glow(c,ptr.x,ptr.y,17,"#70cbffbb");
      c.translate(ptr.x,ptr.y);c.rotate(Math.PI/4);
      c.strokeStyle="#ffefb8";c.lineWidth=1.6;c.strokeRect(-5,-5,10,10);
      c.fillStyle="white";c.fillRect(-1.5,-1.5,3,3);
    }
    c.restore();
  }
  function scene(){
    c.save();c.translate(rand(-shake,shake),rand(-shake,shake));
    for(const e of enemies)if(!e.dead)Art.mask(c,e,clock);
    for(const f of fragments){
      c.globalAlpha=Math.min(1,f.life*3.5);Art.mask(c,f,clock);
    }
    for(const p of sparks){
      c.globalAlpha=Math.min(1,p.life*5);c.fillStyle=p.color;
      if(p.streak){
        c.strokeStyle=p.color;c.lineWidth=p.r*.72;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-p.vx*.04,p.y-p.vy*.04);c.stroke();
      }else{
        c.save();c.translate(p.x,p.y);c.rotate(p.a);c.fillRect(-p.r,-p.r*.52,p.r*2,p.r);c.restore();
      }
    }
    c.restore();
    for(const l of labels){
      c.save();c.translate(l.x,l.y);
      if(l.life>.53){
        c.save();c.rotate(l.a);c.globalCompositeOperation="lighter";
        Art.glow(c,0,0,size,"#ffb655");
        Art.poly(c,"#fff3c4",[-size*2,0],[0,-4],[size*2,0],[0,4]);c.restore();
      }
      c.globalAlpha=Math.min(1,l.life*4);
      c.shadowColor="#291024";c.shadowBlur=5;c.textAlign="center";
      c.font="bold "+Math.max(18,size*.44)+"px Georgia";c.fillStyle="#ffe49a";
      const value="+"+fmt(l.amount),rise=-size*(.59+(.66-l.life)*1.6);
      c.strokeStyle="#201628";c.lineWidth=3;c.lineJoin="round";
      c.strokeText(value,0,rise);
      c.fillText(value,0,rise);c.restore();
    }
    blade();
  }
  const random=Art.rng(813);
  const motes=Array.from({length:75},()=>[random(),random(),random()]);
  function wind(){
    for(const [u,v,z] of motes){
      const x=((u+clock*(.009+z*.018))%1)*w,y=((v+clock*(.018+z*.035))%1)*h;
      c.save();c.translate(x,y+Math.sin(clock+u*23)*17);
      c.globalAlpha=(mode==="play"?.44:.86)*(.74+.25*Math.cos(clock*2+u*65));
      if(z>.69){
        c.rotate(u*39+clock*.94);c.scale(z*size/70,z*size/70);
        Art.poly(c,u>.46?"#ff5626":"#ffc050",[-10,-4],[1,-4],[10,2],[5,5],[-2,4]);
        Art.poly(c,"#9b2215",[-10,-4],[10,2],[5,5]);
      }else{
        Art.glow(c,0,0,8,"#ff852566");c.fillStyle="#ffe7a0";c.fillRect(-1,-1,z*3+1,z*3+1);
      }
      c.restore();
    }
  }
  function draw(now){
    const elapsed=Math.max(0,(now-lastFrame)/1000);
    // A queued animation frame may predate a synchronous audio warm-up.
    lastFrame=Math.max(now,lastFrame);clock+=elapsed;
    if(mode==="play"){
      if(elapsed>.6)pause();else tick(elapsed);
    }
    c.drawImage(bg,0,0,w,h);
    if(mode==="home"||(mode==="config"&&returnTo==="home"))Art.title(c,w,h,clock);
    else{
      c.fillStyle="#020e2290";c.fillRect(0,0,w,h);scene();
    }
    wind();requestAnimationFrame(draw);
  }
  resize();show("home");requestAnimationFrame(draw);
  if(sound&&musicOn)Music.prepare();
})();
