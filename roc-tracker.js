/* ROC Analytics Collector 0.4.0 – opt-in, tab-scoped session only; no cookies or cross-site identities. */
(() => {
 'use strict';
 const script=document.currentScript;
 if(!script||window.ROCAnalytics)return;
 const endpoint=script.dataset.endpoint,site=script.dataset.site,details=script.dataset.errorDetails==='true';
 if(!endpoint||!site)return;
 let running=false,timer=null,sid=null,errorCount=0,loadSent=false,lastEvent=0;
 const storageKey='roc-analytics-session:'+site;
 function session(){
  try{const x=JSON.parse(sessionStorage.getItem(storageKey)||'null');if(x&&/^[a-f0-9]{32}$/.test(x.id)&&Number.isFinite(x.last)&&Date.now()-x.last>=0&&Date.now()-x.last<30*60000)return x.id}catch{}
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
 }
 function touch(){try{sessionStorage.setItem(storageKey,JSON.stringify({id:sid,last:Date.now()}))}catch{}}

 let target;
 try{const u=new URL(endpoint);if(u.protocol!=='https:'&&!(u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname)))return;target=new URL(u.href.replace(/\/$/,'')+'/collect');target.searchParams.set('site',site)}catch{return}
 function send(kind, extra={}){
  if(!running)return;
  if(lastEvent&&Date.now()-lastEvent>=30*60000)sid=session();
  lastEvent=Date.now();touch();
  fetch(target,{method:'POST',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'text/plain'},body:JSON.stringify({session:sid,kind,...extra}),keepalive:true}).catch(()=>{});
 }
 function redact(value){return String(value??'Browserfehler').slice(0,500).replace(/https?:\/\/[^\s]+/gi,'[URL]').replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[E-Mail]').replace(/\b[a-z0-9_=-]{24,}\b/gi,'[Wert]').replace(/[\r\n\t]+/g,' ').slice(0,160)}
 function error(event){if(running&&errorCount++<20)send('error',{message:details?redact(event.message||'Ressourcenfehler'):'Browserfehler'})}
 function rejected(event){if(running&&errorCount++<20)send('error',{message:details?redact(typeof event.reason==='string'?event.reason:event.reason?.message||'Promise-Fehler'):'Promise-Fehler'})}
 function pulse(){if(!document.hidden)send('heartbeat')}
 function load(){if(!running||loadSent)return;const n=performance.getEntriesByType('navigation')[0];if(n?.loadEventEnd>0){loadSent=true;send('load',{duration:Math.min(120000,Math.round(n.loadEventEnd))})}}
 function loaded(){setTimeout(load,0)}
 function start(){
  if(running)return;
  if(!window.crypto?.getRandomValues)return;
  sid=session();running=true;errorCount=0;loadSent=false;lastEvent=0;
  send('page');timer=setInterval(pulse,120000);
  document.addEventListener('visibilitychange',pulse);
  window.addEventListener('error',error,true);window.addEventListener('unhandledrejection',rejected);
  if(document.readyState==='complete')loaded();else window.addEventListener('load',loaded,{once:true});
 }
 function stop(){running=false;clearInterval(timer);document.removeEventListener('visibilitychange',pulse);window.removeEventListener('error',error,true);window.removeEventListener('unhandledrejection',rejected);window.removeEventListener('load',loaded);sid=null;try{sessionStorage.removeItem(storageKey)}catch{}}
 window.ROCAnalytics={start,stop};
 // Only explicit opt-in via site-controlled function/flag enables collection.
 const targetId=script.dataset.consentTarget;
 if(targetId){
  const mount=document.getElementById(targetId);
  if(mount){
   const info=document.createElement('span'), yes=document.createElement('button'), no=document.createElement('button');
   info.textContent='Optionale Besucherstatistik: Browser-Sitzung, Aufrufe, Ladezeit und allgemeine Fehler. ';
   yes.type=no.type='button';yes.textContent='Statistik erlauben';no.textContent='Statistik ablehnen / beenden';
   const consentKey='roc-analytics-consent:'+site;
   function choice(allow){
    try{if(allow)sessionStorage.setItem(consentKey,'yes');else sessionStorage.removeItem(consentKey)}catch{}
    if(allow)start();else stop();yes.disabled=allow;info.textContent=allow?'Optionale Besucherstatistik aktiv. ':'Optionale Besucherstatistik deaktiviert. ';
   }
   yes.addEventListener('click',()=>choice(true));no.addEventListener('click',()=>choice(false));
   mount.append(info,yes,no);
   try{if(sessionStorage.getItem(consentKey)==='yes')choice(true)}catch{}
  }
 }else if(window.ROC_ANALYTICS_ALLOWED===true)start();
})();
