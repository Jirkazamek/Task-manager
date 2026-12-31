/* Weekly save by email.
   An iPhone web app cannot run while it is closed, so the week is checked whenever the app is opened.
   With a sending link (the person's own Google Apps Script) the email goes out by itself;
   without one, the app prepares the file and the person sends it from Gmail. */
(function(){
"use strict";
var KEY="tm-weekly-v1", WEEK=7*24*3600*1000;
var LINK=/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;
var st={}, busy=false, note="", linkNote="";
try{st=JSON.parse(localStorage.getItem(KEY)||"{}")||{};}catch(e){}
function keep(){try{localStorage.setItem(KEY,JSON.stringify(st));}catch(e){}}

function isEmpty(){return !HABITS.length&&!EVENTS.length&&!FINISHED.length;}
/* a clock set back must not block saving for good */
function due(){return !!st.on&&!isEmpty()&&(!st.last||Date.now()-st.last>=WEEK||st.last>Date.now()+WEEK);}
function fileName(){return "task-manager-"+key(new Date())+".txt";}
function when(t){return new Date(t).toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"});}
function sent(text){st.last=Date.now(); keep(); note=text;}

async function auto(){
  if(busy) return;
  if(!navigator.onLine){note="You are offline. The save will be sent next time."; paint(); return;}
  busy=true; note="Sending the save\u2026"; paint();
  try{
    /* text/plain keeps this a simple request, which Apps Script needs */
    var r=await fetch(st.link,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({name:fileName(),text:JSON.stringify(getData())})});
    var a=JSON.parse(await r.text());
    if(!a.ok) throw new Error();
    sent("Save sent to your email.");
  }catch(e){note="The save could not be sent. The app will try again next time you open it.";}
  busy=false; paint();
}
async function byHand(){
  if(busy) return;
  var f=new File([JSON.stringify(getData())],fileName(),{type:"text/plain"});
  if(navigator.canShare&&navigator.canShare({files:[f]})){
    busy=true;
    try{await navigator.share({files:[f],title:"Task manager save"}); sent("Save handed over. Check that you sent the email.");}
    catch(e){note=e&&e.name==="AbortError"?"Nothing was sent.":"Sharing did not work. Please try again.";}
    busy=false;
  }else{
    var u=URL.createObjectURL(f), a=el("a"); a.href=u; a.download=f.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){URL.revokeObjectURL(u);},10000);
    sent("Save file downloaded. Attach it to an email.");
  }
  paint();
}
function send(){if(st.link) auto(); else byHand();}
function check(){if(due()&&st.link) auto(); else paint();}

/* ---- main screen: only shown when a save is waiting ---- */
var bar=el("div","panel savebar"); bar.hidden=true;
document.querySelector("#v-home .top").insertAdjacentElement("beforebegin",bar);
function paintBar(){
  bar.innerHTML=""; bar.hidden=!due()||busy;
  if(bar.hidden) return;
  bar.appendChild(el("p","",st.link?note||"Your weekly save is ready.":"Your weekly save is ready."+(st.email?" Send it to "+st.email+".":"")));
  var w=el("div","add"), b=el("button","",st.link?"Try again":"Send with Gmail"); b.type="button"; b.addEventListener("click",send);
  w.appendChild(b); bar.appendChild(w);
}

/* ---- settings ---- */
function field(p,id,label,type,value,hint){
  var l=el("label","",label), i=el("input"); l.htmlFor=id; i.id=id; i.type=type; i.value=value||""; i.placeholder=hint; i.autocomplete="off";
  i.setAttribute("autocapitalize","off"); i.spellcheck=false; p.appendChild(l); p.appendChild(i); return i;
}
function paintBox(){
  var box=document.getElementById("saveBox"); box.innerHTML="";
  box.appendChild(el("h2","sub","Weekly save by email"));
  var p=el("div","panel"); box.appendChild(p);
  var s=el("button","switch"); s.type="button"; s.setAttribute("role","switch"); s.setAttribute("aria-checked",st.on?"true":"false"); s.id="weeklySwitch";
  s.appendChild(el("span","","Email a save file every week")); s.appendChild(el("span","knob"));
  s.addEventListener("click",function(){st.on=!st.on; note=""; keep(); check(); document.getElementById("weeklySwitch").focus();});
  p.appendChild(s);
  if(!st.on){p.appendChild(el("p","","Your data is stored on this device only. Turn this on to keep a copy in your email.")); return;}
  var status=isEmpty()?"There is nothing to save yet.":!st.last?"No save has been sent yet.":"Last save: "+when(st.last)+". Next: "+when(st.last+WEEK)+", when you open the app.";
  p.appendChild(el("p","",status));
  if(note){var n=el("p","",note); n.setAttribute("role","status"); p.appendChild(n);}
  var w=el("div","add"), b=el("button","",st.link?"Send a save now":"Send a save with Gmail"); b.type="button"; b.disabled=busy||isEmpty(); b.addEventListener("click",send); w.appendChild(b); p.appendChild(w);
  if(!st.link){
    var m=field(p,"weeklyEmail","Your email address","email",st.email,"you@example.com");
    m.addEventListener("change",function(){st.email=m.value.trim(); keep(); paintBar();});
  }
  var k=field(p,"weeklyLink","Automatic sending link","url",st.link,"https://script.google.com/macros/s/\u2026/exec");
  k.addEventListener("change",function(){
    var v=k.value.trim();
    if(v&&!LINK.test(v)){linkNote="This is not a sending link. It starts with https://script.google.com/macros/s/ and ends with /exec."; delete st.link;}
    else{linkNote=""; if(v) st.link=v; else delete st.link;}
    note=""; keep(); var bad=linkNote&&v; check(); if(bad) document.getElementById("weeklyLink").value=v;
  });
  p.appendChild(el("p","",linkNote||(st.link?"Saves are emailed by your own Google script. Clear the link to send them yourself.":"Optional. With a link, saves are emailed without any taps.")));
}
function paint(){paintBar(); paintBox();}

window.onAppChange=function(){
  paintBar();
  if(!document.activeElement||!document.activeElement.closest("#saveBox")) paintBox();
};
document.addEventListener("visibilitychange",function(){if(!document.hidden&&due()) check();});
window.addEventListener("online",function(){if(due()) check();});
check();
if(navigator.storage&&navigator.storage.persist) navigator.storage.persist().catch(function(){});
if("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function(){});
})();
