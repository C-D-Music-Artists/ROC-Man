/* ROC Analytics 0.6.2 - all optional measurement starts only after permission. */
(() => {
 'use strict';
 const script=document.currentScript;
 if(!script||window.ROCAnalytics)return;
 const ds=script.dataset,site=ds.site,basic=ds.basic==='true',extended=ds.extended!=='false',geo=extended&&ds.geo==='true';
 if(!ds.endpoint||!site||(!basic&&!extended))return;
 let target;
 try{const u=new URL(ds.endpoint);if(u.protocol!=='https:'&&!(u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname)))return;target=new URL(u.href.replace(/\/$/,'')+'/collect');target.searchParams.set('site',site)}catch{return}
 const basicTarget=new URL(target.href);basicTarget.pathname=basicTarget.pathname.replace(/\/collect$/,'/collect/basic');
 let running=false,timer=null,sid=null,errorCount=0,loadSent=false,lastEvent=0,pageSent=false,basicSent=false,allowed=()=>true;
 const storageKey='roc-analytics-session:'+site;
 function session(){
  try{const x=JSON.parse(sessionStorage.getItem(storageKey)||'null');if(x&&/^[a-f0-9]{32}$/.test(x.id)&&Number.isFinite(x.last)&&Date.now()-x.last>=0&&Date.now()-x.last<30*60000)return x.id}catch{}
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
 }
 function touch(){try{sessionStorage.setItem(storageKey,JSON.stringify({id:sid,last:Date.now()}))}catch{}}
 function post(url,body){fetch(url,{method:'POST',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'text/plain'},body:JSON.stringify(body),keepalive:true}).catch(()=>{})}
 function send(kind,extra={}){
  if(!running||!extended||!allowed())return;
  if(lastEvent&&Date.now()-lastEvent>=30*60000)sid=session();
  lastEvent=Date.now();touch();post(target,{session:sid,kind,...extra});
 }
 function error(){if(running&&errorCount++<20)send('error',{message:'Browserfehler'})}
 function rejected(){if(running&&errorCount++<20)send('error',{message:'Promise-Fehler'})}
 function pulse(){if(!document.hidden)send('heartbeat')}
 function load(){if(!running||loadSent||!allowed())return;const n=performance.getEntriesByType('navigation')[0];if(n?.loadEventEnd>0){loadSent=true;send('load',{duration:Math.min(120000,Math.round(n.loadEventEnd))})}}
 function loaded(){setTimeout(load,0)}
 function start(){
  if(running||!allowed())return;
  running=true;
  if(basic&&!basicSent){basicSent=true;post(basicTarget,{kind:'page',consent:true})}
  if(!extended||!window.crypto?.getRandomValues)return;
  sid=session();errorCount=0;lastEvent=0;
  if(!pageSent){pageSent=true;send('page',geo?{geo:true}:{})}else send('heartbeat');
  timer=setInterval(pulse,120000);
  document.addEventListener('visibilitychange',pulse);
  window.addEventListener('error',error,true);window.addEventListener('unhandledrejection',rejected);
  if(document.readyState==='complete')loaded();else window.addEventListener('load',loaded,{once:true});
 }
 function stop(){
  const hadSession=!!sid;running=false;clearInterval(timer);timer=null;
  document.removeEventListener('visibilitychange',pulse);window.removeEventListener('error',error,true);window.removeEventListener('unhandledrejection',rejected);window.removeEventListener('load',loaded);
  sid=null;if(hadSession)try{sessionStorage.removeItem(storageKey)}catch{}
 }
 window.ROCAnalytics={start,stop};
 if(!ds.consentTarget){
  // External consent manager must explicitly call start/stop.
  if(window.ROC_ANALYTICS_ALLOWED===true)start();
  return;
 }
 // Built-in dialog; no inherited 0.4/0.5 session consent. New purposes require new choice.
 const mount=document.getElementById(ds.consentTarget);
 // The consent version deliberately stays 0.6: translating identical purposes
 // does not invalidate a previously stored choice or extend its expiry.
 const languageMode=['de','en'].includes(ds.privacyLang)?ds.privacyLang:(ds.privacyLang==='auto'||ds.privacyUrlDe!==undefined||ds.privacyUrlEn!==undefined?'auto':'de');
 let languageOverride=null;
 function normalizeLanguage(value){return /^de(?:[-_]|$)/i.test(String(value||'').trim())?'de':'en'}
 function detectLanguage(){return languageMode!=='auto'?languageMode:languageOverride||normalizeLanguage(document.documentElement?.lang||window.navigator?.language||'en')}
 let lang=detectLanguage();
 function policyURL(language){
  const localized=ds.privacyUrlDe!==undefined||ds.privacyUrlEn!==undefined;
  const raw=localized?(language==='de'?ds.privacyUrlDe:ds.privacyUrlEn):ds.privacyUrl;
  try{const u=new URL(raw||'',document.baseURI);if(raw&&['https:','http:'].includes(u.protocol)&&!u.username&&!u.password)return u.href}catch{}
  return null;
 }
 let privacyURL=policyURL(lang);
 const version=(ds.privacyVersion||'1').slice(0,40)+'|0.6|'+[basic,extended,geo].map(Number).join('');
 const consentKey='roc-privacy:'+site,ttl=180*86400000;
 let record=null;
 function valid(r){return r&&['allow','necessary'].includes(r.choice)&&r.version===version&&Number.isFinite(r.time)&&Date.now()>=r.time&&Date.now()-r.time<ttl}
 try{const r=JSON.parse(localStorage.getItem(consentKey)||'null');if(valid(r))record=r}catch{}
 allowed=()=>!!mount&&!!privacyURL&&valid(record)&&record.choice==='allow';
 if(!mount){return} // fail closed; an integration error cannot start the tracker
 const host=document.createElement('div');host.className='roc-privacy-host';mount.append(host);
 // Isolated styles protect the dialog from the site's global button/text rules.
 const root=host.attachShadow?host.attachShadow({mode:'open'}):host;
 // Visual choices do not change the consent fingerprint or its expiry.
 const position=ds.privacyPosition==='corner'?'corner':'center';
 const launcherMode=ds.privacyLauncher==='floating'?'floating':'footer';
 const theme=ds.privacyTheme==='light'?'light':'dark';
 const accent=/^#[0-9a-f]{6}$/i.test(ds.privacyAccent||'')?ds.privacyAccent:'#59dcca';
 const style=document.createElement('style');style.textContent=`
 :host{all:initial;color-scheme:normal} .roc-privacy-ui{--bg:#181a1d;--fg:#f1f3f5;--muted:#c0c6ce;--line:#555b65;--button:#25282d;--accent:${accent};font:15px/1.5 system-ui,-apple-system,sans-serif;color:var(--fg);box-sizing:border-box;text-align:left}
 .roc-privacy-ui.light{--bg:#fff;--fg:#18212b;--muted:#475664;--line:#a0a9b5;--button:#eef2f6}
 .roc-privacy-ui *, .roc-privacy-ui *::before,.roc-privacy-ui *::after{box-sizing:border-box}
 .roc-privacy-ui [hidden]{display:none!important}
 .roc-privacy-ui .panel{position:fixed;z-index:2147483646;inset:auto 16px 16px auto;width:min(540px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-top:3px solid var(--accent);border-radius:16px;padding:22px;box-shadow:0 12px 50px #0005}
 .roc-privacy-ui h2{font:700 19px/1.3 system-ui;margin:0 0 12px;overflow-wrap:anywhere;color:var(--fg)}
 .roc-privacy-ui p{margin:0 0 14px;color:var(--muted);font:inherit}
 .roc-privacy-ui .row{padding:12px 0;border-top:1px solid var(--line)}
 .roc-privacy-ui strong{font:650 15px/1.4 system-ui;color:var(--fg)}
 .roc-privacy-ui .sub{display:block;color:var(--muted);font:13px/1.5 system-ui;margin-top:3px}
 .roc-privacy-ui .tag{float:right;font:600 12px/1.5 system-ui;color:var(--fg);border:1px solid var(--line);border-radius:12px;padding:1px 9px;margin-left:10px}
 .roc-privacy-ui .actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0 13px}
 .roc-privacy-ui button{appearance:none;min-height:44px;background:var(--button);color:var(--fg);border:1px solid var(--line);border-radius:9px;padding:10px;font:600 14px/1.35 system-ui;cursor:pointer;text-align:center;white-space:normal}
 .roc-privacy-ui button:hover{border-color:var(--accent)} .roc-privacy-ui button:disabled{opacity:.55;cursor:not-allowed}
 .roc-privacy-ui button:focus-visible,.roc-privacy-ui a:focus-visible{outline:2px solid var(--fg);outline-offset:3px}
 .roc-privacy-ui a{color:var(--fg);text-decoration:underline;text-underline-offset:2px}
 .roc-privacy-ui .footer{font:12px/1.5 system-ui;color:var(--muted);margin:0}
 .roc-privacy-ui .launcher{position:fixed;z-index:2147483645;bottom:12px;right:12px;font-size:12px;min-height:38px;box-shadow:0 2px 12px #0003}
 .roc-privacy-ui.center .panel{inset:50% auto auto 50%;transform:translate(-50%,-50%);max-height:calc(100dvh - 32px);box-shadow:0 12px 70px #0009}
 .roc-privacy-ui.footer-link{text-align:center}.roc-privacy-ui.footer-link .panel{text-align:left}
 .roc-privacy-ui.footer-link .launcher{position:static;display:inline-block;min-height:44px;background:transparent;border:0;box-shadow:none;padding:10px 12px;color:var(--fg);text-decoration:underline;text-underline-offset:3px;font-size:13px}
 .roc-privacy-ui.footer-link .launcher:hover{text-decoration-thickness:2px}
 @media(max-width:420px){.roc-privacy-ui .panel{padding:16px;inset:auto 8px 8px auto;width:calc(100vw - 16px);max-height:calc(100vh - 16px)}.roc-privacy-ui.center .panel{inset:50% auto auto 50%;max-height:calc(100dvh - 16px)}.roc-privacy-ui .actions{gap:7px}.roc-privacy-ui button{padding:9px 5px}}
 `;
 const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e};
 const translations={
  de:{title:'Datenschutz',region:'Datenschutzeinstellungen',intro:'Wir möchten verstehen, wie unsere Webseite genutzt wird, um Inhalte und technische Qualität zu verbessern.',necessary:'Notwendige Funktionen',active:'Immer aktiv',operation:'Technischer Betrieb der Webseite',optional:'Optionale Besucherstatistik',voluntary:'Freiwillig',extended:'Seitenaufrufe, Browser-Sitzungen, Ladezeit und allgemeine Fehler',geo:' sowie das ungefähre Zugriffsland',basicExtra:'; zusätzliche Basis-Aufrufzählung',basic:'Tages-Aufrufe ohne Besucherkennung',yes:'Statistik erlauben',no:'Nur notwendige',settings:'Datenschutz-Einstellungen',stored:'Entscheidung 180 Tage gespeichert. Jederzeit änderbar. ',policy:'Datenschutzhinweise',missing:'Datenschutzhinweise für diese Sprache fehlen. Statistik kann nicht aktiviert werden.',allowed:'Statistik freigegeben.',denied:'Nur notwendige Funktionen gewählt.',ask:'Bitte entscheide, ob du die Statistik erlaubst.'},
  en:{title:'Privacy',region:'Privacy settings',intro:'We would like to understand how our website is used so we can improve its content and technical quality.',necessary:'Necessary functions',active:'Always active',operation:'Technical operation of the website',optional:'Optional visitor analytics',voluntary:'Optional',extended:'Page views, browser sessions, loading time and general errors',geo:' as well as the approximate country of access',basicExtra:'; additional basic page-view counting',basic:'Daily page views without a visitor identifier',yes:'Allow analytics',no:'Necessary only',settings:'Privacy settings',stored:'Your choice is saved for 180 days. You can change it at any time. ',policy:'Privacy notice',missing:'The privacy notice for this language is missing. Analytics cannot be enabled.',allowed:'Analytics enabled.',denied:'Necessary functions only.',ask:'Please choose whether to allow analytics.'}
 };
 const ui=el('div','roc-privacy-ui '+theme+' '+position+(launcherMode==='footer'?' footer-link':'')),panel=el('section','panel'),title=el('h2','');
 panel.setAttribute('role','region');
 const intro=el('p','');
 function row(){const x=el('div','row'),tag=el('span','tag'),label=el('strong',''),description=el('span','sub');x.append(tag,label,description);return {x,tag,label,description}}
 const necessary=row(),optional=row();
 const actions=el('div','actions'),yes=el('button',''),no=el('button',''),launcher=el('button','launcher');
 yes.type=no.type=launcher.type='button';actions.append(yes,no);
 const status=el('p','footer','');status.setAttribute('role','status');
 const foot=el('p','footer'),footText=el('span',''),link=el('a','');foot.append(footText,link);
 panel.append(title,intro,necessary.x,optional.x,actions,status,foot);ui.append(panel,launcher);root.append(style,ui);
 function updateText(){
  const t=translations[lang];ui.lang=lang;title.textContent=(ds.privacyName||site)+' · '+t.title;panel.setAttribute('aria-label',t.region);intro.textContent=t.intro;
  necessary.label.textContent=t.necessary;necessary.tag.textContent=t.active;necessary.description.textContent=t.operation;
  optional.label.textContent=t.optional;optional.tag.textContent=t.voluntary;optional.description.textContent=extended?t.extended+(geo?t.geo:'')+(basic?t.basicExtra:''):t.basic;
  yes.textContent=t.yes;no.textContent=t.no;launcher.textContent=t.settings;yes.disabled=!privacyURL;
  footText.textContent=privacyURL?t.stored:t.missing;link.textContent=t.policy;link.hidden=!privacyURL;link.href=privacyURL||'';
 }
 function languageChanged(){
  const next=detectLanguage(),nextURL=policyURL(next);
  if(next===lang&&nextURL===privacyURL)return;
  // Do not write, renew, or invalidate the consent record for a translation.
  const wasOpen=!panel.hidden;lang=next;privacyURL=nextURL;updateText();apply(wasOpen);
 }
 updateText();
 function show(open,focus=false){panel.hidden=!open;launcher.hidden=open;launcher.setAttribute('aria-expanded',String(open));if(focus)(open?(yes.disabled?no:yes):launcher).focus()}
 function apply(open=false){
  if(allowed())start();else stop();
  const t=translations[lang];status.textContent=valid(record)?(record.choice==='allow'?(privacyURL?t.allowed:t.missing):t.denied):t.ask;
  show(open||!valid(record)||(record.choice==='allow'&&!privacyURL));
 }
 function choose(choice){
  if(choice==='allow'&&!privacyURL)return;
  record={choice,version,time:Date.now()};
  try{localStorage.setItem(consentKey,JSON.stringify(record))}catch{}
  apply();if(panel.hidden)launcher.focus({preventScroll:true});
 }
 yes.addEventListener('click',()=>choose('allow'));no.addEventListener('click',()=>choose('necessary'));
 launcher.addEventListener('click',()=>show(true,true));
 // An integrated manager cannot be bypassed via the external API or old global flag.
 window.ROCAnalytics={start(){if(allowed())start()},stop(){choose('necessary')},settings(){show(true,true)},setLanguage(value){if(languageMode!=='auto')return;languageOverride=value==='auto'?null:normalizeLanguage(value);languageChanged()}};
 window.addEventListener('storage',e=>{if(e.key!==consentKey&&e.key!==null)return;try{const r=JSON.parse(localStorage.getItem(consentKey)||'null');record=valid(r)?r:null}catch{record=null}apply()});
 function recheck(){languageChanged();if(!valid(record)){record=null;apply()}}
 if(languageMode==='auto'&&document.documentElement&&typeof MutationObserver==='function'){const observer=new MutationObserver(languageChanged);observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']})}
 window.addEventListener('focus',recheck);document.addEventListener('visibilitychange',recheck);
 // Expiry also stops collection in an idle open tab. Every event checks validity.
 setInterval(recheck,60000);
 apply();
})();
