'use strict';
const $=id=>document.getElementById(id);
const icon=name=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+shapes[name]+'</svg>';
document.querySelectorAll('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i));
const pad=n=>String(n).padStart(2,'0');
const numbers=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
const format=n=>numbers.format(n);
const unit=(n,s)=>n+' <small>'+s+'</small>';
const uday=86400000,iso=t=>new Date(t).toISOString().slice(0,10);
const showDay=(t,full=false)=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:full?'long':'short',year:'numeric',timeZone:'UTC'});
const hms=s=>{const n=Math.max(0,Math.round(s));return [pad(Math.floor(n/3600)),pad(Math.floor(n/60)%60),pad(n%60)]};
const duration=s=>hms(s).map((v,i)=>unit(v,['h','m','s'][i])).join(' ');
const storeLocal=(name,data)=>{try{if(data===null)localStorage.removeItem('ff-'+name);else localStorage.setItem('ff-'+name,JSON.stringify(data));return true}catch{return false}};
function recall(name){try{return JSON.parse(localStorage.getItem('ff-'+name))}catch{return null}}
let view='mission',units=recall('distance')||'km';
if(!['km','mi','au'].includes(units))units='km';
$('units').value=units;
$('units').onchange=()=>{units=$('units').value;storeLocal('distance',units);tick()};
function missionAge(t){
  const d=new Date(t),y=d.getUTCFullYear();
  let years=y-1977;
  let anchor=Date.UTC(y,8,5,12,56,1);
  if(t<anchor){years--;anchor=Date.UTC(y-1,8,5,12,56,1)}
  const hours=Math.floor((t-anchor)/3600000);
  return unit(years,'yr')+' '+unit(Math.floor(hours/24),'d')+' '+unit(pad(hours%24),'h');
}
function renderMission(t,x){
  $('range').textContent=units==='au'?(x.geo/Orbit.au).toFixed(8):format(units==='mi'?x.geo/1.609344:x.geo);
  $('speed').innerHTML=units==='mi'?unit((x.speed/1.609344).toFixed(2),'mi/s'):unit(x.speed.toFixed(2),'km/s');
  $('elapsed').innerHTML=missionAge(t);
  $('owlt').innerHTML=duration(x.geo/Orbit.c);
  $('solar').innerHTML=unit((x.solar/Orbit.au).toFixed(4),'AU');
}
const nasa='https://science.nasa.gov/mission/voyager/';
const official=nasa+'voyager-1/';
const lightday=official+'voyager-1-what-is-a-light-day/';
const pale=nasa+'voyager-1s-pale-blue-dot/';
const source=(url,title)=>'<a target="_blank" rel="noopener" href="'+url+'">'+title+'</a>';
const chapters=[
  {name:'Launch',date:'1977-09-05',art:'earth',title:'Leaving Earth',description:'Voyager 1 lifted off from Cape Canaveral 16 days after its twin. It took a faster route to Jupiter and passed Voyager 2 in December of the same year.',url:official},
  {name:'Jupiter',date:'1979-03-05',art:'jupiter',title:'A ring around Jupiter',description:'Voyager 1 came within about 280,000 km of Jupiter. A long exposure caught a faint ring around the giant planet, and images of its moon Io revealed erupting volcanoes.',url:official},
  {name:'Saturn',date:'1980-11-12',art:'saturn',title:'A turn at Saturn',description:'To study Titan’s thick atmosphere, Voyager 1 flew close to the moon. The encounter with Saturn bent the spacecraft’s path north, out of the plane in which most planets orbit.',url:official},
  {name:'Pale Blue Dot',date:'1990-02-14',art:'dot',title:'A last look home',description:'From about 6 billion km away, Earth occupied less than a pixel. A streak of scattered sunlight crossed the image. Just 34 minutes after photographing our planet, Voyager 1 switched off its cameras for good.',url:pale},
  {name:'Heliopause',date:'2012-08-25',art:'boundary',title:'Into interstellar space',description:'When particles from the Sun suddenly thinned out and cosmic rays rose, Voyager 1 had crossed the edge of the solar wind’s bubble. It became the first human-made object to enter interstellar space.',url:'https://www.jpl.nasa.gov/ed-stone-trail/'},
  {name:'Now',date:null,art:'now',title:'A day away at light speed',description:'On 18 November 2026, Voyager 1 reached a distance of one light-day from Earth. A radio wave leaving Earth today takes roughly a day to catch up. Our estimate follows the probe and Earth as they move.',url:lightday}
];
function art(key,large=false){
  if(key==='dot')return '<span class="artdot"></span>';
  if(key==='now'&&!large)return '<span class="nowpulse"></span>';
  return '<img src="'+(key==='now'?'voyager':key)+'.webp" class="'+key+'" alt="">';
}
$('events').innerHTML=chapters.map((e,i)=>'<button class="event '+(e.date?'':'current')+'" data-event="'+i+'"><span class="event-fig">'+art(e.art)+'</span><span class="event-name">'+(e.date?e.name:'Voyager 1')+'</span><span class="metric-date">'+(e.date?e.date.slice(0,4):'NOW')+'</span></button>').join('');
const modal=$('modal');
const title=(tag,name)=>'<div class="eyebrow">'+tag+'</div><h2 id="dtitle">'+name+'</h2>';
function openModal(markup){
  $('modalcontent').innerHTML=markup;
  modal.showModal();modal.scrollTop=0;
}
function eventDetail(i){
  const ch=chapters[i],date=ch.date||iso(Date.now());
  openModal('<div class="figure">'+art(ch.art,true)+'</div>'+title(showDay(Date.parse(date),true),ch.title)+'<p>'+ch.description+'</p><p>'+source(ch.url,'Read the NASA story')+'</p><div class="actions"><button class="btn primary" id="tracethis">'+icon('Sparkles')+'Trace light from this day</button></div>');
  $('tracethis').onclick=()=>{modal.close();$('date').value=date;applyDate(date,false);location.hash='light'};
}
function infoModal(key){
  if(key==='record'){
    openModal('<div class="figure"><div class="disc" aria-hidden="true"></div></div>'+title('A message from 1977','The Golden Record')+'<p>The hello aboard Voyager is a physical recording. Its gold-plated copper disc holds greetings in 55 languages, sounds from nature, music and encoded images.</p><p>There is no record player broadcasting it. Anyone who found the craft would need to follow the instructions on the cover and use the supplied stylus to play it.</p><p>'+source(nasa+'golden-record-contents/','Explore the record at NASA')+'</p><div class="actions"><a class="btn primary" href="#signal">'+icon('Radio')+'Simulate your own hello</a></div>');
  }else if(key==='lighthelp'){
    openModal(title('Your light','Reading the map')+'<p>Imagine light spreading in every direction from Earth at midnight UTC on the date you choose. The amber circle shows how far it has travelled. The stars it has passed lie inside.</p><p>Distances increase outward on a compressed scale. The angles are arranged for readability, so this is not a sky chart. Select a star to see which year of Earth’s light is reaching it now.</p><p>One light-year is the distance light covers in 365.25 days. Stellar distances and arrival years are approximate. The model ignores stellar motion and says nothing about whether the light could be detected.</p><p>Distances from '+source('https://science.nasa.gov/image-article/apod-2016-january-18-proxima-centauri-the-closest-star/','NASA')+' and the '+source('https://en.wikipedia.org/wiki/List_of_brightest_stars','bright star catalogue')+'. Your date is used only in this tab.</p>');
  }else{
    openModal(title('Farfield','About the tracker')+'<p>Farfield is an independent exploration of Voyager 1. The clock drives a flight model, so the numbers change every second. They are estimates, not spacecraft telemetry. The last digits show motion, not measurement precision.</p><p>We start with an approximate position and velocity on 26 December 2026 based on '+source('https://orbinauts.com/where-is-voyager-1-now/','JPL Horizons data via Orbinauts')+'. We model solar gravity and '+source('https://ssd.jpl.nasa.gov/planets/approx_pos.html','Earth’s orbit')+'. The estimates work best near that date. Earth can move toward Voyager faster than Voyager recedes.</p><p>Mission light time divides the current distance by light speed. Signal lab also accounts for movement during the trip. An AU is about 149.6 million km.</p><p>The 3D spacecraft uses the <a href="https://science.nasa.gov/3d-resources/voyager-probe-b/" target="_blank" rel="noopener">NASA model by Michael D. Carbajal</a>. The virtual camera moves around the Earth-pointing probe. Roll angle, exposure and background stars are illustrative. The trajectory is a one-year projection relative to the Sun. It uses a local solar gravity estimate. The clock in the header stays on current UTC. Live Earth uses NASA’s ISS stream and may display replays. Check '+source('https://science.nasa.gov/specials/apps/voyager-vital-signs/table/','NASA’s flight figures')+' or '+source('https://eyes.nasa.gov/apps/dsn-now/dsn.html','Deep Space Network activity')+'.</p>');
  }
}
document.querySelectorAll('[data-dialog]').forEach(b=>b.onclick=()=>infoModal(b.dataset.dialog));
$('events').onclick=e=>{const b=e.target.closest('[data-event]');if(b)eventDetail(Number(b.dataset.event))};
modal.querySelector('.close').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target.closest('a[href^="#"]'))modal.close();if(e.target===modal){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()}};

