// Original paper masks and landscape, drawn locally at display resolution.
const Art = (() => {
  const TAU=Math.PI*2;
  function path(c,points) {
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.closePath();
  }
  function poly(c,color,...pts){ path(c,pts);c.fillStyle=color;c.fill() }
  function fill(c,color,d){c.fillStyle=color;c.fill(new Path2D(d))}
  function line(c,color,w,d){c.lineWidth=w;c.strokeStyle=color;c.stroke(new Path2D(d))}
  function dot(c,x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill();
  }
  function glow(c,x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+"00");
    dot(c,x,y,r,g);
  }
  function gradient(c,y1,y2,...colors){
    const g=c.createLinearGradient(0,y1,0,y2);
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g;
  }
  function rng(seed) {
    return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
  }
  const colors=["#fe4830","#39ebee","#ffc340"];
  const masks=[];
  function makeMask(kind) {
    const sprite=document.createElement('canvas');
    sprite.width=sprite.height=780;
    const c=sprite.getContext("2d");
    c.translate(390,390); c.scale(3,3);
    const red=["#d72d23","#087e98","#dc7420"][kind],light=colors[kind];
    const dark="#15172e",gold="#f7b445",ink=["#791522","#123755","#842e1a"][kind];
    c.save();
    path(c,Blade.outline);c.clip();
    c.fillStyle=gradient(c,-100,95,"#fffbde","#fff8e9","#e1bb92");c.fillRect(-120,-120,240,240);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      poly(c,side===1?"#ce9878":"#fce9c2",[0,-59],[44,-72],[99,-105],[89,-23],[63,55],[0,94]);
      poly(c,side===1?"#f1d4b3":"#fffbea",[0,-59],[51,-43],[79,-10],[74,17],[39,56],[0,86]);
      poly(c,"#ab6a56aa",[39,56],[85,14],[54,62],[0,94]);
      poly(c,"#fff5d1",[0,87],[0,28],[20,59]);
      poly(c,"#e0b79d",[0,-59],[24,-55],[44,-72],[51,-43]);
      poly(c,ink,[93,-96],[81,-24],[45,-45]);
      poly(c,red,[90,-90],[65,-39],[45,-45]);
      poly(c,light,[90,-90],[48,-60],[38,-52],[49,-43]);
      poly(c,"#ffedb5",[82,-81],[59,-62],[50,-49],[63,-56]);
      poly(c,"#d9ac82",[79,-10],[69,-42],[93,-96]);
      poly(c,"#ffffffb0",[0,-59],[17,-52],[0,29]);
      // Painted brows, eyes and fine gold creases
      fill(c,red,"M12 -17 Q22 -47 50 -38 Q28 -33 25 -20 Q21 -13 12 -17");
      fill(c,red,"M16 15 Q32 -8 52 -9 L75 -27 L64 -7 Q37 -2 16 15");
      fill(c,dark,"M12 22 C30 -3 57 7 72 -14 Q64 18 41 21 Q27 23 12 22");
      fill(c,"#ffd46b","M22 18 Q39 9 58 7 Q44 21 22 18");
      poly(c,dark,[39,10],[43,8],[40,19]);
      fill(c,red,"M27 28 Q65 25 80 1 L71 23 L54 31 L70 28 L58 43 L29 57 L43 38 L23 41 L47 29Z");
      poly(c,light,[28,58],[51,45],[13,75]);
      poly(c,gold,[21,24],[53,21],[31,27]);
      line(c,ink,1.9,"M0 68 Q9 72 21 62");
      poly(c,red,[0,46],[10,42],[7,49],[0,56]);
      line(c,"#ffda80",1.5,"M3 -53 L25 -49 L43 -66 L92 -95");
      c.restore();
    }
    poly(c,red,[0,-54],[11,-35],[0,-12],[-11,-35]);
    poly(c,light,[0,-12],[7,-5],[0,22],[-7,-5]);
    poly(c,gold,[0,-45],[4,-34],[0,-24],[-4,-34]);
    poly(c,dark,[-11,54],[0,51],[11,54],[0,62]);
    line(c,dark,1.8,"M0 59V69");
    const random=rng(37);
    for(let i=0;i<6200;i++){
      c.fillStyle=i%2?"#56201213":"#ffffee2b";
      c.fillRect(random()*210-105,random()*210-105,random()*1.6,.45);
    }
    c.restore();
    path(c,Blade.outline);c.strokeStyle="#ffdc89";c.lineWidth=1.25;c.stroke();
    return sprite;
  }
  function ribbon(c,kind,t,side,length) {
    c.save(); c.scale(side,1); c.translate(66,27);
    const color=colors[kind],flip=Math.sin(t*2+side)*10;
    c.scale(length,1);
    const curve="M0 0 C44 11 34 "+(103+flip)+" 104 82 S190 "+(46+flip)+" 223 102 Q190 72 113 102 C32 134 23 39 0 16Z";
    fill(c,["#a4211d","#0a697e","#c65b21"][kind],curve);
    line(c,color,2,curve);
    fill(c,color,"M0 0 Q24 16 32 51 L13 35Z M105 82 Q176 46 211 87 Q180 64 131 94Z");
    line(c,"#ffc76c",1,"M8 14 C41 48 44 116 116 90");
    c.restore();
  }
  function mask(c,m,t,hero=false) {
    const k=m.k;
    if(!m.side)glow(c,m.x,m.y,m.r*1.8,colors[k]+"55");
    c.save();c.translate(m.x,m.y); c.rotate(m.a);c.scale(m.r/100,m.r/100);
    if(m.side){
      c.rotate(m.angle);c.beginPath();c.rect(-410,m.offset,820,420*m.side);c.clip();c.rotate(-m.angle);
    }
    for(const s of [-1,1]){
      if(hero || k===2)ribbon(c,k,t,s,hero?(s===1?1.2:.77):.55);
      c.save();c.scale(s,1);
      const sway=6*Math.sin(3*t+s);
      line(c,"#fdb536",2.8,"M69 25 Q82 38 77 57");
      c.translate(77,59);c.rotate(sway*.025);
      poly(c,colors[k],[-4,0],[-11,45],[-2,41],[0,27],[2,42],[9,38],[4,0]);
      line(c,"#ffd464",1,"M-1 7 L-6 39 M2 7 L5 34");
      dot(c,0,0,9,"#9b4624");dot(c,0,-1,8,"#f9ae34");dot(c,-2,-4,3,"#fffbbb");
      line(c,"#812d1c",2,"M-8 0 Q0 4 8 0 M0 2V7");c.restore();
    }
    masks[k]??=makeMask(k);
    c.drawImage(masks[k],-130,-130,260,260);
    if(m.side) {
      c.save();path(c,Blade.outline);c.clip();c.rotate(m.angle);
      c.fillStyle="#fff4a5";c.fillRect(-200,m.offset-3,400,6);c.restore();
    }
    c.restore();
  }

  function sky(w,h,dpr) {
    const bg=document.createElement('canvas');
    bg.width=w*dpr;bg.height=h*dpr;
    const c=bg.getContext("2d"),rand=rng(4782),portrait=w<=h;
    c.scale(dpr,dpr);
    c.fillStyle=gradient(c,0,h,"#040b21","#0c2448","#176178","#719894","#102035");
    c.fillRect(0,0,w,h);
    const x=w*(portrait?.65:.764),y=h*(portrait?.21:.328),r=Math.min(w*.25,h*.204);
    glow(c,x,y,r*2.7,"#ffbf6277");
    for(let i=0;i<750;i++){
      dot(c,rand()*w,rand()*h*.7,rand()**4*1.5+.3,rand()>.5?"#fff7d699":"#96e5ff77");
    }
    for(let i=0;i<3;i++){c.beginPath();c.arc(x,y,r*(1.055+i*.105),0,TAU);c.strokeStyle="#ffda8155";c.lineWidth=i===0?1.6:.7;c.stroke()}
    dot(c,x,y,r,gradient(c,y-r,y+r,"#fff9c0","#ffd073","#df813d"));
    c.save();c.clip();
    for(let i=0;i<800;i++){
      dot(c,x+(rand()-.5)*r*2,y+(rand()-.5)*r*2,r*rand()**4*.22,"#a6581a0b");
    }
    c.restore();
    c.scale(w/1440,h/900);
    // Long bands of gilded mist with rounded ends
    function cloud(x,y,s,alpha) {
      c.save();c.translate(x,y);c.scale(s,Math.abs(s));c.globalAlpha=alpha;
      const d="M0 0H180a7 7 0 0 0 0 -14h-34a5 5 0 0 1 0 -10h100a8 8 0 0 0 0 -16H123L350 -45a11 11 0 0 1 0 22h-29a5 5 0 0 0 0 10H490L300 -9a7 7 0 0 0 0 14h95L324 9H69Z";
      fill(c,"#20465a",d);line(c,"#edc383",1.5,d);
      line(c,"#ffe2a4",1,"M33 17H295 M230 -52H420 M360 -20H540");c.restore();
    }
    cloud(-216,167,1.3,.55);cloud(1642,240,-1.1,.85);cloud(611,280,.68,.48);cloud(1230,406,1.35,.8);cloud(-285,424,.9,.5);cloud(911,513,-.47,.42);
    for(let j=0;j<4;j++){
      c.beginPath();c.moveTo(0,900);
      for(let i=0;i<=1440;i+=4) {
        let height=578+j*47+48*Math.cos(i*.008+j*3)+21*Math.sin(i*.028+j)+rand()*11;
        c.lineTo(i,height+14*Math.sin(i*.054));
      }
      c.lineTo(1440,900);c.fillStyle=["#285667","#183d56","#122e49","#0b2037"][j];c.fill();
    }
    function roof(x,y,s,color,windows){
      c.save();c.translate(x,y);c.scale(s,s);
      c.fillStyle=color;c.fillRect(-64,0,128,64);
      if(windows)for(let i=-52;i<56;i+=12){
        c.fillStyle=rand()>.55?"#ffc46d":"#af5033";c.fillRect(i,12,6,21);
        c.fillStyle=color;c.fillRect(i,16,6,2);
      }
      fill(c,color,"M-110 -8 Q-50 0 0 -47 Q55 0 110 -8 L96 5 Q0 17 -96 5Z");
      line(c,"#5a8290",2,"M-110 -8 Q-50 0 0 -47 Q55 0 110 -8");
      line(c,"#c38048",1.6,"M-103 0 Q0 15 103 0");
      c.restore();
    }
    function pagoda(x,y,s) {
      c.save();c.translate(x,y);c.scale(s,s);
      line(c,"#07152b",4,"M0 -280V0");
      for(let i=0;i<9;i++)dot(c,0,-265+i*6,2+i*.75,"#091a32");
      for(let i=4;i>=0;i--)roof(0,-i*45,1-i*.086,"#091831",true);
      c.restore();
    }
    pagoda(807,701,.62);pagoda(1370,675,.88);
    for(let j=0;j<3;j++) for(let i=-20;i<1490;i+=100+j*60){
      roof(i,716+j*65-rand()*66,.8+j*.44,["#0c213a","#08152c","#050f21"][j],true);
      glow(c,i,731+j*65,45,"#ff782c30");
    }
    function lantern(x,y,s){
      c.save();c.translate(x,y);c.scale(s,s);glow(c,0,0,74,"#ff6b24aa");
      c.fillStyle="#220e17";c.fillRect(-9,-24,18,47);
      c.scale(1,1.28);dot(c,0,0,16,"#e3371a");glow(c,0,0,17,"#fff675");
      for(let j=-12;j<=12;j+=4)line(c,"#63161c88",.8,"M-14 "+j+"q14 3 28 0");c.restore();
    }
    // A close gate at the edge frames the roofline.
    c.save();c.translate(58,574);c.rotate(-.07);
    c.fillStyle="#521923";c.fillRect(37,15,35,385);
    c.fillStyle="#ad3524";c.fillRect(63,20,6,365);
    c.fillStyle="#6b2125";c.fillRect(-120,47,262,15);
    fill(c,"#8f2924","M-120 0H117L170 -12L151 17L-120 22Z");
    fill(c,"#081426","M-130 -11Q120 -6 185 -31L168 -8Q83 13 -120 4Z");
    line(c,"#b57644",2,"M-120 -11Q120 -6 185 -31");
    line(c,"#171228",2,"M124 60V102");lantern(124,118,1.5);c.restore();
    for(let i=0;i<10;i++)lantern(300+rand()*1140,730+rand()*90,rand()*.45+.23);
    c.fillStyle=gradient(c,650,900,"#02091c00","#030b1cf7");c.fillRect(0,650,1440,250);
    const shade=c.createLinearGradient(0,0,1350,0);
    shade.addColorStop(0,"#01081944");shade.addColorStop(.29,"#05142eaa");shade.addColorStop(.69,"#04153100");
    c.fillStyle=shade;c.fillRect(0,0,1440,900);
    for(let i=0;i<84000;i++){
      c.fillStyle=i%2?"#05031b13":"#fff5c512";
      c.fillRect(rand()*1440,rand()*900,rand()*2.4,.9);
    }
    return bg;
  }
  function title(c,w,h,t){
    const tall=w<=h,s=Math.min(h,w*.69),x=w*(tall?.5:.706),y=h*(tall?.242:.451)+Math.sin(t*1.9)*s*.011;
    c.save();c.translate(x,y);c.scale(s/900,s/900);
    c.rotate(-.21);
    for(let i=0;i<4;i++) {
      c.rotate(.03);
      line(c,i===0?"#fbd373":"#ffd47899",i===0?1.6:.8,"M-408 147 Q-17 231 444 -165");
    }
    c.restore();
    mask(c,{x:x+s*.243,y:y+s*.152+8*Math.sin(t*1.5),a:.35+.12*Math.sin(t),r:s*.075,k:1},t);
    mask(c,{x:x-s*.204,y:y-s*.234+9*Math.cos(t*1.7),a:-.44+.12*Math.sin(t),r:s*.065,k:2},t);
    mask(c,{x,y,a:.22+.043*Math.sin(t*1.27),r:s*.177,k:0},t,true);
    c.save();c.translate(x,y);c.scale(s/900,s/900);
    const d="M-394 214 Q123 123 436 -272 Q151 114 -394 214";
    c.shadowColor="#ff6b23";c.shadowBlur=15;fill(c,"#ff9421",d);
    c.shadowBlur=6;fill(c,"#fffce4","M-394 214 Q126 128 436 -272 Q139 121 -394 214");
    c.shadowBlur=0;line(c,"#ffd183",1.5,"M-248 200 Q158 87 348 -147");
    const rand=rng(45);
    c.globalCompositeOperation="lighter";
    for(let i=0;i<90;i++){
      const u=rand(),v=1-u,xx=-394*v*v+258*v*u+436*u*u,yy=214*v*v+245*v*u-272*u*u;
      const dy=(rand()-.5)*110+Math.sin(t+i)*9;
      const a=rand()**3*4+1;
      poly(c,"#ffad45cc",[xx,yy+dy],[xx+a*3,yy+dy-a*2],[xx+a,yy+dy+a]);
    }
    glow(c,111,26,46,"#ffbb4e");
    line(c,"#fff3ca",2,"M78 46L145 6 M103 4L119 48");
    c.restore();
  }
  return {sky,mask,title,colors,glow,poly,rng};
})();
