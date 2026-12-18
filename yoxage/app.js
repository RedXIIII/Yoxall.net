(() => {
'use strict';
if (window.top !== window.self) { document.body.replaceChildren(); return; }
const host='https://media.yoxall.net', $=id=>document.getElementById(id);
const show=(id,visible=true)=>$(id).hidden=!visible;
const say=(id,value)=>$(id).textContent=value;
const video=$('video'), size=24;
let device,token='',user=null,authAttempt=0,revision=0,views=[],item=null,stream=null,playerId=0;
let requests=new AbortController(), objects=[];
const headers=()=>({Authorization:'MediaBrowser Client="Yoxage Net", Device="iPhone", DeviceId="'+device+'", Version="1.0.0"'+(token?', Token="'+token+'"':'')});
function deviceID(){
  try {
    const current=localStorage.getItem('yn-device');
    if(/^[0-9a-f-]{36}$/.test(current))return current;
    const id=crypto.randomUUID();localStorage.setItem('yn-device',id);return id;
  }catch{return crypto.randomUUID()}
}
device=deviceID();
if(navigator.standalone || matchMedia('(display-mode: standalone)').matches)show('install',false);
else $('install').open=true;

async function api(path,body,opts={}){
  const init={headers:headers(),referrerPolicy:'no-referrer',credentials:'omit',redirect:'error',cache:'no-store',...opts};
  if(body!==undefined){
    init.method='POST';init.headers['Content-Type']='application/json';init.body=JSON.stringify(body);
  }
  const res=await fetch(host+path,init);
  if(!res.ok)throw Object.assign(new Error('Media request failed'),{status:res.status});
  if(res.status===204)return null;
  const raw=await res.text();
  return raw?JSON.parse(raw):null;
}
function message(e){
  if(e.status===401)return user?'Your session has ended. Sign in again.':'Check your username and password.';
  if(e.status===403)return 'This account cannot access that request.';
  if(e.status===429)return 'Too many requests. Please wait before trying again.';
  return 'Couldn’t reach the media service. Check your connection and try again.';
}
function clearView(){
  revision++;
  requests.abort();requests=new AbortController();
  images.disconnect();objects.forEach(url=>URL.revokeObjectURL(url));objects=[];
  $('grid').replaceChildren();$('poster').replaceChildren();
}
function reset(reason){
  ++authAttempt;stopVideo();clearView();token='';user=null;views=[];item=null;
  $('account').close();$('login').reset();$('term').value='';
  for (const id of ['code','heading','title','kind','name','meta','description','range','playStatus','shelfStatus'])say(id,'');
  show('library',false);show('entry');show('login');show('pairing',false);
  say('entryStatus',reason);scrollTo(0,0);
}
function expired(e){
  if(e.status!==401)return false;
  reset(message(e));return true;
}
function signedIn(data){
  if(!data?.AccessToken||!data.User?.Id)throw Error('Sign-in incomplete');
  token=data.AccessToken;user=data.User;
  $('password').value='';say('entryStatus','');say('code','');
  show('entry',false);show('library');say('name',user.Name);
  select('recent');
}
function busy(value){$('sign').disabled=value;$('pair').disabled=value}
$('login').onsubmit=async ev=>{
  ev.preventDefault();if($('sign').disabled)return;
  busy(true);say('entryStatus','Signing in…');
  try{
    signedIn(await api('/Users/AuthenticateByName',{Username:$('username').value.trim(),Pw:$('password').value}));
  }catch(e){say('entryStatus',message(e))}
  finally{busy(false)}
};
$('cancel').onclick=()=>{
  ++authAttempt;show('login');show('pairing',false);say('code','');say('entryStatus','');
};
$('pair').onclick=async()=>{
  const attempt=++authAttempt;
  $('password').value='';show('login',false);show('pairing');say('code','…');say('entryStatus','Requesting a code…');
  try{
    const q=await api('/QuickConnect/Initiate',{});
    if(attempt!==authAttempt)return;
    if(!q?.Code||!q.Secret)throw Error();
    say('code',q.Code);say('entryStatus','Waiting for approval…');
    const deadline=Date.now()+180000;
    while(attempt===authAttempt && Date.now()<deadline){
      await new Promise(resolve=>setTimeout(resolve,4000));
      if(attempt!==authAttempt)return;
      const state=await api('/QuickConnect/Connect?secret='+encodeURIComponent(q.Secret));
      if(attempt!==authAttempt)return;
      if(state.Authenticated){
        const result=await api('/Users/AuthenticateWithQuickConnect',{Secret:q.Secret});
        if(attempt===authAttempt)signedIn(result);
        return;
      }
    }
    if(attempt===authAttempt){$('cancel').click();say('entryStatus','That code expired. Request another to try again.')}
  }catch{
    if(attempt===authAttempt){$('cancel').click();say('entryStatus','Pairing unavailable. Try again or sign in using your password.')}
  }
};
$('userMenu').onclick=()=>$('account').showModal();
$('close').onclick=()=>$('account').close();
$('logout').onclick=async()=>{
  stopVideo();const leaving=api('/Sessions/Logout',{}, {keepalive:true});
  reset('Signed out on this phone.');
  try{await leaving}catch{if(!user)say('entryStatus','Signed out locally. Your server could not confirm logout.')}
};
const images=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
    const tile=entry.target;images.unobserve(tile);loadArt(tile,revision);
  }
},{rootMargin:'220px'});
async function loadArt(tile,view){
  try{
    const response=await fetch(host+'/Items/'+encodeURIComponent(tile.dataset.id)+'/Images/Primary?maxWidth=480&quality=85',
      {signal:requests.signal,headers:headers(),referrerPolicy:'no-referrer',cache:'no-store',credentials:'omit',redirect:'error'});
    if(!response.ok)return;
    const blob=await response.blob();
    if(view!==revision||!tile.isConnected)return;
    const img=new Image();img.alt='';img.src=URL.createObjectURL(blob);
    objects.push(img.src);tile.replaceChildren(img);
  }catch{/* Keep the local crest when the server has no artwork. */}
}
function art(t){
  const tile=document.createElement('span');tile.className='art';
  tile.dataset.id=t.ImageTags?.Primary?t.Id:t.SeriesId||t.Id;
  images.observe(tile);return tile;
}
const title=t=>t.Type==='Episode'?[t.SeriesName,'S'+(t.ParentIndexNumber??'?')+' E'+(t.IndexNumber??'?'),t.Name].filter(Boolean).join(' · '):t.Name;
const minutes=t=>t.RunTimeTicks?Math.round(t.RunTimeTicks/6e8)+' min':'';
function card(t){
  const btn=document.createElement('button'),name=document.createElement('strong'),meta=document.createElement('small');
  btn.className='card';name.textContent=title(t);
  meta.textContent=[t.Type==='Movie'?'Film':t.Type,t.ProductionYear||minutes(t)].filter(Boolean).join(' · ');
  btn.append(art(t),name,meta);btn.onclick=()=>{
    views.at(-1).scroll=scrollY;
    if(t.IsFolder||['Season','Series'].includes(t.Type)){
      views.push({type:'folder',id:t.Id,label:t.Name,offset:0});browse();
    }else detail(t);
  };
  return btn;
}
const labels={recent:'Recently added',films:'Films',series:'Series',resume:'Continue watching'};
function select(type,query=''){
  if(type!=='search')$('term').value='';
  views=[{type,label:labels[type]||'Results for “'+query+'”',query,offset:0}];browse();
}
document.querySelectorAll('[data-tab]').forEach(btn=>btn.onclick=()=>select(btn.dataset.tab));
$('search').onsubmit=ev=>{
  ev.preventDefault();const q=$('term').value.trim();
  if(q){$('term').blur();select('search',q)}
};
$('back').onclick=()=>{
  if(item){stopVideo();item=null}else if(views.length>1)views.pop();else return select('recent');
  browse();
};
$('retry').onclick=()=>browse();
function page(by){const v=views.at(-1);v.offset=Math.max(0,v.offset+by);v.scroll=0;browse()}
$('prev').onclick=()=>page(-size);$('next').onclick=()=>page(size);
async function browse(){
  clearView();const v=views.at(-1), here=revision;
  const top=views.length===1&&v.type!=='search';
  show('shelf');show('detail',false);show('back',!top);show('badge',top);
  show('prev',false);show('next',false);show('retry',false);
  say('shelfStatus','Loading…');say('range','');say('heading',v.label);scrollTo(0,0);
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-current',String(b.dataset.tab===v.type)));
  const query={userId:user.Id,fields:'Overview',enableUserData:true,startIndex:v.offset,limit:size};
  let path='/Items';
  if(v.type==='resume'){path='/UserItems/Resume';query.mediaTypes='Video'}
  else if(v.type==='folder'){
    Object.assign(query,{parentId:v.id,includeItemTypes:'Movie,Video,Series,Season,Episode',sortBy:'SortName'});
  }else{
    Object.assign(query,{recursive:true,includeItemTypes:({series:'Series',films:'Movie'})[v.type]||'Movie,Video,Series',sortBy:'SortName'});
    if(v.type==='recent')Object.assign(query,{sortBy:'DateCreated',sortOrder:'Descending'});
    if(v.query)query.searchTerm=v.query;
  }
  try{
    const data=await api(path+'?'+new URLSearchParams(query),undefined,{signal:requests.signal});
    if(here!==revision)return;
    const list=data.Items;const count=data.TotalRecordCount??list.length;
    say('shelfStatus',list.length?'':'No videos here yet.');
    say('range',list.length?(v.offset+1)+'–'+(v.offset+list.length)+' of '+count:'');
    $('grid').replaceChildren(...list.map(card));
    show('prev',v.offset>0);show('next',list.length>0&&v.offset+list.length<count);
    if(v.scroll)scrollTo(0,v.scroll);
  }catch(e){if(here===revision&&!expired(e)){say('shelfStatus',message(e));show('retry')}}
}