// A compressed radial scale makes all of the landmarks legible on a phone.
// Angles are deliberately schematic. Interpolation preserves distance order.
const catalogue=[
  ['Proxima Centauri',4.24,14,147,'#ff8a66'],
  ['Sirius',8.6,18,317,'#89d0ff'],
  ['Altair',17,22,213,'#fff0cc'],
  ['Vega',25,26,63,'#80c9ff'],
  ['Pollux',34,30,8,'#ffb668'],
  ['Arcturus',37,32,259,'#ffab5b'],
  ['Capella',43,34,177,'#ffcf72'],
  ['Castor',51,36.5,310,'#a4d6ff'],
  ['Aldebaran',65,39,113,'#ff8455'],
  ['Regulus',79,42,221,'#a5d3ff'],
  ['Spica',250,46,55,'#a5c8ff']
];
const starNodes=catalogue.map(([name,d,r,a,color],idx)=>{
  const btn=document.createElement('button');
  btn.className='star'+(a>180?' high':'');
  const theta=a*Math.PI/180;
  btn.style.cssText='--tint:'+color+';left:'+(50+r*Math.cos(theta))+'%;top:'+(50+r*Math.sin(theta))+'%;';
  btn.innerHTML='<b></b><span>'+name+'</span>';
  btn.onclick=()=>selectStar(idx);
  $('stars').append(btn);$('choose').add(new Option(name,idx));return btn;
});
function radius(dist){
  let lastD=0,lastR=5.9;
  for(const [,d,r] of catalogue){
    if(dist<=d)return lastR+(dist-lastD)*(r-lastR)/(d-lastD);
    lastD=d;lastR=r;
  }
  return 47.5;
}
let selected=0,chosenTime=Date.parse('1977-09-05'),replay=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const yearOf=t=>new Date(t).getUTCFullYear();
function selectStar(i){
  selected=i;$('choose').value=String(i);
  starNodes.forEach((node,j)=>node.setAttribute('aria-pressed',i===j?'true':'false'));
  renderStar(Date.now());
}
$('choose').onchange=()=>selectStar(+$('choose').value);
function renderStar(t){
  const [name,d]=catalogue[selected],arrive=chosenTime+d*Orbit.year;
  const travelled=(t-chosenTime)/Orbit.year;
  const passed=arrive<=t;
  $('starstatus').textContent=passed?'Light has passed':'Still travelling';
  $('stardist').innerHTML=unit(d,'light-years');
  $('staryear').textContent='Around '+yearOf(t-d*Orbit.year);
  $('arrivaltext').textContent=passed?'Your light arrived':'Your light arrives';
  $('stardate').textContent='Around '+yearOf(arrive);
  const lag=Math.abs(travelled-d);
  const yearsAway=lag<.95?'less than a year':lag<1.05?'about a year':lag.toFixed(1)+' years';
  const story='At <b>'+name+'</b>, the light arriving from Earth today left around <b>'+yearOf(t-d*Orbit.year)+'</b>. '+(passed?'Your day passed by '+yearsAway+' ago.':'Your day is still '+yearsAway+' away.');
  if($('starstory').innerHTML!==story)$('starstory').innerHTML=story;
  let gone=catalogue.filter(([,ly])=>ly<=travelled).length;
  let sentence=gone+' of '+catalogue.length+' stars reached. ';
  if(gone<catalogue.length)sentence+='Next is '+catalogue[gone][0]+' around '+yearOf(chosenTime+catalogue[gone][1]*Orbit.year)+'.';
  else sentence+='Your light has passed every star on this map.';
  if($('reachsummary').textContent!==sentence)$('reachsummary').textContent=sentence;
}
function renderLight(t,anim=false){
  const years=Math.max(0,(t-chosenTime)/Orbit.year),km=years*Orbit.ly;
  $('lightlabel').textContent='Light from '+showDay(chosenTime,true);
  $('lightdistance').innerHTML=years>=.01?unit(years.toFixed(4),'light-years'):duration((t-chosenTime)/1000);
  if(years<.01)$('lightlabel').textContent+=' has travelled for';
  $('lightkm').textContent=format(km)+' km';
  const edge=$('lightedge'),size=radius(years)*2;
  edge.style.opacity=1;edge.style.width=size+'%';
  if(anim){
    if(replay)replay.cancel();
    if(!reduced.matches)replay=edge.animate([{width:'11%',opacity:0},{width:size+'%',opacity:1}],{duration:1900,easing:'cubic-bezier(.2,.5,.4,1)'});
  }
  starNodes.forEach((n,i)=>n.classList.toggle('passed',years>=catalogue[i][1]));
  renderStar(t);
}
function applyDate(s,animate=true){
  const time=Date.parse(s);
  if(!Number.isFinite(time)||time>Date.now()||time<Date.UTC(1800,0,1))return;
  chosenTime=time;
  const next=catalogue.findIndex(([,ly])=>time+ly*Orbit.year>Date.now());
  selectStar(next<0?catalogue.length-1:next);
  renderLight(Date.now(),animate);
}
$('date').max=iso(Date.now());
$('dateform').onsubmit=e=>{e.preventDefault();applyDate($('date').value)};
$('presets').onclick=e=>{const day=e.target.dataset.day;if(day){$('date').value=day==='today'?iso(Date.now()):day;applyDate($('date').value)}};
applyDate($('date').value,false);


