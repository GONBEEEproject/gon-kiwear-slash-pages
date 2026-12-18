// 月下烈弦 — 40 bars of original battle music in D minor, 160 bpm.
// Only the score and synthesis code are shipped. All samples come from this render.
const Music = (() => {
  const rate=24000, step=rate*60/160/4, length=step*16*40;
  const tau=2*Math.PI, {sin,exp,min,max,abs,tanh}=Math;
  const hz=p=>440*2**((p-69)/12);
  function* render(context){
    const loop=context.createBuffer(2,length,rate);
    const channels=[loop.getChannelData(0),loop.getChannelData(1)];
    const room=new Float32Array(length);
    const notes=new Map();
    let seed=1527;
    function noise(){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/2147483648-1;
    }
    function add(at,wave,level,pan=0,send=0){
      const start=Math.round(at*step);
      if(send)for(let i=0;i<wave.length;i++)room[(start+i+length)%length]+=wave[i]*level*send;
      for(let ch=0;ch<2;ch++){
        const out=channels[ch],gain=level*(ch?1+pan:1-pan);
        let pos=(start+length)%length;
        for(let i=0;i<wave.length;i++){
          out[pos]+=wave[i]*gain;
          if(++pos===length)pos=0;
        }
      }
    }
    // A bowed string with a thin resonant body. Build its harmonic profile
    // once per target pitch, then read it with a continuously bent phase.
    function bowTable(pitch){
      if(notes.has(pitch))return notes.get(pitch);
      const table=new Float32Array(2049),f=hz(pitch);
      let energy=0;
      for(let k=1;k<=min(23,9500/f);k++){
        const harmonic=f*k;
        const peak=(freq,width)=>exp(-((harmonic-freq)**2)/(width*width));
        const body=.55+1.15*peak(820,235)+.81*peak(1430,275)+
          1.55*peak(2390,450)+.75*peak(3570,670)+.27*peak(4850,890);
        const strength=body*(.88+.14*sin(k*3.7))/k**.88;
        energy+=strength**2;
        for(let i=0;i<2048;i++)table[i]+=strength*sin(tau*k*i/2048+1.43*sin(1.18*k));
      }
      for(let i=0;i<2048;i++)table[i]/=Math.sqrt(energy);
      table[2048]=table[0];notes.set(pitch,table);
      return table;
    }
    function bow(at,pitch,units,bend,level,harmony=false){
      const duration=units*step/rate+.036, samples=new Float32Array(Math.round(duration*rate));
      const table=bowTable(pitch),speed=hz(pitch)*2048/rate;
      const slide=min(.42*duration,.048+.018*abs(bend));
      const vibrato=5.7+.44*noise(),start=noise()*2;
      let phase=0,grain=0,slow=0,drift=0;
      for(let i=0;i<samples.length;i++){
        const t=i/rate, progress=t/duration;
        const u=min(1,t/slide);
        const glide=bend*(1-u*u*(3-2*u))+.085*sin(11*t+start);
        const vibr=min(1,max(0,(t-.055)*6))*sin(tau*(vibrato*t+.26*t*t)+start);
        const pressure=.75+.22*sin(progress*3.4)+.08*vibr+.046*sin(45*t+start);
        const n=noise();
        grain+=.53*(n-grain);slow+=.18*(grain-slow);drift+=.002*(n-drift);
        const shift=glide+.38*vibr+.93*drift-.28*max(0,(progress-.86)*7);
        phase+=speed*(1+.05776*shift+.0017*shift*shift+.026*grain);
        if(phase>=2048)phase-=2048;
        const j=phase|0, value=table[j]+(phase-j)*(table[j+1]-table[j]);
        const hair=(grain-slow)*(.22+1.35*exp(-53*t)+.095*value);
        const envelope=min(1,t/.027)*min(1,(duration-t)/.066)*pressure;
        samples[i]=(value+.08*table[(j*2+371)&2047]*vibr+hair)*envelope;
      }
      const pan=harmony?.39:-.055;
      add(at,samples,level,pan,.87);
      for(let i=0;i<9;i++){
        const delay=.15+.06*i+.0075*i*i+.016*noise();
        add(at+delay,samples,level*.115*exp(-delay*.78),i%2?.72:-.72);
      }
      add(at+2.96,samples,level*.12,.4);
      add(at+4.1,samples,level*.076,-.4);
      add(at+6,samples,level*.052,.32);
    }
    // Double-tracked fifths, string pick transient, amplifier saturation and
    // a two-stage cabinet low-pass. The muted strokes decay between downbeats.
    function strings(pitch,units,side,mute){
      const key=[pitch,units,side,mute].join("/");
      if(notes.has(key))return notes.get(key);
      const bass=side===0,duration=units*step/rate;
      const samples=new Float32Array(Math.round(duration*rate));
      const omega=tau*hz(pitch+side*.053);
      let lp=0,lp2=0,dc=0;
      for(let i=0;i<samples.length;i++){
        const t=i/rate, a=omega*t+.11*(1-exp(-95*t));
        const pick=noise()*exp(-110*t);
        let v;
        if(bass){
          v=tanh(1.48*(sin(a)+.35*sin(2*a)+.19*sin(3*a)+.09*pick));
          v*=.8+.2*exp(-12*t);
        }else{
          const b=a*1.499+side*.41;
          const signal=sin(a)+.78*sin(b)+.34*sin(a*2.003)+.25*sin(a*3.01)+
            .14*sin(4*b)+.08*sin(7*a)+.07*sin(9*b)+1.3*pick;
          const drive=tanh(4.5*signal*(mute?exp(-14*t):1));
          dc+=.028*(drive-dc);
          lp+=.59*(drive-dc-lp);lp2+=.52*(lp-lp2);
          v=lp2*(mute?exp(-5*t):.84+.16*exp(-9*t));
        }
        samples[i]=v*min(1,t*730)*min(1,(duration-t)*92);
      }
      notes.set(key,samples);return samples;
    }
    function drum(type,variant=0){
      const key=type+variant;
      if(notes.has(key))return notes.get(key);
      const duration={kick:.36,snare:.31,tom:.45,hat:.095,open:.34,crash:1.65}[type];
      const samples=new Float32Array(Math.round(duration*rate));
      let prev=0,low=0;
      for(let i=0;i<samples.length;i++){
        const t=i/rate,n=noise(),sharp=n-prev;
        prev=n;low+=.48*(n-low);
        let v;
        if(type==="kick"){
          const a=tau*51*t+10*(1-exp(-58*t));
          v=tanh(1.55*sin(a)+.38*sin(2*a))*exp(-11*t)+.48*sharp*exp(-220*t);
        }else if(type==="snare"){
          const a=tau*(178+variant*3)*t+1.4*(1-exp(-80*t));
          v=(1.13*sin(a)+.58*sin(1.71*a))*exp(-20*t)+(n-.55*low)*1.39*exp(-17*t);
        }else if(type==="tom"){
          const a=tau*(163-variant*31)*t+2.3*(1-exp(-80*t));
          v=(sin(a)+.3*sin(a*1.5))*exp(-11*t)+.29*n*exp(-71*t);
        }else{
          const clang=sin(26471*t)+sin(32139*t)+sin(43713*t);
          v=(sharp*.53+.15*(n-low)+.085*clang)*exp(-5.8*t/duration);
        }
        samples[i]=v*min(1,1800*t)*min(1,(duration-t)*140);
      }
      notes.set(key,samples);return samples;
    }

    // [MIDI pitch, sixteenths, optional entry slide in semitones].
    // Four statements of the theme surround a half-time bridge and a rising coda.
    const theme=[
      [[74,6,-5],[72,2],[69,3],[65,1],[67,2,-2],[69,2]],
      [[70,5,-2],[69,1],[67,2],[65,4,2],[62,2],[65,2]],
      [[67,3,-3],[69,1],[72,4,-3],[76,4,-4],[74,2],[72,2]],
      [[73,7,-2],[69,1],[64,2],[67,2],[69,3,-2],[73,1]],
      [[74,3,-2],[76,1],[77,6,-2],[76,2],[74,2],[69,2]],
      [[70,3],[74,1],[77,4,-4],[81,3,-3],[79,1],[77,2],[74,2]],
      [[76,4,-3],[72,3],[69,1],[67,2],[69,2],[72,2,-2],[76,2]],
      [[74,9,2],[69,1],[72,2],[73,2,-3],[69,2]]
    ];
    const chase=[
      [[62,3,-2],[65,1],[69,3],[72,1],[74,4,-4],[72,2],[69,2]],
      [[67,4,2],[70,3,-3],[69,1],[67,4],[65,2],[62,2]],
      [[65,2],[67,2],[69,4,-2],[74,2],[72,2],[69,2],[67,2]],
      [[64,5,-3],[67,1],[69,2],[73,4,-4],[76,3],[73,1]],
      [[74,4,-2],[69,2],[65,2],[62,4,3],[65,2],[69,2]],
      [[70,2,-2],[69,2],[70,4],[74,5,-4],[72,1],[70,2]],
      [[67,2],[69,2],[72,3,-3],[74,1],[76,4,-2],[79,2],[76,2]],
      [[81,6,-5],[79,2],[76,2],[73,2],[69,3,4],[0,1]]
    ];
    const bridge=[
      [[65,11,-3],[62,1],[65,2],[69,2]],
      [[67,8,2],[62,6,5],[0,2]],
      [[62,3,-1],[65,1],[67,4,-2],[70,4,-3],[74,4,-4]],
      [[73,6,1],[69,2],[73,2],[74,2],[76,2],[79,2]]
    ];
    const finale=[
      [[81,7,-5],[79,1],[77,2],[76,2],[74,3,3],[72,1]],
      [[74,4,-3],[77,4,-3],[79,4,-2],[81,4,-2]],
      [[82,5,-3],[81,1],[79,2],[77,2],[76,2],[74,2],[70,2]],
      [[69,3,-2],[73,1],[76,4,-3],[81,6,-5],[79,2]],
      [[77,4,-4],[74,2],[69,2],[74,4,-5],[76,2],[77,2]],
      [[79,3,-2],[81,1],[82,4,-2],[81,4],[77,2],[74,2]],
      [[76,4,-4],[79,2],[76,2],[73,4,-3],[69,2],[73,2]],
      [[74,12,-3],[0,2],[69,2,-2]]
    ];
    const score=[...theme,...chase,...bridge,...theme,...chase.slice(4),...finale];
    const roots=[38,34,36,33,38,34,36,38, 38,43,41,33,38,34,36,33,
      34,36,43,33, 38,34,36,33,38,34,36,38, 38,34,36,33, 38,41,43,33,38,34,33,38];
    for(let bar=0;bar<score.length;bar++){
      const at=bar*16, root=roots[bar], quiet=bar>=16&&bar<19, end=bar>=32;
      let cursor=0;
      for(const [pitch,units,bend] of score[bar]){
        if(pitch){
          const accent=cursor===0?1.08:units===1?.83:1;
          bow(at+cursor,pitch,units,bend??(noise()*.32-.23),.128*accent);
          if((end||bar>=24&&bar<28)&&units>=4)bow(at+cursor+.07,pitch-12,units,-.7,.047,true);
        }
        cursor+=units;
      }
      if(cursor!==16)throw Error("Invalid bar "+bar);
      const fill=bar%4===3&&bar!==39;
      const kicks=quiet?[0,7,10]:end?[0,2,3,6,8,9,10,14]:bar%2?[0,3,6,8,11,14]:[0,2,6,8,10,11];
      for(const i of kicks)add(at+i,drum("kick"),i%4===0?.29:.22);
      for(const i of quiet?[8]:[4,12])add(at+i+.028,drum("snare",bar%2),.237,-.055,.37);
      if(bar%2&&!quiet)add(at+7,drum("snare"),.055,.035);
      if(fill)for(let i=12;i<16;i++)add(at+i,drum("tom",Math.floor((i-12)*.9)),.19,(i-13.5)*.34);
      for(let i=0;i<16;i+=quiet?4:2){
        const open=i===14||end&&i%4===2;
        add(at+i+.02*noise(),drum(open?"open":"hat",i%3),(open?.087:i%4?.051:.073),.38);
      }
      if(bar%4===0||end&&bar%2===0||bar===39)add(at,drum("crash"),.155,bar%8?-.49:.49);
      const strokes=quiet?[[0,8],[10,4]]:bar===39?[[0,12],[14,1],[15,1]]:
        end?[[0,3],[3,1],[4,2],[6,1],[7,1],[8,3],[11,1],[12,2],[14,2]]:
        bar%2?[[0,2],[2,1],[3,1],[4,3],[7,1],[8,2],[10,2],[12,3],[15,1]]:
        [[0,3],[3,1],[4,1],[5,1],[6,2],[8,3],[11,1],[12,1],[13,1],[14,2]];
      for(const [i,len] of strokes){
        const mute=len<3, p=i===14&&bar%2===0&&!end?root+7:root;
        for(const side of [-1,1]){
          add(at+i+side*.037+.022*noise(),strings(p,len,side,mute),
            (quiet?.034:end?.103:.095)*(mute?1.26:1),side*.82,.12);
        }
      }
      for(let i=0;i<16;i+=quiet?4:2){
        const bass=root-12;
        const p=i===14&&bar%2?bass+7:bass;
        add(at+i,strings(p,quiet?4:2,0,false),i%4?.114:.144);
      }
      yield;
    }
    // Short stereo room. Prime the delay lines from the end of the loop.
    for(let ch=0;ch<2;ch++){
      const track=channels[ch];
      for(const delay of [911,1223,1367,1531]){
        const line=new Float32Array(delay+ch*73);
        let damp=0,pos=0;
        for(let i=-rate;i<length;i++){
          const wet=line[pos];
          damp+=.73*(wet-damp);
          line[pos]=room[i<0?i+length:i]+damp*.65;
          if(i>=0)track[i]+=.118*wet;
          if(++pos===line.length)pos=0;
        }
        yield;
      }
      for(let i=0;i<length;i++)track[i]=.7*tanh(1.035*track[i]);
      // Smooth the join over two milliseconds without damping the first beat.
      const edge=(track[0]+track[length-1])/2;
      for(let i=0;i<48;i++){
        const weight=(1-i/48)**2;
        track[i]+=(edge-track[i])*weight;
        track[length-1-i]+=(edge-track[length-1-i])*weight;
      }
    }
    return loop;
  }
  function compose(context){
    const job=render(context);
    let step;
    do{step=job.next()}while(!step.done);
    return step.value;
  }
  // Prepare a few bars at a time on the title screen. No audio starts until play.
  let job,prepared;
  function prepare(){
    if(job||prepared||typeof AudioBuffer==="undefined")return;
    job=render({createBuffer:(numberOfChannels,length,sampleRate)=>
      new AudioBuffer({numberOfChannels,length,sampleRate})});
    function advance(){
      if(!job)return;
      const result=job.next();
      if(result.done){prepared=result.value;job=null}
      else setTimeout(advance,0);
    }
    setTimeout(advance,0);
  }
  class Player {
    constructor(ctx){
      this.context=ctx;
      this.bus=ctx.createGain();
      this.bus.connect(ctx.destination);
      this.offset=0;
    }
    play(volume,remaining){
      const ctx=this.context;
      this.volume=volume;
      this.bus.gain.cancelScheduledValues(ctx.currentTime);
      this.bus.gain.value=volume;
      if(this.source)return;
      if(!this.buffer){
        while(job){
          const result=job.next();
          if(result.done){prepared=result.value;job=null}
        }
        this.buffer=prepared??compose(ctx);
      }
      this.source=ctx.createBufferSource();
      this.source.buffer=this.buffer;
      this.source.loop=true;
      this.started=ctx.currentTime;
      if(Number.isFinite(remaining)){
        // Independent of the short gain dips on hits. Never replay the opening
        // while the last enemies are leaving, even on a late animation frame.
        const ending=ctx.createGain(),duration=Math.min(remaining,this.buffer.duration-this.offset);
        const fade=.72;
        ending.gain.setValueAtTime(Math.min(1,duration/fade),this.started+max(0,duration-fade));
        ending.gain.linearRampToValueAtTime(0,this.started+duration);
        this.source.connect(ending);
        ending.connect(this.bus);
      }else this.source.connect(this.bus);
      this.source.start(this.started,this.offset);
    }
    // Briefly leave space for the blade and its pitched hit confirmation.
    duck(){
      if(!this.source)return;
      const gain=this.bus.gain,now=this.context.currentTime;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(this.volume*.66,now,.006);
      gain.setTargetAtTime(this.volume,now+.043,.064);
    }
    stop(reset=false){
      if(this.source){
        this.offset=(this.offset+this.context.currentTime-this.started)%this.buffer.duration;
        this.source.stop();
        this.source.disconnect();
        this.source=null;
      }
      if(reset)this.offset=0;
    }
  }
  return {Player,compose,prepare};
})();
if(typeof module!=="undefined")module.exports=Music;