function detail(t){
  item=t;clearView();show('shelf',false);show('detail');show('back');show('badge',false);
  $('poster').replaceChildren(art(t));say('title',title(t));say('kind',t.Type==='Movie'?'Film':t.Type);
  say('meta',[t.ProductionYear,minutes(t),t.OfficialRating].filter(Boolean).join(' · '));
  say('description',t.Overview||'');$('original').checked=false;
  $('help').open=false;show('player',false);show('playOptions');show('playStatus',false);
  $('fallback').href=host+'/web/index.html#!/details?id='+encodeURIComponent(t.Id);
  playLabel(); scrollTo(0,0);
}
function playLabel(){
  const at=Math.floor((item?.UserData?.PlaybackPositionTicks||0)/1e7);
  say('play',at>0?'Resume at '+Math.floor(at/60)+':'+String(at%60).padStart(2,'0'):'Play video');
  show('restart',at>0);
}
function profile(){
  return {UserId:user.Id,EnableDirectPlay:false,EnableDirectStream:false,EnableTranscoding:true,AllowVideoStreamCopy:true,
    AllowAudioStreamCopy:true,MaxStreamingBitrate:8000000,MaxAudioChannels:2,
    DeviceProfile:{Name:'Yoxage Net iPhone',MaxStreamingBitrate:8000000,MaxStaticBitrate:12000000,DirectPlayProfiles:[],
      TranscodingProfiles:[{Container:'ts',Type:'Video',VideoCodec:'h264',AudioCodec:'aac',Protocol:'hls',
        Context:'Streaming',MaxAudioChannels:'2',MinSegments:1,SegmentLength:4}]}};
}
function playbackURL(data,original){
  const src=data?.MediaSources?.[0];
  if(!src?.Id)throw Error('No media');
  const viaHLS=!original&&!!src.TranscodingUrl;
  const container=String(src.Container||'').split(',')[0];
  const suffix=/^[a-z0-9]{1,8}$/i.test(container)?'.'+container:'';
  const url=viaHLS?new URL(src.TranscodingUrl,host):new URL('/Videos/'+encodeURIComponent(item.Id)+'/stream'+suffix,host);
  if(url.origin!==host||url.username||url.password)throw Error('Unexpected stream origin');
  if(!viaHLS){
    url.search=new URLSearchParams({Static:true,MediaSourceId:src.Id,DeviceId:device,PlaySessionId:data.PlaySessionId||'',ApiKey:token});
  }
  return {url:url.href,meta:{ItemId:item.Id,MediaSourceId:src.Id,PlaySessionId:data.PlaySessionId||'',CanSeek:true,
    PlayMethod:viaHLS?'Transcode':'DirectPlay'}};
}
function report(action){
  if(!stream?.started||!token)return;
  if(!video.seeking&&Number.isFinite(video.currentTime))stream.ticks=Math.round(video.currentTime*1e7);
  const data={...stream.meta,PositionTicks:stream.ticks,IsPaused:video.paused};
  stream.last=Date.now();
  api('/Sessions/Playing'+action,data,{keepalive:action==='/Stopped'}).catch(()=>{});
}
function stopVideo(ended=false){
  ++playerId;
  if(stream?.started){
    report('/Stopped');
    item.UserData??={};
    item.UserData.PlaybackPositionTicks=ended?0:stream.ticks;
  }
  stream=null;
  video.onloadedmetadata=video.onplaying=video.ontimeupdate=video.onpause=video.onended=video.onerror=null;
  video.onwebkitcurrentplaybacktargetiswirelesschanged=null;
  if(video.hasAttribute('src')){video.pause();video.removeAttribute('src');video.load()}
  show('player',false);show('playOptions');show('playStatus',false);
  if(item)playLabel();
}
function status(s){show('playStatus');say('playStatus',s)}
function failed(){
  stopVideo();show('player');show('video',false);show('cast',false);show('stop',false);
  status($('original').checked?'Original format unavailable. Untick Use original file and try again.':'Stream unavailable. Try Use original file or the media site below.');
}
async function start(restart){
  stopVideo();const id=playerId,original=$('original').checked;
  const ticks=restart?0:item.UserData?.PlaybackPositionTicks||0;
  show('playOptions',false);show('player');show('video');show('cast');show('stop');
  $('cast').disabled=true;status('Preparing video…');scrollTo(0,0);
  try{
    const data=await api('/Items/'+encodeURIComponent(item.Id)+'/PlaybackInfo',original?{UserId:user.Id}:profile(),{signal:requests.signal});
    if(id!==playerId)return;
    const {url,meta}=playbackURL(data,original);
    stream={meta,ticks,started:false,last:0};
    video.onloadedmetadata=()=>{
      if(id!==playerId)return;
      if(ticks>0&&video.duration>ticks/1e7)video.currentTime=ticks/1e7;
      $('cast').disabled=false;
    };
    video.onplaying=()=>{
      if(id!==playerId)return;
      const first=!stream.started;stream.started=true;
      report(first?'':'/Progress');
      status(video.webkitCurrentPlaybackTargetIsWireless?'Playing with AirPlay':'Playing · Select AirPlay for a TV');
      $('cast').disabled=false;
    };
    video.onpause=()=>{if(!video.ended){report('/Progress');status('Paused')}};
    video.onended=()=>stopVideo(true);
    video.ontimeupdate=()=>{if(stream?.started&&Date.now()-stream.last>=12000)report('/Progress')};
    video.onerror=()=>{if(id===playerId)failed()};
    video.onwebkitcurrentplaybacktargetiswirelesschanged=()=>status(video.webkitCurrentPlaybackTargetIsWireless?'Playing with AirPlay':'Playing on this device');
    video.src=url;
    try{await video.play()}catch(e){
      if(id!==playerId)return;
      if(e.name==='NotAllowedError'||e.name==='AbortError')status('Tap ▶ on the video to play.');
      else failed();
    }
  }catch(e){if(id===playerId&&!expired(e))failed()}
}
$('play').onclick=()=>start(false);$('restart').onclick=()=>start(true);$('stop').onclick=()=>stopVideo();
$('cast').onclick=()=>{
  if(typeof video.webkitShowPlaybackTargetPicker==='function'){
    try{video.webkitShowPlaybackTargetPicker();return}catch{}
  }
  status('Use AirPlay in the video controls or Screen Mirroring in Control Centre.');
  $('help').open=true;
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)report('/Progress')});
window.addEventListener('pagehide',()=>{if(stream)stopVideo()});
})();
