// Screen-space geometry shared by the game and the offline tests.
const Blade = (() => {
  // The paper silhouette in local coordinates. Ears are part of the target.
  const outline = [[-97,-102],[-43,-72],[-24,-55],[0,-59],[24,-55],[43,-72],
    [97,-102],[88,-29],[79,-10],[84,17],[61,53],[20,86],[0,92],
    [-20,86],[-61,53],[-84,17],[-79,-10],[-88,-29]];

  function local(p, m) {
    const c = Math.cos(m.a), s = Math.sin(m.a);
    const x = (p.x-m.x)/m.r*100, y = (p.y-m.y)/m.r*100;
    return [x*c+y*s,y*c-x*s];
  }
  function inside(x,y) {
    let odd = false;
    for (let i=0,j=outline.length-1;i<outline.length;j=i++) {
      const [u,v] = outline[j], [w,z] = outline[i];
      if ((v>y)!=(z>y) && x < u+(y-v)*(w-u)/(z-v)) odd=!odd;
    }
    return odd;
  }
  // Intersect the entire sampled segment, even if both ends missed.
  function intersect(p,q,m) {
    const [x,y]=local(p,m), [u,v]=local(q,m);
    const dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
    if (!len || Math.min(x,u)>97 || Math.max(x,u)<-97 ||
        Math.min(y,v)>92 || Math.max(y,v)<-102) return null;
    let t=inside(x,y)?0:Infinity;
    for(let i=0,j=outline.length-1;i<outline.length;j=i++) {
      const [a,b]=outline[j],[c,d]=outline[i];
      const ex=c-a,ey=d-b,det=dx*ey-dy*ex;
      if (!det) continue;
      const along=((a-x)*ey-(b-y)*ex)/det;
      const across=((a-x)*dy-(b-y)*dx)/det;
      if (along>=0 && along<=1 && across>=0 && across<=1) t=Math.min(t,along);
    }
    if (!Number.isFinite(t)) return null;
    return {t,angle:Math.atan2(dy,dx),offset:(dx*y-dy*x)/len};
  }

  // Sensitivity affects the speed threshold, never the pointer coordinates.
  class Stroke {
    constructor(){this.reset()}
    reset(){ this.samples=[]; this.active=false }
    move(p,level,drag) {
      const samples=this.samples, last=samples.at(-1);
      if (!last || p.t<last.t) { this.samples=[p]; this.active=false; return [] }
      if (last.x===p.x && last.y===p.y) return [];
      if (p.t-last.t>85) {
        // After resting, a mouse can cross the entire scene in one event.
        this.samples=[{...last,t:p.t-42}]; this.active=false;
      }
      const s=this.samples;
      s.push(p);
      while(s.length>2 && p.t-s[1].t>34) s.shift();
      const first=s[0],dist=Math.hypot(p.x-first.x,p.y-first.y);
      const threshold=0.42*Math.pow(1.31,5-level);
      const fast=dist>=Math.max(3,threshold*Math.max(10,p.t-first.t)*(this.active?.68:1));
      const was=this.active;
      this.active=drag || fast;
      if (!this.active) return [];
      if (was || drag) return [[last,p]];
      // Include the part of the swing that qualified it in the first place.
      return s.slice(1).map((point,i)=>[s[i],point]);
    }
  }
  return {outline,intersect,Stroke};
})();
if(typeof module!=="undefined") module.exports=Blade;