// The pulse is calculated from its actual start time. The optional preview
// uses performance.now() independently and never advances the saved journey.
let flight=recall('journey'),utc=false,previewStart=null,animId=0;
if(!flight||typeof flight.text!=='string'||!Number.isFinite(flight.t)||flight.t<Orbit.launch||flight.t>Date.now())flight=null;
let saved=true,zoneChanged=false,previewPainted=false,lastTrip=null,lastTime=0;
const localZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'device time';
function stamp(t,asUTC=utc){
  return new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',...(asUTC?{timeZone:'UTC'}:{})});
}
$('zone').hidden=localZone==='UTC';
function renderSignal(t,ratio=null){
  const sent=flight?.t||t,trip=flight&&flight.t===lastTime?lastTrip:Orbit.track(sent),out=sent+trip.out*1000,end=sent+trip.round*1000;
  lastTime=sent;lastTrip=trip;
  const elapsed=ratio===null?Math.max(0,(t-sent)/1000):ratio*trip.round;
  const done=elapsed>=trip.round,returning=elapsed>=trip.out;
  const progress=done?0:(returning?1-(elapsed-trip.out)/trip.back:elapsed/trip.out);
  $('sendform').hidden=!!flight;$('sent').hidden=!flight;
  $('pulse').style.left=100*progress+'%';$('trail').style.width=100*progress+'%';
  if(!flight){
    $('countlabel').textContent='Round trip if sent now';
    $('countdown').innerHTML=duration(trip.round);
    $('tripnote').textContent='Assumes an immediate reply.';
  }else{
    $('sentmessage').textContent='“'+flight.text+'”';
    const context=ratio===null?'':'Preview · ';
    $('countlabel').textContent=context+(done?'Round trip complete':(returning?'Reply reaches Earth in':'Signal reaches Voyager 1 in'));
    $('countdown').innerHTML=duration(done?trip.round:(returning?trip.round:trip.out)-elapsed);
    $('tripnote').textContent=done?'Total simulated light time':(returning?'Return journey':'Outbound journey')+' · '+(progress*(returning?-100:100)+(returning?100:0)).toFixed(3)+'%';
  }
  if(ratio!==null&&ratio<1&&previewPainted&&!zoneChanged)return;
  previewPainted=ratio!==null;
  zoneChanged=false;
  const labels=['Leaves Earth','Reaches Voyager 1','Earliest reply on Earth'];
  $('schedule').innerHTML=[sent,out,end].map((x,i)=>'<div><span class="muted">'+labels[i]+'</span><div class="value">'+stamp(x)+'</div></div>').join('');
  $('timehint').textContent='Times in '+(utc?'UTC':localZone)+'. '+(!flight?'Assumes no processing delay.':!saved?'This simulation is only available in this tab.':ratio!==null?'Preview only. Your timer keeps running.':'Simulated journey saved in this browser.');
}
function endPreview(){
  if(animId)cancelAnimationFrame(animId);
  previewStart=null;animId=0;$('fast').innerHTML=icon('Play')+'Preview in 12s';
  if(view==='signal')renderSignal(Date.now());
}
function playPreview(ts){
  if(previewStart===null)return;
  const fraction=Math.min(1,Math.max(0,(ts-previewStart)/12000));
  renderSignal(Date.now(),fraction);
  if(fraction===1){$('fast').innerHTML=icon('Clock3')+'Back to timer';return}
  animId=requestAnimationFrame(playPreview);
}
$('fast').onclick=()=>{
  if(previewStart!==null){endPreview();return}
  previewPainted=false;previewStart=performance.now();$('fast').innerHTML=icon('Clock3')+'Back to timer';animId=requestAnimationFrame(playPreview);
};
$('sendform').onsubmit=e=>{
  e.preventDefault();const text=$('message').value.trim();if(!text)return;
  flight={text,t:Date.now()};saved=storeLocal('journey',flight);renderSignal(flight.t);$('fast').focus();
};
$('clear').onclick=()=>{
  flight=null;storeLocal('journey',null);endPreview();$('message').value='Hello from Earth';$('message').focus();$('message').select();
};
$('zone').onclick=()=>{zoneChanged=true;utc=!utc;$('zone').lastElementChild.textContent=utc?'Use local time':'Use UTC';renderSignal(Date.now(),previewStart===null?null:Math.min(1,(performance.now()-previewStart)/12000))};
function tick(){
  const t=Date.now();
  $('clock').textContent=new Date(t).toISOString().slice(11,19);
  if(view==='mission'){const at=window.projectionTime??t;renderMission(at,Orbit.track(at))}
  if(view==='light'){renderLight(t);if($('date').max!==iso(t))$('date').max=iso(t)}
  if(view==='signal'&&previewStart===null)renderSignal(t);
  if(view==='live')$('fromhere').textContent=stamp(t+Orbit.track(t).out*1000,true)+' UTC';
}
// Load the official player only on the live tab. Never leave an unresponsive
// iframe as the sole path to the ISS camera.
let ytPlayer=null,ytApi=null,loadTimer=0,generation=0;
function youtubeReady(){
  if(window.YT?.Player)return Promise.resolve();
  if(ytApi)return ytApi;
  ytApi=new Promise((resolve,reject)=>{
    const api=document.createElement('script');
    window.onYouTubeIframeAPIReady=()=>resolve();
    api.src='https://www.youtube.com/iframe_api';
    api.onerror=()=>{api.remove();ytApi=null;reject(new Error('Player API unavailable'))};
    document.head.append(api);
  });
  return ytApi;
}
function stopVideo(){
  ++generation;clearTimeout(loadTimer);
  const previous=ytPlayer;ytPlayer=null;
  try{previous?.destroy()}catch{}
  $('player').replaceChildren();
}
function poster(loading){
  const box=document.createElement('div');
  box.className='poster'+(loading?' loading':'');
  box.innerHTML=loading?'<p role="status">Connecting to NASA’s ISS camera…</p>':
    '<p role="status">The embedded stream didn’t start.</p><div class="actions"><a class="btn primary" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=1NnJYU17ulc">'+icon('CirclePlay')+'Open livestream</a><button class="textbutton" id="retry">'+icon('RotateCcw')+'Retry</button></div>';
  if(!loading)box.querySelector('button').onclick=startVideo;
  $('player').append(box);return box;
}
async function startVideo(){
  stopVideo();
  const active=generation;
  const fail=()=>{if(active===generation&&view==='live'){stopVideo();poster(false)}};
  const target=document.createElement('div');target.id='yt-live';$('player').append(target);
  const cover=poster(true);
  loadTimer=setTimeout(fail,16000);
  try{
    await youtubeReady();
    if(active!==generation)return;
    ytPlayer=new YT.Player(target,{
      videoId:'1NnJYU17ulc',width:'100%',height:'100%',
      playerVars:{playsinline:1,rel:0,origin:location.origin},
      events:{
        onReady:e=>{
          if(active!==generation)return;
          cover.remove();clearTimeout(loadTimer);loadTimer=setTimeout(fail,15000);
          e.target.mute();e.target.playVideo();
        },
        onStateChange:e=>{
          if(active!==generation)return;
          if(e.data===0)fail();
          if(e.data===1||e.data===2)clearTimeout(loadTimer);
        },
        onAutoplayBlocked:()=>{if(active===generation)clearTimeout(loadTimer)},
        onError:fail
      }
    });
    ytPlayer.getIframe().title='NASA ISS high-definition Earth camera';
  }catch{fail()}
}

function navigate(){
  const target=location.hash.slice(1);
  view=['mission','light','signal','live'].includes(target)?target:'mission';
  document.querySelectorAll('nav a').forEach(a=>{
    if(a.hash==='#'+view){a.setAttribute('aria-current','page');document.title='Farfield · '+(view==='mission'?'Voyager 1':a.textContent)}
    else a.removeAttribute('aria-current');
  });
  document.querySelectorAll('.screen').forEach(s=>s.hidden=s.id!==view);
  if(view==='live')startVideo();else stopVideo();
  if(view==='light')renderLight(Date.now(),true);
  if(view!=='signal')endPreview();
  if(modal.open)modal.close();
  tick();window.scrollTo(0,0);
}
window.addEventListener('hashchange',navigate);
document.querySelectorAll('a[href="#mission"]').forEach(el=>el.addEventListener('click',()=>{if(view==='mission')window.scrollTo(0,0)}));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
navigate();setInterval(tick,1000);

