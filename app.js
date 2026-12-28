"use strict";
const $=id=>document.getElementById(id);
const PASS_HASH_HEX="3c4ef966f728d7c0542941c369fbcdd089f8d7f7837b6d42dc2cbd6adaf68158";
const STORE="golden-kettle-rooms-v2";
const TYPES={
 gold:{label:"Osvětlení",color:"#9d762b",symbol:"💡",title:"Světlo"},
 green:{label:"Vypínače / ovládání",color:"#29825c",symbol:"V",title:"Vypínač"},
 gray:{label:"Zásuvky / technika",color:"#596867",symbol:"Z",title:"Zásuvka"},
 blue:{label:"Chlazení / klimatizace",color:"#338ba9",symbol:"❄",title:"Klimatizace"},
 red:{label:"Audio / signalizace",color:"#b44949",symbol:"♫",title:"Reproduktor"},
 pink:{label:"Kamery",color:"#a64e8e",symbol:"K",title:"Kamera"},
 orange:{label:"Topení / výčep",color:"#bc702a",symbol:"T",title:"Topení"},
 brown:{label:"Kávovar",color:"#855338",symbol:"☕",title:"Kávovar"},
 panel:{label:"Rozvaděče",color:"#bb4c37",symbol:"⚡",title:"Rozvaděč"},
 other:{label:"Ostatní",color:"#496d99",symbol:"X",title:"Zařízení"}
};
let rooms=JSON.parse(JSON.stringify(window.ORIGINAL_ROOMS)), activeId=rooms[0].id, editing=false, selectedId=null, moving=false, toastTimer, detailMarker=null;
let originalUrls=new Map(), boardUrls=new Map();
const room=()=>rooms.find(r=>r.id===activeId);
const type=m=>TYPES[m.category]||TYPES.other;
const uid=()=>globalThis.crypto?.randomUUID?.()||"id-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
function toast(message){$("toast").textContent=message;$("toast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("show"),3000)}
function validate(data){
 if(!Array.isArray(data)||data.length<1)throw Error("Záloha neobsahuje prostory.");
 const roomIds=new Set(), markerIds=new Set();
 return data.map(r=>{
  if(!r||typeof r.id!=="string"||!r.id||roomIds.has(r.id)||typeof r.name!=="string"||typeof r.image!=="string"||!Array.isArray(r.markers))throw Error("Neplatný prostor.");
  roomIds.add(r.id);
  return {id:r.id,name:r.name,image:r.image,markers:r.markers.map(m=>{
   if(!m||typeof m.id!=="string"||!m.id||markerIds.has(m.id)||!Number.isFinite(m.x)||!Number.isFinite(m.y)||m.x<0||m.y<0||m.x>100||m.y>100||typeof m.title!=="string")throw Error("Neplatný prvek.");
   markerIds.add(m.id);
   return {id:m.id,x:m.x,y:m.y,category:Object.hasOwn(TYPES,m.category)?m.category:"other",symbol:String(m.symbol||"X").slice(0,8),title:m.title,notes:String(m.notes||""),...(typeof m.image==="string"&&m.image?{image:m.image}:{})};
  })};
 });
}
function loadLocal(){try{const raw=localStorage.getItem(STORE);if(raw)rooms=validate(JSON.parse(raw));}catch(e){toast("Lokální data se nepodařilo načíst. Používám původní verzi.")}}
function persist(){try{localStorage.setItem(STORE,JSON.stringify(rooms));$("saveState").innerHTML="<i></i> Uloženo v prohlížeči";}catch(e){$("saveState").textContent="Neuloženo – exportuj zálohu";toast("Lokální uložení selhalo. Stáhni zálohu dat.")}}
function download(name,content,mime){const u=URL.createObjectURL(new Blob([content],{type:mime}));const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function imagePath(path){if(!path)return "";return path.split("/").map(encodeURIComponent).join("/")}
function option(el,value,label){const o=document.createElement("option");o.value=value;o.textContent=label;el.append(o)}
function populateSelects(){
 option($("categoryFilter"),"all","Všechny typy");
 for(const [key,t] of Object.entries(TYPES)){option($("categoryFilter"),key,t.label);option($("newCategory"),key,t.label)}
 $("newCategory").value="gold";
}
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
function setColor(el,m){el.style.setProperty("--marker",type(m).color)}
function icon(m){const el=node("span","dev-icon",m.symbol);setColor(el,m);return el}
function makeDevice(m,edit=false){
 const b=node("button","device"+(selectedId===m.id?" selected": ""));b.type="button";b.append(icon(m));
 const copy=node("div","dev-copy");copy.append(node("strong","",m.title),node("small","",type(m).label+(m.notes?" · "+m.notes.split("\n")[0]:"")));
 b.append(copy,node("span","dev-arrow","›"));
 b.onclick=()=>edit?selectEdit(m,true):showMarker(m,true);return b;
}
function renderNav(){
 $("roomTotal").textContent=rooms.length;
 $("roomNav").replaceChildren(...rooms.map(r=>{
  const b=node("button","nav-room"+(r.id===activeId?" active":""));b.type="button";
  b.append(node("span","room-dot"),node("span","",r.name),node("span","room-count",String(r.markers.length)));
  b.setAttribute("aria-current",r.id===activeId?"page":"false");b.onclick=()=>selectRoom(r.id);return b;
 }));
}
function filtered(){
 const cat=$("categoryFilter").value, q=$("search").value.trim().toLocaleLowerCase("cs");
 return room().markers.filter(m=>(cat==="all"||m.category===cat)&&(!q||[m.title,m.notes,m.symbol,type(m).label].join(" ").toLocaleLowerCase("cs").includes(q)));
}
function renderAll(){
 const r=room();renderNav();
 $("roomKicker").textContent="PROSTOR "+(rooms.indexOf(r)+1)+" / "+rooms.length;
 $("roomTitle").textContent=r.name;
 $("roomSub").textContent=r.markers.length?"Interaktivní mapa zařízení a technických údajů":"Tento prostor zatím nemá zaznamenané prvky.";
 $("fileName").textContent=r.image;
 $("metricMarkers").textContent=r.markers.length;
 $("metricPanels").textContent=r.markers.filter(m=>m.category==="panel").length;
 renderMarkers();renderLegend();renderList();
}
function renderLegend(){
 const present=Object.keys(TYPES).filter(c=>room().markers.some(m=>m.category===c));
 $("legend").replaceChildren(...present.map(c=>{
  const b=node("button",($("categoryFilter").value===c&&!editing)?"active":"");
  const dot=node("span","legend-dot");dot.style.setProperty("--marker",TYPES[c].color);b.append(dot,node("span","",TYPES[c].label));
  b.onclick=()=>{if(editing)return;$("categoryFilter").value=$("categoryFilter").value===c?"all":c;renderMarkers();renderLegend();renderList()};return b;
 }));
 if(!present.length)$("legend").append(node("span","muted","Žádné prvky"));
}
function renderList(){
 const list=filtered();
 $("visibleCount").textContent=(editing?room().markers.length:list.length);
 $("deviceList").replaceChildren(...list.map(m=>makeDevice(m)));
 if(!list.length)$("deviceList").append(node("p","empty-list",room().markers.length?"Nenalezeno žádné zařízení.":"V tomto prostoru zatím nejsou žádná zařízení."));
 $("editList").replaceChildren(...room().markers.map(m=>makeDevice(m,true)));
 if(!room().markers.length)$("editList").append(node("p","empty-list","Vlož první prvek kliknutím do půdorysu."));
}
function renderMarkers(){
 const list=editing?room().markers:filtered();
 $("mapMarkers").replaceChildren(...list.map(m=>{
  const b=node("button","marker"+(selectedId===m.id?" selected":""),m.symbol);
  b.type="button";b.style.left=m.x+"%";b.style.top=m.y+"%";setColor(b,m);
  b.title=m.title;b.setAttribute("aria-label",m.title);
  b.onclick=e=>{e.stopPropagation(); if(editing&&moving){moveMarker(m.x,m.y);return} editing?selectEdit(m,false):showMarker(m,false)};
  return b;
 }));
}
function selectRoom(id){
 activeId=id;selectedId=null;moving=false;$("search").value="";$("categoryFilter").value="all";$("sidebar").classList.remove("open");
 resetEditor();renderAll();loadPlan();
}
function selectById(id){return room().markers.find(m=>m.id===id)}
function showMarker(m,focus){selectedId=m.id;renderMarkers();renderList();if(focus)mapView.focusPoint(m.x,m.y);openDetail(m)}
function openDetail(m){
 detailMarker=m;
 $("detailType").textContent=type(m).label;$("detailTitle").textContent=m.title;
 $("detailBody").replaceChildren();
 if(m.notes)$("detailBody").append(node("p","detail-notes",m.notes));
 if(!m.notes&&!m.image)$("detailBody").append(node("p","detail-notes","Technické údaje zatím nejsou doplněny."));
 $("panelViewer").hidden=!m.image;$("detailDialog").classList.toggle("large",!!m.image);
 if(!$("detailDialog").open)$("detailDialog").showModal();
 if(m.image){const src=boardUrls.get(m.id)||imagePath(m.image);$("boardImage").alt=m.title;$("boardMissingText").textContent="Vlož soubor "+m.image+" do složky projektu nebo ho vyber níže.";$("openBoard").href=src;$("openBoard").hidden=true;boardView.load(src)}
}
function closeDetail(){if($("detailDialog").open)$("detailDialog").close();detailMarker=null}
function resetEditor(){
 selectedId=null;moving=false;$("newCategory").value="gold";$("newTitle").value="";$("newSymbol").value=TYPES.gold.symbol;$("newNotes").value="";$("newImage").value="";
 syncEditor();
}
function syncEditor(){
 const selected=!!selectedId;
 ["applyEdit","moveEdit","deleteEdit","cancelEdit"].forEach(id=>$(id).hidden=!selected);
 $("editorMessage").textContent=moving?"Klikni na nové umístění v půdorysu.":selected?"Uprav údaje, ulož změny nebo přemísti prvek.":"Vyber typ a klikni do půdorysu. Prvek se ihned uloží.";
 $("mapViewport").classList.toggle("placing",editing&&(!selected||moving));
}
function selectEdit(m,focus){selectedId=m.id;moving=false;$("newCategory").value=m.category;$("newTitle").value=m.title;$("newSymbol").value=m.symbol;$("newNotes").value=m.notes;$("newImage").value=m.image||"";syncEditor();renderMarkers();renderList();if(focus)mapView.focusPoint(m.x,m.y)}
function readEditor(){const c=$("newCategory").value;return {category:c,title:$("newTitle").value.trim()||TYPES[c].title,symbol:$("newSymbol").value.trim()||TYPES[c].symbol,notes:$("newNotes").value.trim(),image:$("newImage").value.trim()}}
function setEdit(enabled){
 editing=enabled;resetEditor();$("editToggle").classList.toggle("active",enabled);$("editToggle").textContent=enabled?"✓ Dokončit úpravy":"✎ Upravit plán";
 $("editHint").hidden=!enabled;$("browsePane").hidden=enabled;$("editorPane").hidden=!enabled;$("inspectorTitle").textContent=enabled?"Editor plánu":"Zařízení";syncEditor();renderAll();
}
function placeMarker(x,y){
 if(!editing||!mapView.ready)return;
 if(moving){moveMarker(x,y);return}
 if(selectedId)return;
 const e=readEditor(),m={id:uid(),x,y,category:e.category,symbol:e.symbol,title:e.title,notes:e.notes,...(e.image?{image:e.image}:{})};
 room().markers.push(m);persist();renderAll();toast("Prvek přidán");
}
function moveMarker(x,y){
 const m=selectById(selectedId);if(!m)return;
 m.x=x;m.y=y;moving=false;persist();renderAll();syncEditor();toast("Prvek přemístěn");
}
function setImageFromFile(file,map,identity,view){if(!file)return;if(!file.type.startsWith("image/")){toast("Vyber obrázek.");return}if(map.has(identity))URL.revokeObjectURL(map.get(identity));const u=URL.createObjectURL(file);map.set(identity,u);view.load(u);toast("Obrázek načten pro tuto relaci")}
function loadPlan(){const r=room();$("planImage").alt="Půdorys – "+r.name;$("missingText").textContent="Přidej "+r.image+" do složky projektu nebo ho vyber ručně." ;mapView.load(originalUrls.get(r.id)||imagePath(r.image),originalUrls.has(r.id)?null:window.PLAN_BOUNDS?.[r.image])}
class ZoomView {
 constructor(prefix,img,missing,onTap,onReady){
  this.viewport=$(prefix+"Viewport");this.stage=$(prefix+"Stage");this.img=img;this.missing=missing;this.label=$(prefix+"Zoom");this.onTap=onTap;this.onReady=onReady;this.ready=false;this.scale=1;this.fitScale=1;this.x=0;this.y=0;this.w=1;this.h=1;this.points=new Map();this.dragged=false;this.gesture=null;this.serial=0;
  $(prefix+"Plus").onclick=()=>this.zoom(1.35);$(prefix+"Minus").onclick=()=>this.zoom(1/1.35);$(prefix+"Fit").onclick=()=>this.fit();
  this.viewport.addEventListener("wheel",e=>{if(!this.ready||e.target.closest(".zoom-tools"))return;e.preventDefault();const p=this.local(e.clientX,e.clientY);this.zoom(Math.exp(-e.deltaY*.002),p.x,p.y)},{passive:false});
  this.viewport.addEventListener("pointerdown",e=>this.down(e));this.viewport.addEventListener("pointermove",e=>this.move(e));this.viewport.addEventListener("pointerup",e=>this.up(e));this.viewport.addEventListener("pointercancel",e=>this.up(e,true));this.viewport.addEventListener("lostpointercapture",e=>{if(this.points.has(e.pointerId))this.up(e,true)});
  this.viewport.addEventListener("dblclick",e=>{if(!this.ready||e.target.closest("button,.missing"))return;const p=this.local(e.clientX,e.clientY);this.zoom(1.8,p.x,p.y)});
  this.viewport.addEventListener("keydown",e=>{if(e.target!==this.viewport)return;if(e.key==="+"||e.key==="="){e.preventDefault();this.zoom(1.35)}else if(e.key==="-"){e.preventDefault();this.zoom(1/1.35)}else if(e.key==="0"){e.preventDefault();this.fit()}else if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)){e.preventDefault();this.x+=(e.key==="ArrowLeft"?40:e.key==="ArrowRight"?-40:0);this.y+=(e.key==="ArrowUp"?40:e.key==="ArrowDown"?-40:0);this.render()}});
  new ResizeObserver(()=>{if(this.ready&&this.viewport.clientWidth&&this.viewport.clientHeight)this.fit()}).observe(this.viewport);
 }
 load(src,bounds=null){
  this.bounds=bounds;this.ready=false;this.stage.hidden=true;this.missing.hidden=true;this.label.textContent="—";const serial=++this.serial;
  const source=new Image();
  source.onload=()=>{if(serial!==this.serial)return;this.img.src=src;this.w=source.naturalWidth;this.h=source.naturalHeight;this.ready=true;this.stage.hidden=false;this.missing.hidden=true;this.fit();this.onReady?.(true)};
  source.onerror=()=>{if(serial!==this.serial)return;this.img.removeAttribute("src");this.missing.hidden=false;this.onReady?.(false)};
  source.src=src;
 }
 local(x,y){const r=this.viewport.getBoundingClientRect();return {x:x-r.left,y:y-r.top}}
 fit(){
  if(!this.ready)return;
  const w=this.viewport.clientWidth,h=this.viewport.clientHeight;if(!w||!h)return;
  const margin=34;
  this.fullScale=Math.min((w-margin*2)/this.w,(h-margin*2)/this.h);
  let [x0,y0,x1,y1]=this.bounds&&this.w===3840&&this.h===2160?this.bounds:[0,0,this.w,this.h];
  if(this.bounds&&this.w===3840&&this.h===2160){const pad=50;x0=Math.max(0,x0-pad);y0=Math.max(0,y0-pad);x1=Math.min(this.w,x1+pad);y1=Math.min(this.h,y1+pad)}
  this.fitScale=Math.min((w-margin*2)/(x1-x0),(h-margin*2)/(y1-y0));
  if(!Number.isFinite(this.fitScale)||this.fitScale<=0)this.fitScale=1;
  this.scale=this.fitScale;this.x=w/2-(x0+x1)/2*this.scale;this.y=h/2-(y0+y1)/2*this.scale;this.render();
 }
 zoom(factor,ax=this.viewport.clientWidth/2,ay=this.viewport.clientHeight/2){
  if(!this.ready)return;
  const old=this.scale,next=Math.max((this.fullScale||this.fitScale)*.75,Math.min(this.fitScale*18,old*factor));
  this.x=ax-(ax-this.x)*next/old;this.y=ay-(ay-this.y)*next/old;this.scale=next;this.render();
 }
 render(){
  const vw=this.viewport.clientWidth,vh=this.viewport.clientHeight,w=this.w*this.scale,h=this.h*this.scale;
  this.x=w<=vw?(vw-w)/2:Math.min(30,Math.max(vw-w-30,this.x));
  this.y=h<=vh?(vh-h)/2:Math.min(30,Math.max(vh-h-30,this.y));
  this.stage.style.width=w+"px";this.stage.style.height=h+"px";this.stage.style.transform="translate("+this.x+"px,"+this.y+"px)";
  this.label.textContent=Math.round(this.scale/this.fitScale*100)+" %";
  this.stage.style.setProperty("--pin-size",Math.round(Math.max(19,Math.min(30,20*this.scale/this.fitScale)))+"px");
 }
 focusPoint(x,y){
  if(!this.ready)return;
  this.scale=Math.max(this.scale,this.fitScale*2);this.x=this.viewport.clientWidth/2-this.w*this.scale*x/100;this.y=this.viewport.clientHeight/2-this.h*this.scale*y/100;this.render();
 }
 down(e){
  if(!this.ready||e.button!==0||e.target.closest("button,.zoom-tools,.missing"))return;
  const p=this.local(e.clientX,e.clientY);this.points.set(e.pointerId,p);this.viewport.setPointerCapture(e.pointerId);this.viewport.classList.add("panning");
  if(this.points.size===1){this.dragged=false;this.gesture={p,start:p,x:this.x,y:this.y}}
  else if(this.points.size===2){this.dragged=true;this.startPinch()}
 }
 startPinch(){const [a,b]=this.points.values();this.gesture={dist:Math.hypot(a.x-b.x,a.y-b.y)||1,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2,scale:this.scale,x:this.x,y:this.y}}
 move(e){
  if(!this.points.has(e.pointerId))return;const p=this.local(e.clientX,e.clientY);this.points.set(e.pointerId,p);
  if(this.points.size===2){const [a,b]=this.points.values();const c={x:(a.x+b.x)/2,y:(a.y+b.y)/2};const g=this.gesture;const s=Math.max((this.fullScale||this.fitScale)*.75,Math.min(this.fitScale*18,g.scale*Math.hypot(a.x-b.x,a.y-b.y)/g.dist));this.scale=s;this.x=c.x-(g.cx-g.x)*s/g.scale;this.y=c.y-(g.cy-g.y)*s/g.scale;this.render()}
  else if(this.points.size===1){const g=this.gesture;if(Math.hypot(p.x-g.start.x,p.y-g.start.y)>5)this.dragged=true;if(this.dragged){this.x=g.x+p.x-g.start.x;this.y=g.y+p.y-g.start.y;this.render()}}
 }
 up(e,cancel=false){
  if(!this.points.has(e.pointerId))return;
  const p=this.local(e.clientX,e.clientY);const wasTap=this.points.size===1&&!this.dragged&&!cancel;this.points.delete(e.pointerId);
  if(this.points.size===1){const a=[...this.points.values()][0];this.gesture={start:a,x:this.x,y:this.y};this.dragged=true}
  else if(!this.points.size){this.viewport.classList.remove("panning");if(wasTap&&this.onTap){const x=(p.x-this.x)/(this.w*this.scale)*100,y=(p.y-this.y)/(this.h*this.scale)*100;if(x>=0&&x<=100&&y>=0&&y<=100)this.onTap(+x.toFixed(3),+y.toFixed(3))}}
 }
}
const mapView=new ZoomView("map",$("planImage"),$("planMissing"),placeMarker);
const boardView=new ZoomView("board",$("boardImage"),$("boardMissing"),null,ok=>{$("openBoard").hidden=!ok});
const refView=new ZoomView("ref",$("refImage"),$("refMissing"));
const referencePlans=window.REFERENCE_PLANS||[];
const suggestedReference={gt:1,schody:2,wc:3,stred:5,tanks:6,dolni:7,velky:8,pasaz:9,kuchyn:10,maly:12};
referencePlans.forEach((r,i)=>option($("referenceSelect"),String(i),r.title));
function loadReference(){const ref=referencePlans[Number($("referenceSelect").value)];if(!ref)return;$("refImage").alt=ref.title;const src=imagePath(ref.image);$("openReference").href=src;refView.load(src)}
$("referenceSelect").onchange=loadReference;
$("referencesOpen").onclick=()=>{if(!$("referencesDialog").open)$("referencesDialog").showModal();$("referenceSelect").value=String(suggestedReference[activeId]??0);loadReference()};
$("referencesClose").onclick=()=>$("referencesDialog").close();
function start(){
 loadLocal();populateSelects();$("login").hidden=true;$("app").hidden=false;selectRoom(rooms[0].id);
}
$("loginForm").addEventListener("submit",async e=>{
 e.preventDefault();const password=$("password").value;$("loginError").textContent="";
 try{if(!globalThis.crypto?.subtle)throw new Error("crypto");const hex=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(password))),b=>b.toString(16).padStart(2,"0")).join("");if(hex!==PASS_HASH_HEX){$("loginError").textContent="Nesprávné heslo.";return}$("password").value="";start()}
 catch(e){$("loginError").textContent="Otevři aplikaci přes HTTPS nebo localhost."}
});
$("menuToggle").onclick=()=>$("sidebar").classList.toggle("open");
$("search").oninput=$("categoryFilter").onchange=()=>{renderMarkers();renderLegend();renderList()};
$("clearFilter").onclick=()=>{$("categoryFilter").value="all";$("search").value="";renderMarkers();renderLegend();renderList()};
$("editToggle").onclick=()=>setEdit(!editing);
$("newCategory").onchange=()=>{$("newSymbol").value=TYPES[$("newCategory").value].symbol;if(!selectedId)$("newTitle").value=""};
$("applyEdit").onclick=()=>{const m=selectById(selectedId);if(!m)return;const data=readEditor();Object.assign(m,data);if(!data.image)delete m.image;persist();renderAll();toast("Změny uloženy")};
$("moveEdit").onclick=()=>{if(!mapView.ready){toast("Nejdřív načti půdorys.");return}moving=true;syncEditor();toast("Klikni na novou pozici")};
$("deleteEdit").onclick=()=>{const m=selectById(selectedId);if(!m||!confirm("Smazat prvek „"+m.title+"“?"))return;room().markers=room().markers.filter(x=>x.id!==m.id);resetEditor();persist();renderAll();toast("Prvek smazán")};
$("cancelEdit").onclick=()=>{resetEditor();renderAll()};
$("planFile").onchange=e=>{setImageFromFile(e.target.files[0],originalUrls,activeId,mapView);e.target.value=""};
$("boardFile").onchange=e=>{if(detailMarker){setImageFromFile(e.target.files[0],boardUrls,detailMarker.id,boardView);$("openBoard").href=boardUrls.get(detailMarker.id)||imagePath(detailMarker.image)}e.target.value=""};
$("detailClose").onclick=closeDetail;
$("detailDialog").addEventListener("click",e=>{if(e.target===$("detailDialog")){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDetail()}});
$("detailDialog").addEventListener("close",()=>{detailMarker=null});
$("mapFull").onclick=async()=>{const card=$("mapViewport").parentElement;if(document.fullscreenElement){await document.exitFullscreen();return}if(card.classList.contains("fullscreen-fallback")){card.classList.remove("fullscreen-fallback");return}try{if(!card.requestFullscreen)throw Error();await card.requestFullscreen()}catch(e){card.classList.add("fullscreen-fallback")}};
document.addEventListener("keydown",e=>{if(e.key==="Escape")$("mapViewport").parentElement.classList.remove("fullscreen-fallback")});
$("backupExport").onclick=()=>download("golden-kettle-data.json",JSON.stringify({version:2,rooms},null,2),"application/json");
$("backupImport").onclick=()=>$("backupFile").click();
$("backupFile").onchange=async e=>{const file=e.target.files[0];e.target.value="";if(!file)return;try{const data=JSON.parse(await file.text());const next=validate(Array.isArray(data)?data:data.rooms);if(!confirm("Nahradit aktuální data touto zálohou?"))return;rooms=next;persist();selectRoom(rooms[0].id);toast("Záloha načtena")}catch(err){toast("Zálohu nelze načíst: "+err.message)}};
$("webExport").onclick=()=>download("rooms.js","window.ORIGINAL_ROOMS = "+JSON.stringify(rooms,null,2)+";\n","application/javascript");
if("serviceWorker"in navigator&&location.protocol!=="file:")window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(e=>console.warn("Offline režim není dostupný",e)));
