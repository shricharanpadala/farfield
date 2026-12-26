/* Distances in kilometres, times in UTC milliseconds, light times in seconds.
   Local position model anchored to a Horizons-derived range on 2026-12-26.
   It is intended for visualisation near the reference year, not navigation. */
const Orbit=(()=>{
  const {sin,cos,sqrt,hypot,PI}=Math,rad=PI/180,au=149597870.7,c=299792.458;
  const year=365.25*86400000,ly=year*c/1000,launch=Date.parse('1977-09-05T12:56:01Z');
  const epoch=Date.parse('2026-12-26T07:03:00Z');
  // Earth-Moon barycentre, mean J2000 ecliptic, JPL Approximate Positions Table 1.
  function earth(ms){
    const t=(ms-946728000000+69184)/(100*year),e=.01671123-.00004392*t;
    const p=(102.93768193+.32327364*t)*rad,m=(100.46457166+35999.37244981*t)*rad-p;
    const i=(-.00001531-.01294668*t)*rad;
    let E=m;
    for(let j=0;j<6;j++)E=m+e*sin(E);
    const a=au*(1.00000261+.00000562*t),x=a*(cos(E)-e),y=a*sqrt(1-e*e)*sin(E),q=x*sin(p)+y*cos(p);
    return [x*cos(p)-y*sin(p),q*cos(i),q*sin(i)];
  }
  const xyz=[-4827759981,-20570011960,14882710466],vel=[-2.068315,-13.611817,9.831543];
  const acc=xyz.map(x=>-1.3271244e11*x/(hypot(...xyz)**3));
  function probe(ms){
    const dt=(ms-epoch)/1000;
    return xyz.map((x,i)=>x+vel[i]*dt+.5*acc[i]*dt*dt);
  }
  function range(tp,te){
    const e=earth(te); return hypot(...probe(tp).map((x,i)=>x-e[i]));
  }
  function track(ms){
    const geo=range(ms,ms);
    let out=geo/c,back=out,incoming=out;
    for(let n=0;n<3;n++){
      out=range(ms+out*1000,ms)/c;
      incoming=range(ms-incoming*1000,ms)/c;
      back=range(ms+out*1000,ms+(out+back)*1000)/c;
    }
    return {geo,solar:hypot(...probe(ms)),speed:hypot(...vel.map((v,i)=>v+acc[i]*(ms-epoch)/1000)),incoming,out,back,round:out+back};
  }
  return {c,au,ly,year,launch,track,earth,probe};
})();
