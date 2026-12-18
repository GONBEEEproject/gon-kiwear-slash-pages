// 「宵の疾風」 Original 16-bar score. All voices are synthesized locally.
const Music = (() => {
  const rate=24000, step=rate*60/128/4, length=step*16*16;
  const tau=2*Math.PI, sin=Math.sin;
  function compose(context) {
    const loop=context.createBuffer(2,length,rate);
    const channels=[loop.getChannelData(0),loop.getChannelData(1)];
    const notes=new Map();
    let seed=327;
    function noise(){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      return seed/2147483648-1;
    }
    function voice(type,pitch,duration){
      const key=type+"/"+pitch+"/"+duration;
      if(notes.has(key))return notes.get(key);
      const samples=new Float32Array(Math.round(duration*rate));
      const hz=440*2**((pitch-69)/12);
      for(let i=0;i<samples.length;i++){
        const t=i/rate, a=tau*hz*t,tail=Math.min(1,(duration-t)*15);
        let v;
        if(type==="drum"){
          const phase=a+7*(1-Math.exp(-60*t));
          v=(sin(phase)+.36*sin(phase*1.64))*Math.exp(-10*t)+.32*noise()*Math.exp(-95*t);
        }else if(type==="stick"){
          v=(.6*noise()+sin(a)+.5*sin(a*1.41))*Math.exp(-67*t);
        }else if(type==="flute"){
          const phase=a-.77*(1-Math.exp(-26*t))+.052*sin(32*t);
          v=(sin(phase)+.19*sin(phase*2)+.045*noise())*Math.min(1,t*14)*tail;
        }else{
          // A bright pick transient followed by two slightly detuned strings.
          v=(sin(a)+.58*sin(1.003*a)+.42*sin(2*a)+.22*sin(3.01*a))*Math.exp(-5*t)
            +(.47*sin(5*a)+.19*noise())*Math.exp(-47*t);
        }
        samples[i]=v*tail*Math.min(1,650*t);
      }
      notes.set(key,samples);
      return samples;
    }
    // Wrap note tails and echoes to the first bar, including stereo panning.
    function add(at,type,pitch,duration,level,pan=0){
      const samples=voice(type,pitch,duration);
      for(let ch=0;ch<2;ch++){
        const gain=level*(ch?1+pan:1-pan);
        const out=channels[ch];
        let pos=Math.round(at*step)%length;
        for(let i=0;i<samples.length;i++){
          out[pos]+=samples[i]*gain;
          if(++pos===length)pos=0;
        }
      }
    }
    const roots=[45,45,41,43,45,48,41,43,45,43,41,40,41,43,40,40];
    const phrases=[
      [69,76,72,74,76,81,79,76],[72,76,74,69,67,69,72,67],
      [69,72,76,81,79,76,74,72],[67,69,72,74,76,74,72,69]
    ];
    const flute=[[81,79,76],[79,76,74],[76,81,84],[83,79,76]];
    for(let bar=0;bar<16;bar++){
      const t=bar*16;
      for(const beat of [0,6,8,14])add(t+beat,"drum",beat%8?44:35,.52,beat%8?.12:.24);
      for(const beat of [4,12])add(t+beat,"stick",86,.11,.074,-.17);
      for(const beat of [2,6,10,14])add(t+beat,"stick",100,.07,.025,.35);
      if(bar%4===3)for(const beat of [10,13,15])add(t+beat,"drum",47,.28,.13);
      for(const beat of [0,6,10])add(t+beat,"string",roots[bar],.84,.11);
      const phrase=phrases[(bar+Math.floor(bar/4))%4];
      const rhythm=bar%2?[0,3,4,6,8,11,12,14]:[0,2,4,7,8,10,12,15];
      rhythm.forEach((beat,i)=>{
        const pitch=phrase[i]-(bar>=8&&i%3===0?12:0);
        add(t+beat,"string",pitch,.85,i%2?.071:.104,-.19);
        add(t+beat+3,"string",pitch,.85,.024,.49);
      });
      if(bar>=4&&bar<12){
        const melody=flute[bar%4];
        [0,6,10].forEach((beat,i)=>{
          const duration=[.66,.42,.58][i];
          add(t+beat,"flute",melody[i],duration,.083,.18);
          add(t+beat+4,"flute",melody[i],duration,.019,-.38);
        });
      }
    }
    return loop;
  }
  class Player {
    constructor(ctx){
      this.context=ctx;
      this.bus=ctx.createGain();
      this.bus.connect(ctx.destination);
      this.offset=0;
    }
    play(volume){
      const ctx=this.context;
      this.bus.gain.setTargetAtTime(volume,ctx.currentTime,.014);
      if(this.source)return;
      this.buffer??=compose(ctx);
      this.source=ctx.createBufferSource();
      this.source.buffer=this.buffer;
      this.source.loop=true;
      this.source.connect(this.bus);
      this.started=ctx.currentTime;
      this.source.start(this.started,this.offset);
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
  return {Player,compose};
})();
if(typeof module!=="undefined")module.exports=Music;
