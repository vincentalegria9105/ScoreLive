// ScoreLive: la sintaxis se valida en CI antes de empaquetar la APK.
const $=s=>document.querySelector(s);
const leagues={
 soccer:[["eng.1","Premier League"],["esp.1","LaLiga"],["ger.1","Bundesliga"],["ita.1","Serie A"],["fra.1","Ligue 1"],["eng.fa","FA Cup · Inglaterra"],["esp.copa_del_rey","Copa del Rey · España"],["ita.coppa_italia","Coppa Italia · Italia"],["ger.dfb_pokal","DFB-Pokal · Alemania"],["fra.coupe_de_france","Copa de Francia"],["ned.1","Eredivisie"],["por.1","Primeira Liga"],["bel.1","Pro League"],["tur.1","Super Lig"],["sco.1","Scottish Premiership"],["uefa.champions","Champions League"],["uefa.europa","Europa League"],["uefa.europa.conf","Conference League"],["eng.2","Championship"],["esp.2","LaLiga 2"],["ger.2","2. Bundesliga"],["ita.2","Serie B"],["fra.2","Ligue 2"],["ned.2","Eerste Divisie"],["eng.3","League One · Inglaterra"],["eng.4","League Two · Inglaterra"],["ger.3","3. Liga · Alemania"],["ita.3","Serie C · Italia"],["fra.3","National · Francia"],["ksa.1","Liga Profesional Saudí"],["afc.champions","Champions League Asiática"],["por.2","Liga Portugal 2"],["arg.2","Primera Nacional · Argentina"],["mex.2","Liga de Expansión · México"],["usa.usl.1","USL Championship · EE. UU."],["jpn.2","J2 League · Japón"],["bra.1","Brasil · Série A"],["bra.2","Brasil · Série B"],["arg.1","Argentina · Primera"]],
 baseball:[["mlb","Major League Baseball"]],
 basketball:[["nba","NBA"],["wnba","WNBA"],["euroleague","EuroLeague"]]
};
let sport="soccer",games=[],currentGame=null,currentSummary=null,summaryCache={},loadSequence=0,selectedDate=new Date(),activeDetailTab="overview",liveOnly=false,activeLeagueOnly=false,possessionSnapshots={},favorites=(()=>{try{const saved=JSON.parse(localStorage.getItem("sl-favorites")||"[]");return Array.isArray(saved)?saved:[]}catch(e){return[]}})(),favoriteCatalog=[],favoriteFixtureCache={},favoriteCatalogLoading=false,followedLeagues=(()=>{try{return JSON.parse(localStorage.getItem("sl-followed-leagues")||"[]")}catch(e){return[]}})(),activeFollowingTab="teams",followingEditing=false,newsCache={},sportApiKey=localStorage.getItem("sl-sportapi-key")||"",sportApiCache={};
function dateKey(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("");}
function dateISO(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
function shiftMonth(delta){
 const d=new Date(selectedDate),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+delta);
 const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(day,last));selectedDate=d;
 renderDateStrip();load();
}
function renderDateStrip(){
 const el=$("#datePicker");if(!el)return;
 const monthName=selectedDate.toLocaleDateString("es",{month:"long",year:"numeric"});
 const todayKey=dateISO(new Date()),start=new Date(selectedDate);start.setDate(start.getDate()-3);
 const days=Array.from({length:7},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);return d;});
 el.innerHTML='<div class="calendar-monthbar"><button type="button" class="month-arrow" id="datePrev" aria-label="Siete días anteriores">‹</button><b>'+monthName.toUpperCase()+'</b><button type="button" class="month-arrow" id="dateNext" aria-label="Siete días siguientes">›</button></div><div class="calendar-days">'+days.map(d=>{const key=dateISO(d),active=key===dateISO(selectedDate),today=key===todayKey;return '<button class="day-chip '+(active?"active":"")+'" data-date="'+key+'"><b>'+(today?"HOY":d.toLocaleDateString("es",{weekday:"short"}).replace(".","").toUpperCase())+'</b><span>'+String(d.getDate()).padStart(2,"0")+'</span></button>'}).join("")+'</div>';
 $("#datePrev").onclick=()=>{selectedDate=new Date(selectedDate);selectedDate.setDate(selectedDate.getDate()-7);renderDateStrip();load()};
 $("#dateNext").onclick=()=>{selectedDate=new Date(selectedDate);selectedDate.setDate(selectedDate.getDate()+7);renderDateStrip();load()};
 el.querySelectorAll("[data-date]").forEach(b=>b.onclick=()=>{selectedDate=new Date(b.dataset.date+"T12:00:00");renderDateStrip();load()});
 const active=el.querySelector(".day-chip.active");if(active)active.scrollIntoView({block:"nearest",inline:"center"});
 const longDate=selectedDate.toLocaleDateString("es",{weekday:"long",day:"numeric",month:"long"}),dateLabel=$("#dateLine"),titleDate=$("#homeDateTitle");if(dateLabel)dateLabel.textContent="PARTIDOS · "+longDate.toUpperCase();if(titleDate)titleDate.textContent=dateISO(selectedDate)===todayKey?"de hoy":selectedDate.toLocaleDateString("es",{day:"numeric",month:"short"});
}
const colors=["#b7f34a","#ffd43b","#4b9cff","#ff555d","#ff8b42","#b08b45","#a77bff","#ff75b7"];
const sportPath=()=>sport==="baseball"?"baseball/mlb":sport==="basketball"?"basketball/"+$("#league").value:"soccer/"+$("#league").value;
function setColor(c){document.documentElement.style.setProperty("--accent",c);localStorage.setItem("sl-color",c);document.querySelectorAll(".swatch").forEach(b=>b.classList.toggle("selected",b.dataset.c===c))}

function applyTheme(theme){
 document.body.classList.toggle("light",theme==="light");
 document.body.classList.toggle("amoled",theme==="amoled");
 localStorage.setItem("sl-theme",theme);
 const sel=$("#themeSelect");if(sel)sel.value=theme;
}
const uiText={
 es:{home:"Partidos",news:"Noticias",leagues:"Ligas",favorites:"Siguiendo",settings:"Más",settingsTitle:"Configuración",appearance:"Apariencia",accent:"Color de la aplicación",theme:"Tema",language:"Idioma",support:"Ayuda y soporte",type:"Tipo de reporte",details:"Cuéntanos qué ocurrió",send:"Enviar reporte",directory:"Equipos de esta competición",hint:"Describe el error o tu sugerencia. Se abrirá GitHub para enviar el reporte.",league:"Competición",refresh:"Actualizar"},
 en:{home:"Matches",news:"News",leagues:"Leagues",favorites:"Following",settings:"More",settingsTitle:"Settings",appearance:"Appearance",accent:"App color",theme:"Theme",language:"Language",support:"Help & support",type:"Report type",details:"Tell us what happened",send:"Send report",directory:"Teams in this competition",hint:"Describe the issue or suggestion. GitHub will open so you can submit it.",league:"Competition",refresh:"Refresh"},
 pt:{home:"Jogos",news:"Notícias",leagues:"Ligas",favorites:"Seguindo",settings:"Mais",settingsTitle:"Configurações",appearance:"Aparência",accent:"Cor do aplicativo",theme:"Tema",language:"Idioma",support:"Ajuda e suporte",type:"Tipo de relato",details:"Conte o que aconteceu",send:"Enviar relato",directory:"Equipes desta competição",hint:"Descreva o erro ou sugestão. O GitHub será aberto para enviar o relato.",league:"Competição",refresh:"Atualizar"}
};
function applyLanguage(lang){
 if(!uiText[lang])lang="es";
 localStorage.setItem("sl-language",lang);document.documentElement.lang=lang;
 const t=uiText[lang]||uiText.es,english=lang==="en",portuguese=lang==="pt";
 const put=(id,value)=>{const el=$("#"+id);if(el)el.textContent=value;};
 put("navHome",t.home);put("navNews",t.news);put("navLeagues",t.leagues);put("navFavorites",t.favorites);put("navSettings",t.settings);
 put("settingsTitle",t.settingsTitle);put("appearanceTitle",t.appearance);put("accentLabel",t.accent);
 put("themeLabel",t.theme);put("languageLabel",t.language);put("supportTitle",t.support);
 put("reportTypeLabel",t.type);put("reportTextLabel",t.details);put("sendFeedback",t.send);
 put("directoryTitle",t.directory);put("feedbackHint",t.hint);
 const brand=document.querySelector(".brand small");if(brand)brand.textContent=english?"LIVE SPORTS":portuguese?"ESPORTES AO VIVO":"DEPORTES EN DIRECTO";
 const eyebrow=document.querySelector(".home-heading .eyebrow");if(eyebrow)eyebrow.textContent=english?"SCORE CENTER":portuguese?"CENTRO DE RESULTADOS":"CENTRO DE MARCADORES";
 const hero=document.querySelector(".home-heading h1");if(hero)hero.firstChild.textContent=english?"Matches ":portuguese?"Jogos ":"Partidos ";
 
 const leagueLabel=document.querySelector('label[for="league"]');if(leagueLabel)leagueLabel.textContent=t.league;
 const refresh=$("#refresh");if(refresh)refresh.textContent=t.refresh;
 const live=$("#liveOnlyBtn");if(live&&!live.classList.contains("active"))live.textContent=english?"● LIVE":portuguese?"● AO VIVO":"● EN VIVO";
 const date=$("#dateLine");if(date)date.textContent=english?"MATCHES FOR SELECTED DAY":portuguese?"JOGOS DO DIA SELECIONADO":"PARTIDOS DEL DÍA SELECCIONADO";
 const sportLabels=english?["SOCCER","BASEBALL","NBA","EUROLEAGUE"]:portuguese?["FUTEBOL","BEISEBOL","NBA","EUROLIGA"]:["FÚTBOL","BÉISBOL","NBA","EUROLIGA"];
 document.querySelectorAll("[data-sport] b").forEach((el,i)=>{if(sportLabels[i])el.textContent=sportLabels[i]});
 const search=$("#favoriteSearch");if(search)search.placeholder=english?"Search team or league…":portuguese?"Buscar equipe ou liga…":"Buscar equipo o liga…";
 const allOption=$("#favoriteLeagues option[value='all']");if(allOption)allOption.textContent=english?"All leagues":portuguese?"Todas as ligas":"Todas las ligas";
 const note=document.querySelector(".note p");if(note)note.textContent=english?"Scores depend on data-provider availability. Lineups and advanced statistics appear when reliable data is available.":portuguese?"Os resultados dependem da disponibilidade dos provedores de dados. Escalações e estatísticas avançadas aparecem quando houver dados confiáveis.":"Los marcadores dependen de la disponibilidad de los proveedores de datos. Las alineaciones y estadísticas avanzadas se mostrarán cuando exista una fuente fiable.";
}

function sendFeedback(){
 const type=$("#feedbackType").value,detail=$("#feedbackText").value.trim();
 if(!detail){$("#feedbackText").focus();return;}
 const title="[ScoreLive] "+type+": "+detail.slice(0,65);
 const body="Tipo: "+type+"\n\nDescripción:\n"+detail+"\n\nVersión: 1.0\nIdioma: "+(localStorage.getItem("sl-language")||"es")+"\nTema: "+(localStorage.getItem("sl-theme")||"dark")+"\nPlataforma: "+navigator.userAgent+"\nConexión: "+(navigator.onLine?"online":"offline");
 const url="https://github.com/vincentalegria9105/ScoreLive/issues/new?title="+encodeURIComponent(title)+"&body="+encodeURIComponent(body);
 window.open(url,"_blank","noopener");
}

function updateNetworkStatus(message){
 let bar=$("#networkStatus");
 if(!bar){bar=document.createElement("div");bar.id="networkStatus";bar.setAttribute("role","status");document.querySelector("header").insertAdjacentElement("afterend",bar)}
 if(!navigator.onLine){bar.textContent="⚠ SIN CONEXIÓN A INTERNET · Comprueba tu Wi-Fi o datos móviles";bar.className="network-status offline"}
 else if(message){bar.textContent="⚠ "+message;bar.className="network-status limited"}
 else{bar.textContent="✓ CONECTADO A INTERNET";bar.className="network-status online"}
}
function init(){
 updateNetworkStatus();
 window.addEventListener("offline",()=>{updateNetworkStatus();$("#games").innerHTML="<div class=empty>Estás sin conexión a internet. Conéctate para consultar los marcadores en directo.</div>"});
 window.addEventListener("online",()=>{updateNetworkStatus();load()});
 const saved=localStorage.getItem("sl-color");if(saved)setColor(saved);
 applyTheme(localStorage.getItem("sl-theme")||"dark");applyLanguage(localStorage.getItem("sl-language")||"es");
 $("#dateLine").textContent="PARTIDOS DEL DÍA SELECCIONADO";renderDateStrip();
 $("#liveOnlyBtn").onclick=()=>{liveOnly=!liveOnly;document.body.classList.toggle("live-mode",liveOnly);$("#liveOnlyBtn").classList.toggle("active",liveOnly);$("#liveOnlyBtn").textContent=liveOnly?"● TODOS LOS DEPORTES EN VIVO · TOCAR PARA QUITAR":"● EN VIVO";load()};
 $("#league").onchange=()=>{activeLeagueOnly=true;renderHomeTeams();document.querySelectorAll("[data-sport]").forEach(b=>b.classList.toggle("active",b.dataset.sport===sport&&b.dataset.league===$("#league").value));load()};$("#refresh").onclick=load;document.querySelectorAll("[data-sport]").forEach(b=>b.onclick=()=>{sport=b.dataset.sport;activeLeagueOnly=!!b.dataset.league;liveOnly=false;document.body.classList.remove("live-mode");$("#liveOnlyBtn").classList.remove("active");$("#liveOnlyBtn").textContent="● EN VIVO";fillLeagues();$("#league").value=b.dataset.league||leagues[sport][0][0];document.querySelectorAll("[data-sport]").forEach(x=>x.classList.toggle("active",x===b));renderHomeTeams();load()});
 $("#themeBtn").onclick=()=>applyTheme(document.body.classList.contains("light")?"dark":"light");
 $("#settingsBtn").onclick=()=>showPage("settingsPage");
 $("#themeSelect").value=localStorage.getItem("sl-theme")||"dark";
 $("#themeSelect").onchange=e=>applyTheme(e.target.value);
 $("#languageSelect").value=localStorage.getItem("sl-language")||"es";
 $("#languageSelect").onchange=e=>applyLanguage(e.target.value);
 $("#sendFeedback").onclick=sendFeedback;$("#saveSportApiKey")?.addEventListener("click",saveSportApiKey);
 $("#close").onclick=()=>{$("#modal").classList.add("hidden");document.body.style.overflow=""};
 $("#swatches").innerHTML=colors.map(c=>'<button class="swatch" style="background:'+c+'" data-c="'+c+'" aria-label="Color"></button>').join("");
 document.querySelectorAll(".swatch").forEach(b=>b.onclick=()=>setColor(b.dataset.c));
 $("#detail").addEventListener("click",e=>{const b=e.target.closest("[data-tab]");if(b)showTab(b.dataset.tab)});
 $("#bottomNav").addEventListener("click",e=>{const b=e.target.closest("[data-page]");if(b)showPage(b.dataset.page)});$("#leagueHubSearch")?.addEventListener("input",renderLeagueHub);document.querySelectorAll("[data-follow-tab]").forEach(b=>b.onclick=()=>{activeFollowingTab=b.dataset.followTab;renderFollowingPage()});$("#editFollowing")?.addEventListener("click",()=>{followingEditing=!followingEditing;$("#editFollowing").textContent=followingEditing?"Listo":"Editar";renderFollowingPage();renderFavoriteCatalog()});
 $("#favoriteSearch").addEventListener("input",renderFavoriteCatalog);
 $("#favoriteLeagues").addEventListener("change",renderFavoriteCatalog);
 fillLeagues();renderHomeTeams();if($("#sportApiKeyInput"))$("#sportApiKeyInput").value=sportApiKey;$("#favoriteLeagues").innerHTML='<option value="all">Todas las ligas</option>'+Object.entries(leagues).flatMap(([sp,arr])=>arr.map(([id,n])=>'<option value="'+sp+"|"+id+'">'+n+'</option>')).join("");renderDateStrip();renderFavoriteLeagueDirectory();load();loadFavoriteCatalog();
 // Actualiza los marcadores automáticamente mientras la app está visible.
 setInterval(()=>{if(!document.hidden){load().then(()=>refreshOpenMatch())}},120000);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)load()});
 if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
}
function leagueFlag(id){const map={"eng":"\u{1F3F4}\u{E0067}\u{E006E}\u{E0067}\u{E006C}\u{E007F}","ksa":"🇸🇦","esp":"🇪🇸","ger":"🇩🇪","ita":"🇮🇹","fra":"🇫🇷","ned":"🇳🇱","por":"🇵🇹","bel":"🇧🇪","tur":"🇹🇷","sco":"\u{1F3F4}\u{E0067}\u{E0073}\u{E0063}\u{E0074}\u{E007F}","uefa":"🇪🇺","arg":"🇦🇷","mex":"🇲🇽","usa":"🇺🇸","jpn":"🇯🇵","bra":"🇧🇷","mlb":"🇺🇸","nba":"🇺🇸","wnba":"🇺🇸","euroleague":"🇪🇺"};return map[String(id).split(".")[0]]||"🌍"}
function fillLeagues(){$("#league").innerHTML=leagues[sport].map(([v,n])=>'<option value="'+v+'">'+leagueFlag(v)+' '+n+'</option>').join("")}
function selectSport(next){sport=next;liveOnly=false;$("#liveOnlyBtn").classList.remove("active");$("#liveOnlyBtn").textContent="● EN VIVO";document.querySelectorAll("[data-sport]").forEach(b=>b.classList.toggle("active",b.dataset.sport===sport));fillLeagues();load()}
function apiBase(){return "https://site.api.espn.com/apis/site/v2/sports/"+sportPath()}
async function fetchWithTimeout(url,options={},ms=12000){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);try{return await fetch(url,{...options,signal:controller.signal})}finally{clearTimeout(timer)}}
async function sportApiRequest(path,cacheSeconds=90){
 const key=sportApiKey.trim();if(!key)throw Error("Falta la clave gratuita de SportAPI");
 const cached=sportApiCache[path];if(cached&&Date.now()-cached.time<cacheSeconds*1000)return cached.data;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const r=await fetch("https://sportapi.ai/api"+path,{headers:{"X-Api-Key":key,Accept:"application/json"},signal:controller.signal});
  const data=await r.json().catch(()=>({}));
  if(!r.ok||data.success===false)throw Error(data.error||("SportAPI "+r.status));
  sportApiCache[path]={time:Date.now(),data};return data;
 }finally{clearTimeout(timer)}
}
function sportApiNormalizeName(v){return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"")}
function sportApiLeagueMatches(appId,appName,apiLeague){
 const a=sportApiNormalizeName(appName),b=sportApiNormalizeName(apiLeague?.name);
 if(!a||!b)return false;
 const prefix=String(appId||"").split(".")[0],geoMap={eng:"GB-ENG",esp:"ES",ger:"DE",ita:"IT",fra:"FR",ned:"NL",por:"PT",bel:"BE",tur:"TR",sco:"GB-SCT",ksa:"SA",arg:"AR",mex:"MX",usa:"US",jpn:"JP",bra:"BR"};
 const expected=geoMap[prefix],actual=String(apiLeague?.geo||apiLeague?.country||"").toUpperCase();
 const geoOk=!expected||!actual||actual.includes(expected);
 if((a===b||a.includes(b)||b.includes(a))&&geoOk)return true;
 const aliases={
  "eng.1":["premierleague"],"eng.2":["championship"],"eng.3":["leagueone"],"eng.4":["leaguetwo"],
  "esp.1":["laliga","laligaprimera"],"esp.2":["laliga2","laligasegunda"],
  "ger.1":["bundesliga"],"ger.2":["2bundesliga"],"ger.3":["3liga"],
  "ita.1":["seriea"],"ita.2":["serieb"],"ita.3":["seriec"],
  "fra.1":["ligue1"],"fra.2":["ligue2"],"ned.1":["eredivisie"],"ned.2":["eerstedivisie"],
  "por.1":["primeiraliga"],"por.2":["ligaportugal2"],"bel.1":["belgianproleague","proleague"],
  "tur.1":["superlig"],"sco.1":["scottishpremiership"],"uefa.champions":["uefachampionsleague","championsleague"],
  "uefa.europa":["uefaeuropaleague","europaleague"],"uefa.europa.conf":["uefaeuropaconferenceleague","conferenceleague"],
  "ksa.1":["saudiproleague"],"afc.champions":["afcchampionsleague"],"bra.1":["brasileiraoseriea","seriea"],"bra.2":["brasileiraoserieb","serieb"],
  "arg.1":["argentinaprimera","primeradivision"],"arg.2":["primeranacional"],"mex.2":["ligadeexpansionmx"],"usa.usl.1":["uslchampionship"],"jpn.2":["j2league"]
 };
 return geoOk&&(aliases[appId]||[]).includes(b);
}
function sportApiStatus(status,live,minute){
 const s=String(status||"").toUpperCase(),finished=["FT","AET","PENS","AOT","AP","FINAL","FINISHED"].includes(s),playing=!!live||["LIVE","1H","2H","HT","ET","BT","P","Q1","Q2","Q3","Q4","H1","H2","OT","P1","P2","P3"].includes(s);
 return {type:{state:finished?"post":playing?"in":"pre",completed:finished,shortDetail:minute?String(minute):s||"Programado",detail:s||"Programado",description:s||"Programado"}};
}
function sportApiTeam(t){
 if(!t)return null;
 const id=t.id??t.team_id??null,name=t.name||t.display_name||t.displayName||"Equipo";
 return {id,displayName:name,name,abbreviation:t.abbreviation||t.short_name||"",logo:t.logo_url||(id?"https://sportapi.ai/api/teams/"+id+"/logo":"")};
}
function sportApiFootballEvent(m,leagueId){
 const home=sportApiTeam({id:m.home_id,name:m.home_team,logo_url:m.home_id?"https://sportapi.ai/api/teams/"+m.home_id+"/logo":""});
 const away=sportApiTeam({id:m.away_id,name:m.away_team,logo_url:m.away_id?"https://sportapi.ai/api/teams/"+m.away_id+"/logo":""});
 const status=sportApiStatus(m.status,false,m.minute);
 return {id:String(m.id),name:(m.away_team||"Visitante")+" vs "+(m.home_team||"Local"),date:m.kickoff_utc||m.datetime||m.date,status,competitions:[{competitors:[{homeAway:"home",score:m.home_score??"–",team:home},{homeAway:"away",score:m.away_score??"–",team:away}],venue:{fullName:m.home_stadium||"Sede por confirmar"}}],_sport:"soccer",_league:leagueId||("sportapi-"+m.league_id),_leagueName:m.league_name||"Fútbol",_source:"sportapi",_sportApi:m};
}
function sportApiBasketballEvent(m){
 const slug=m.league?.slug||"",home=sportApiTeam(m.home),away=sportApiTeam(m.away),status=sportApiStatus(m.status,m.live,m.clock||m.status);
 return {id:String(m.id),name:(m.away?.name||"Visitante")+" vs "+(m.home?.name||"Local"),date:m.start||m.date,status,competitions:[{competitors:[{homeAway:"home",score:m.home?.score??"–",team:home},{homeAway:"away",score:m.away?.score??"–",team:away}],venue:{fullName:m.venue||"Sede por confirmar"}}],_sport:"basketball",_league:slug||"basketball",_leagueName:m.league?.name||slug.toUpperCase(),_source:"sportapi",_sportApi:m};
}
async function loadSportApiMatches(sp,day){
 if(sp==="soccer"){
  const [fixtures,leagueData]=await Promise.all([sportApiRequest("/fixtures/date/"+dateISO(selectedDate),45),sportApiRequest("/leagues",3600)]);
  const apiLeagues=(leagueData.data||[]).flatMap(c=>c.leagues||[]);
  const mapped=(leagues.soccer||[]).map(([id,name])=>({id,name,api:apiLeagues.find(x=>sportApiLeagueMatches(id,name,x))})).filter(x=>x.api);
  const idMap=new Map(mapped.map(x=>[String(x.api.id),x.id]));
  const allowed=activeLeagueOnly?new Set([$("#league").value]):new Set(mapped.map(x=>x.id));
  return (fixtures.data||[]).filter(m=>allowed.has(idMap.get(String(m.league_id)))).map(m=>sportApiFootballEvent(m,idMap.get(String(m.league_id))));
 }
 if(sp==="basketball"){
  const tz=Intl.DateTimeFormat().resolvedOptions().timeZone||"America/Toronto";
  const d=await sportApiRequest("/basketball/games/date/"+dateISO(selectedDate)+"?tz="+encodeURIComponent(tz),45),allowed=activeLeagueOnly?new Set([$("#league").value]):new Set((leagues.basketball||[]).map(x=>x[0]));
  return (d.data||[]).filter(m=>allowed.has(m.league?.slug)).map(sportApiBasketballEvent);
 }
 return [];
}
async function saveSportApiKey(){
 const input=$("#sportApiKeyInput"),key=(input?.value||"").trim();
 if(!key){$("#sportApiKeyStatus").textContent="Escribe tu clave para guardarla.";return}
 sportApiKey=key;localStorage.setItem("sl-sportapi-key",key);sportApiCache={};
 $("#sportApiKeyStatus").textContent="Clave guardada en este teléfono. Comprobando conexión…";
 try{
  const test=await sportApiRequest("/basketball/leagues",0);
  $("#sportApiKeyStatus").textContent="Conexión correcta. SportAPI está listo para fútbol, NBA y Euroliga.";
  loadFavoriteCatalog(true);load();
 }catch(e){$("#sportApiKeyStatus").textContent="No se pudo validar la clave: "+e.message}
}
async function load(){
 const requestId=++loadSequence,requestedSport=sport;
 if(!navigator.onLine){updateNetworkStatus();$("#games").innerHTML="<div class=empty>Estás sin conexión a internet. Conéctate para consultar los marcadores en directo.</div>";return}
 updateNetworkStatus();$("#games").innerHTML='<div class="loading">Cargando partidos de las ligas…</div>';
 const selectedDay=liveOnly?dateKey(new Date()):dateKey(selectedDate);
 if(sportApiKey&&!liveOnly){
  try{
   let apiGames=await loadSportApiMatches(requestedSport,selectedDay);
   if(requestId!==loadSequence)return;
   if(requestedSport==="baseball")apiGames=(await loadMlbStatsApi()).map(g=>({...g,_sport:"baseball",_league:"mlb",_leagueName:"Major League Baseball"}));
   if(liveOnly)apiGames=apiGames.filter(isGameLive);
   if(apiGames.length){
    games=apiGames;
    updateNetworkStatus();render();return;
   }
   // Una respuesta válida pero vacía no debe bloquear el proveedor alternativo.
   updateNetworkStatus("SportAPI no publicó partidos para esta fecha; consultando fuentes alternativas.");
  }catch(e){updateNetworkStatus("SportAPI no respondió ("+e.message+"). Se intentará el proveedor alternativo.");}
 }
 const sources=liveOnly?[...leagues.soccer.map(x=>({sp:"soccer",lg:x[0],path:"soccer/"+x[0],name:x[1]})),{sp:"baseball",lg:"mlb",path:"baseball/mlb",name:"Major League Baseball"},...leagues.basketball.map(x=>({sp:"basketball",lg:x[0],path:"basketball/"+x[0],name:x[1]}))]:(activeLeagueOnly?(leagues[requestedSport]||[]).filter(([lg])=>lg===$("#league").value):(leagues[requestedSport]||[])).map(([lg,name])=>({sp:requestedSport,lg,path:requestedSport==="baseball"?"baseball/mlb":requestedSport+"/"+lg,name}));
 let result=[],successfulFeeds=0;
 for(let i=0;i<sources.length;i+=6){
  const batch=sources.slice(i,i+6);
  const got=await Promise.allSettled(batch.map(async item=>{
   const url="https://site.api.espn.com/apis/site/v2/sports/"+item.path+"/scoreboard?dates="+selectedDay+"&limit=500";
   const r=await fetchWithTimeout(url,{},12000);
   if(!r.ok)throw Error("ESPN "+r.status+" · "+item.path);
   const d=await r.json();
   return (d.events||[]).map(g=>({...g,_sport:item.sp,_league:item.lg,_leagueName:item.name}));
  }));
  successfulFeeds+=got.filter(x=>x.status==="fulfilled").length;
  result.push(...got.filter(x=>x.status==="fulfilled").flatMap(x=>x.value));
  if(requestId!==loadSequence)return;
 }
 if(liveOnly){try{const mlbLive=await loadMlbStatsApi();result.push(...mlbLive.map(g=>({...g,_sport:"baseball",_league:"mlb",_leagueName:"Major League Baseball"})))}catch(e){}}
 if(requestedSport==="baseball"&&!result.length){try{result=(await loadMlbStatsApi()).map(g=>({...g,_sport:"baseball",_league:"mlb",_leagueName:"Major League Baseball"}))}catch(e){}}
 if(!liveOnly&&requestedSport!=="baseball"&&!result.length&&dateISO(selectedDate)===dateISO(new Date())){try{result=(await loadSportScore()).map(g=>({...g,_sport:requestedSport,_league:$("#league").value,_leagueName:$("#league").selectedOptions[0]?.textContent||"Competición"}))}catch(e){}}
 if(requestId!==loadSequence)return;
 if(successfulFeeds===0){
  games=[];updateNetworkStatus("No se pudo conectar con el proveedor de marcadores. Pulsa Actualizar o revisa tu conexión.");
  $("#games").innerHTML='<div class="empty">No fue posible consultar los partidos de esta fecha. La conexión al proveedor falló; vuelve a intentarlo en unos segundos.</div>';
  return;
 }
 if(liveOnly)result=result.filter(isGameLive);
 if(favorites.length){try{const favs=await loadFavoriteFixtures(),ids=new Set(result.map(g=>String(g.id)));result.push(...favs.filter(g=>(liveOnly?isGameLive(g):true)&&!ids.has(String(g.id))))}catch(e){}}
 if(requestId!==loadSequence)return;
 const unique=new Set();result=result.filter(g=>{const id=String(g.id);if(unique.has(id))return false;unique.add(id);return true});
 result.sort((a,b)=>new Date(a.date||a.competitions?.[0]?.date||0)-new Date(b.date||b.competitions?.[0]?.date||0));
 games=result;
 if(currentGame){const fresh=games.find(g=>String(g.id)===String(currentGame.id));if(fresh){currentGame=fresh;const cs=fresh.competitions?.[0]?.competitors||[],h=cs.find(x=>x.homeAway==="home")||cs[0]||{},a=cs.find(x=>x.homeAway==="away")||cs[1]||{},sv=$("#matchScoreValue"),cl=$("#matchClock");if(sv)sv.innerHTML=esc(h.score??"–")+' <span>:</span> '+esc(a.score??"–");if(cl)cl.textContent=matchClock(fresh)}}
 updateNetworkStatus();render();
}
async function loadSportScore(){
 const sportName=sport==="soccer"?"football":"basketball";
 const r=await fetch("https://sportscore.com/api/widget/matches/?sport="+sportName+"&limit=50&src=scorelive");
 if(!r.ok)throw Error("SportScore no disponible");
 const data=await r.json(),items=data.matches||data.events||data.fixtures||[];
 const aliases={"eng.1":"premier league","eng.2":"championship","eng.3":"league one","eng.4":"league two","esp.1":"la liga","esp.2":"segunda division","ger.1":"bundesliga","ger.2":"2 bundesliga","ger.3":"3 liga","ita.1":"serie a","ita.2":"serie b","ita.3":"serie c","fra.1":"ligue 1","fra.2":"ligue 2","fra.3":"national","ned.1":"eredivisie","ned.2":"eerste divisie","tur.1":"super lig","sco.1":"scottish premiership","por.1":"primeira liga","por.2":"liga portugal 2","bra.1":"brazil serie a","bra.2":"brazil serie b","arg.1":"primera division","arg.2":"primera nacional","mex.2":"liga de expansion","usa.usl.1":"usl championship","jpn.2":"j2 league","ksa.1":"saudi pro league","afc.champions":"afc champions league","uefa.champions":"champions league","uefa.europa":"europa league","uefa.europa.conf":"conference league","nba":"nba","wnba":"wnba","euroleague":"euroleague"};
 const wanted=(aliases[$("#league").value]||$("#league").selectedOptions[0]?.textContent||"").toLowerCase().replace(/[^a-z0-9]+/g," ");
 const filtered=items.filter(m=>{const c=m.competition?.name||m.league?.name||m.competition_name||m.tournament?.name||"";const n=String(c).toLowerCase().replace(/[^a-z0-9]+/g," "),st=String(m.status?.short||m.status?.name||m.status||m.state||"");return liveOnly?/live|in progress|playing|en juego|en directo/i.test(st):wanted&&n.includes(wanted)});
 const getName=t=>typeof t==="string"?t:(t?.name||t?.display_name||t?.displayName||t?.short_name||"Equipo");
 return filtered.map((m,i)=>{
  const h=m.home_team||m.homeTeam||m.home||m.teams?.home||{},a=m.away_team||m.awayTeam||m.away||m.teams?.away||{};
  const hs=m.home_score??m.homeScore??m.scores?.home??h.score??"–",as=m.away_score??m.awayScore??m.scores?.away??a.score??"–";
  const home={homeAway:"home",score:hs,team:{displayName:getName(h),abbreviation:h.abbreviation||h.short_name||"LOC",logo:h.logo||h.badge||h.crest||""}};
  const away={homeAway:"away",score:as,team:{displayName:getName(a),abbreviation:a.abbreviation||a.short_name||"VIS",logo:a.logo||a.badge||a.crest||""}};
  const st=m.status?.short||m.status?.name||m.status||m.state||"Programado";
  const statusText=String(st),state=/live|in progress|playing|en juego|en directo/i.test(statusText)?"in":/final|finished|ended|finalizado/i.test(statusText)?"post":"pre";
  return {id:String(m.id||m.match_id||m.slug||i),name:getName(a)+" vs "+getName(h),status:{type:{state,shortDetail:statusText,detail:statusText}},competitions:[{competitors:[away,home],venue:{fullName:m.venue?.name||m.venue||"Sede no publicada"}}],season:{name:m.competition?.name||m.league?.name||"Fútbol / Baloncesto"},_source:"sportscore",_slug:m.slug||m.match_slug||""};
 });
}
async function loadMlbStatsApi(){
 const date=dateISO(selectedDate);
 const endpoint="https://statsapi.mlb.com/api/v1/schedule?sportId=1&date="+date+"&hydrate=team,venue,linescore,probablePitcher";
 const r=await fetch(endpoint);if(!r.ok)throw Error("MLB StatsAPI no disponible");
 const data=await r.json(),list=(data.dates||[]).flatMap(x=>x.games||[]);
 return list.map(g=>{
  const h=g.teams?.home||{},a=g.teams?.away||{},ht=h.team||{},at=a.team||{};
  const home={homeAway:"home",score:h.score??"–",probablePitcher:h.probablePitcher||null,team:{id:ht.id,displayName:ht.name||"Local",name:ht.name,abbreviation:ht.abbreviation,logo:ht.id?"https://www.mlbstatic.com/team-logos/"+ht.id+".svg":""}};
  const away={homeAway:"away",score:a.score??"–",probablePitcher:a.probablePitcher||null,team:{id:at.id,displayName:at.name||"Visitante",name:at.name,abbreviation:at.abbreviation,logo:at.id?"https://www.mlbstatic.com/team-logos/"+at.id+".svg":""}};
  const state=g.status?.detailedState||g.status?.abstractGameState||"Programado";
  const inning=g.linescore?.currentInning?(" · "+(g.linescore.inningState||"") +" "+g.linescore.currentInning):"";
  const abstractState=g.status?.abstractGameState||"Preview",gameState=abstractState==="Live"?"in":abstractState==="Final"?"post":"pre";
  return {id:String(g.gamePk),name:(at.name||"Visitante")+" vs "+(ht.name||"Local"),date:g.gameDate,status:{type:{state:gameState,shortDetail:state+inning,detail:state}},competitions:[{competitors:[away,home],venue:{fullName:g.venue?.name||"Sede por confirmar"}}],season:{name:String(g.season||selectedDate.getFullYear())},_source:"mlbstats"};
 });
}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function teamLogo(t){return t?.logo||t?.logos?.[0]?.href||t?.logos?.[0]?.url||""}
function crest(t){const logo=teamLogo(t);return logo?'<img class="crest-img" src="'+esc(logo)+'" alt="'+esc(t?.displayName||t?.name||"Escudo")+'" loading="lazy" onerror="this.outerHTML=\'<span class=crest-fallback>'+esc((t?.abbreviation||t?.shortDisplayName||"EQ").slice(0,3))+'</span>\'">':'<span class="crest-fallback">'+esc((t?.abbreviation||t?.shortDisplayName||"EQ").slice(0,3))+'</span>'}
function favoriteKey(t,sp,lg){return [sp,lg,String(t?.id||t?.displayName||t?.name||"")].join("|")}
function isFav(t,sp,lg){return favorites.includes(favoriteKey(t,sp,lg))}
function toggleFav(t,sp,lg){const k=favoriteKey(t,sp,lg);favorites=favorites.includes(k)?favorites.filter(x=>x!==k):favorites.concat(k);localStorage.setItem("sl-favorites",JSON.stringify(favorites));render();renderFavoriteCatalog();renderHomeTeams()}
function showPage(p){
 ["home","favorites","leaguesPage","newsPage","settingsPage"].forEach(id=>{const el=$("#"+(id==="home"?"homePage":id==="favorites"?"favoritesPage":id));if(el)el.classList.toggle("hidden",id!==p)});
 document.querySelectorAll("[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===p));
 if(p==="favorites"){followingEditing=false;loadFavoriteCatalog();renderFollowingPage()}
 if(p==="leaguesPage")renderLeagueHub();
 if(p==="newsPage")loadNews();
 if(p==="home")renderHomeTeams();
}
function collectTeamObjects(data) {
 const found=[],seen=new Set();
 const visit=node=>{
  if(!node||typeof node!=="object")return;
  if(Array.isArray(node)){node.forEach(visit);return;}
  const wrapped=!!(node.team&&typeof node.team==="object");
  const candidate=wrapped?node.team:node;
  const name=candidate.displayName||candidate.display_name||candidate.fullName||candidate.name||candidate.shortDisplayName;
  const id=candidate.id??candidate.uid??candidate.slug;
  const looksLikeTeam=wrapped||!!(candidate.abbreviation||candidate.shortDisplayName||candidate.logo||candidate.logos||candidate.color||candidate.alternateColor||candidate.location||candidate.record||candidate.isActive!==undefined);
  if(name&&id!==undefined&&id!==null&&looksLikeTeam){
   const key=String(id);if(!seen.has(key)){seen.add(key);found.push(candidate);}
  }
  Object.values(node).forEach(visit);
 };
 visit(data);return found;
}
async function loadSportApiFavoriteCatalog(){
 const out=[];
 const football=await sportApiRequest('/leagues',3600);
 const allFootball=(football.data||[]).flatMap(c=>c.leagues||[]);
 const mapped=(leagues.soccer||[]).map(([id,name])=>({sp:'soccer',lg:id,name,api:allFootball.find(x=>sportApiLeagueMatches(id,name,x))})).filter(x=>x.api);
 for(let i=0;i<mapped.length;i+=5){
  const batch=mapped.slice(i,i+5);
  const results=await Promise.allSettled(batch.map(async x=>{
   const d=await sportApiRequest('/leagues/'+x.api.id,3600);
   return (d.teams||[]).map(t=>({team:{id:t.id,name:t.name,displayName:t.name,logo:t.id?'https://sportapi.ai/api/teams/'+t.id+'/logo':''},sp:x.sp,lg:x.lg,league:x.name}));
  }));
  out.push(...results.filter(x=>x.status==='fulfilled').flatMap(x=>x.value));
 }
 const basketball=await Promise.allSettled((leagues.basketball||[]).map(async ([lg,name])=>{
  const d=await sportApiRequest('/basketball/leagues/'+lg,3600),teams=d.data?.teams||d.teams||[];
  return teams.map(t=>({team:{id:t.id,name:t.name,displayName:t.name,abbreviation:t.abbreviation||'',logo:t.logo_url||''},sp:'basketball',lg,league:name}));
 }));
 out.push(...basketball.filter(x=>x.status==='fulfilled').flatMap(x=>x.value));
 try{const r=await fetch('https://statsapi.mlb.com/api/v1/teams?sportIds=1');if(r.ok){const d=await r.json();out.push(...(d.teams||[]).map(t=>({team:{id:t.id,name:t.name,displayName:t.name,abbreviation:t.abbreviation||'',logo:t.id?'https://www.mlbstatic.com/team-logos/'+t.id+'.svg':''},sp:'baseball',lg:'mlb',league:'Major League Baseball'})));}}catch(e){}
 const seen=new Set();
 return out.filter(x=>{const k=[x.sp,x.lg,String(x.team?.id||x.team?.name)].join('|');if(!x.team?.name||seen.has(k))return false;seen.add(k);return true});
}
async function loadFavoriteCatalog(force=false){
 if(favoriteCatalogLoading)return;
 if(favoriteCatalog.length&&!force){renderFavoriteCatalog();renderHomeTeams();return;}
 favoriteCatalogLoading=true;
 const box=$("#favoriteTeams");
 if(sportApiKey){
  try{
   const apiTeams=await loadSportApiFavoriteCatalog();
   if(apiTeams.length){favoriteCatalog=apiTeams;renderFavoriteCatalog();renderHomeTeams();renderFavoriteLeagueDirectory();favoriteCatalogLoading=false;return;}
  }catch(e){if(box)box.innerHTML='<p class="empty">SportAPI no pudo cargar el catálogo. Comprueba la clave y vuelve a intentarlo.</p>';}
 }
 const all=Object.entries(leagues).flatMap(([sp,arr])=>arr.map(([lg,name])=>({sp,lg,name})));
 const collected=[];
 try{
  for(let i=0;i<all.length;i+=5){
   const batch=all.slice(i,i+5);
   const results=await Promise.allSettled(batch.map(async league=>{
    const path=league.sp==="baseball"?"baseball/mlb":league.sp+"/"+league.lg;
    const base="https://site.api.espn.com/apis/site/v2/sports/"+path;
    let teams=[];
    for(const suffix of ["/teams?limit=1000","/teams?limit=500","/teams"]){
     try{const r=await fetchWithTimeout(base+suffix,{},9000);if(r.ok){const data=await r.json();teams=collectTeamObjects(data);if(teams.length)break;}}catch(e){}
    }
    if(!teams.length){
     for(const day of [dateKey(new Date()),dateKey(selectedDate)]){
      try{const r=await fetchWithTimeout(base+"/scoreboard?dates="+day+"&limit=500",{},9000);if(r.ok){const d=await r.json();teams=(d.events||[]).flatMap(g=>(g.competitions?.[0]?.competitors||[]).map(x=>x.team).filter(Boolean));if(teams.length)break;}}catch(e){}
     }
    }
    return teams.map(team=>({team,sp:league.sp,lg:league.lg,league:league.name}));
   }));
   collected.push(...results.filter(x=>x.status==="fulfilled").flatMap(x=>x.value));
  }
  if(!collected.some(x=>x.sp==="baseball")){
   try{const r=await fetchWithTimeout("https://statsapi.mlb.com/api/v1/teams?sportIds=1",{},10000);if(r.ok){const d=await r.json();collected.push(...(d.teams||[]).map(t=>({team:{id:t.id,name:t.name,displayName:t.name,abbreviation:t.abbreviation||"",logo:t.id?"https://www.mlbstatic.com/team-logos/"+t.id+".svg":""},sp:"baseball",lg:"mlb",league:"Major League Baseball"})));}}catch(e){}
  }
  const seen=new Set();
  favoriteCatalog=collected.filter(x=>{
   const id=x.team?.id??x.team?.uid??x.team?.slug;
   const key=[x.sp,x.lg,String(id??x.team?.displayName??x.team?.name??"")].join("|");
   if(!x.team||!String(id??x.team?.displayName??x.team?.name??"").trim()||seen.has(key))return false;
   seen.add(key);return true;
  });
  renderFavoriteCatalog();renderHomeTeams();renderFavoriteLeagueDirectory();
  if(!favoriteCatalog.length&&box)box.innerHTML='<p class="empty">No se pudo cargar el catálogo de equipos. Conecta SportAPI desde Configuración para disponer de las listas completas.</p><button class="retry-catalog" onclick="showPage(\'settingsPage\')">Configurar proveedor</button><button class="retry-catalog" onclick="loadFavoriteCatalog(true)">↻ Reintentar</button>';
 }finally{favoriteCatalogLoading=false;}
}
function renderHomeTeams(){
 const favBox=$("#homeFavoriteTeams");
 if(!favBox)return;
 const chosen=favoriteCatalog.filter(x=>isFav(x.team,x.sp,x.lg));
 const favSection=favBox.closest(".home-favorites");
 if(favSection)favSection.classList.toggle("hidden",chosen.length===0);
 favBox.innerHTML=chosen.map(x=>'<button class="home-team favorite-home-team" data-team-key="'+esc(favoriteKey(x.team,x.sp,x.lg))+'">'+crest(x.team)+'<span>'+esc(x.team.displayName||x.team.name||"Equipo")+'<small>'+esc(leagueFlag(x.lg)+' '+x.league)+'</small></span><strong>★</strong></button>').join("");
 favBox.querySelectorAll("[data-team-key]").forEach(b=>b.onclick=()=>{const k=b.dataset.teamKey;favorites=favorites.filter(v=>v!==k);localStorage.setItem("sl-favorites",JSON.stringify(favorites));renderHomeTeams();renderFavoriteCatalog();});
}
function renderFavoriteLeagueDirectory(){
 const box=$("#favoriteLeagueDirectory");if(!box)return;
 box.innerHTML=Object.entries(leagues).map(([sp,arr])=>'<section class="favorite-sport-group"><h3>'+({soccer:'⚽ FÚTBOL',baseball:'⚾ BÉISBOL',basketball:'🏀 BALONCESTO'}[sp]||sp.toUpperCase())+'</h3><div class="favorite-league-chips">'+arr.map(([id,name])=>'<button type="button" data-fav-league="'+sp+'|'+id+'">'+leagueFlag(id)+' '+esc(name)+'</button>').join("")+'</div></section>').join("");
 box.querySelectorAll("[data-fav-league]").forEach(b=>b.onclick=()=>{const sel=$("#favoriteLeagues");sel.value=b.dataset.favLeague;renderFavoriteCatalog();$("#favoriteTeams")?.scrollIntoView({behavior:"smooth",block:"start"});});
}
function renderFollowingPage(){
 const teams=$("#favoriteTeams"),players=$("#followingPlayers"),search=$("#favoriteSearch");
 document.querySelectorAll("[data-follow-tab]").forEach(b=>b.classList.toggle("active",b.dataset.followTab===activeFollowingTab));
 if(teams)teams.classList.toggle("hidden",activeFollowingTab!=="teams");
 if(players)players.classList.toggle("hidden",activeFollowingTab!=="players");
 if(search)search.classList.toggle("hidden",activeFollowingTab!=="teams"||!followingEditing);
 const dirs=$("#favoriteLeagueDirectory");if(dirs)dirs.classList.toggle("hidden",activeFollowingTab!=="teams"||!followingEditing);
 const sel=$("#favoriteLeagues");if(sel)sel.classList.toggle("hidden",activeFollowingTab!=="teams"||!followingEditing);
 const edit=$("#editFollowing");if(edit)edit.classList.toggle("hidden",activeFollowingTab!=="teams");
}
window.startFollowingEdit=()=>{followingEditing=true;const b=$("#editFollowing");if(b)b.textContent="Listo";renderFollowingPage();renderFavoriteCatalog()};
function renderLeagueHub(){
 const q=($("#leagueHubSearch")?.value||"").trim().toLowerCase(),follow=$("#leagueHubFollowing"),list=$("#leagueHubList");
 if(!follow||!list)return;
 const all=Object.entries(leagues).flatMap(([sp,arr])=>arr.map(([id,name])=>({sp,id,name,key:sp+"|"+id})));
 const saved=all.filter(x=>followedLeagues.includes(x.key));
 follow.innerHTML='<div class="hub-section-title"><b>Siguiendo</b><span>'+saved.length+'</span></div>'+(saved.length?saved.map(x=>'<div class="hub-league-row followed"><button class="hub-league-open" data-open-league="'+x.key+'"><span class="hub-league-icon">'+leagueFlag(x.id)+'</span><span>'+esc(x.name)+'</span></button><button class="hub-follow-toggle selected" data-toggle-league="'+x.key+'" aria-label="Dejar de seguir">✓</button></div>').join(""):'<p class="hub-empty">Todavía no sigues ligas. Añade tus competiciones favoritas.</p>');
 const filtered=all.filter(x=>!q||x.name.toLowerCase().includes(q)||x.sp.includes(q));
 const groups={soccer:"Fútbol",basketball:"Baloncesto",baseball:"Béisbol"};
 list.innerHTML=Object.entries(groups).map(([sp,label])=>{const rows=filtered.filter(x=>x.sp===sp);return rows.length?'<section class="hub-sport-group"><h3>'+({soccer:"⚽ ",basketball:"🏀 ",baseball:"⚾ "}[sp])+label+'</h3>'+rows.map(x=>'<div class="hub-league-row"><button class="hub-league-open" data-open-league="'+x.key+'"><span class="hub-league-icon">'+leagueFlag(x.id)+'</span><span>'+esc(x.name)+'</span></button><button class="hub-follow-toggle '+(followedLeagues.includes(x.key)?"selected":"")+'" data-toggle-league="'+x.key+'" aria-label="Seguir liga">'+(followedLeagues.includes(x.key)?"✓":"+")+'</button></div>').join("")+'</section>':""}).join("")||'<p class="hub-empty">No se encontraron ligas.</p>';
 list.querySelectorAll("[data-open-league]").forEach(b=>b.onclick=()=>{const [sp,id]=b.dataset.openLeague.split("|");sport=sp;fillLeagues();$("#league").value=id;activeLeagueOnly=true;document.querySelectorAll("[data-sport]").forEach(x=>x.classList.toggle("active",x.dataset.sport===sp&&x.dataset.league===id));renderHomeTeams();showPage("home");load()});
 document.querySelectorAll("[data-toggle-league]").forEach(b=>b.onclick=e=>{e.stopPropagation();const k=b.dataset.toggleLeague;followedLeagues=followedLeagues.includes(k)?followedLeagues.filter(x=>x!==k):followedLeagues.concat(k);localStorage.setItem("sl-followed-leagues",JSON.stringify(followedLeagues));renderLeagueHub()});
}
async function loadNews(force=false){
 const box=$("#newsFeed");if(!box)return;const key=sportPath();
 if(!force&&newsCache[key]&&Date.now()-newsCache[key].time<300000){box.innerHTML=newsCache[key].html;return}
 box.innerHTML='<div class="loading">Buscando noticias…</div>';
 try{
  const r=await fetchWithTimeout("https://site.api.espn.com/apis/site/v2/sports/"+key+"/news?limit=20",{},12000);
  if(!r.ok)throw Error("Noticias no disponibles");const d=await r.json(),items=d.articles||[];
  const html=items.map(a=>{const img=a.images?.[0]?.url||"",url=a.links?.web?.href||"#",title=a.headline||a.title||"Noticia deportiva",desc=a.description||a.summary||"",date=a.published?new Date(a.published).toLocaleString("es",{dateStyle:"medium",timeStyle:"short"}):"";return '<article class="news-card">'+(img?'<img src="'+esc(img)+'" alt="" loading="lazy">':"")+'<div><small>'+esc(date)+'</small><h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p><a href="'+esc(url)+'" target="_blank" rel="noopener">Leer noticia ↗</a></div></article>'}).join("");
  if(!html)throw Error("El proveedor no publicó noticias para este deporte.");newsCache[key]={time:Date.now(),html};box.innerHTML=html;
 }catch(e){box.innerHTML='<div class="empty">No se pudieron cargar noticias ahora. Comprueba tu conexión e inténtalo de nuevo.<button type="button" onclick="loadNews(true)">↻ Reintentar</button></div>'}
}
function renderFavoriteCatalog(){
 const box=$("#favoriteTeams");if(!box)return;const q=($("#favoriteSearch").value||"").toLowerCase(),lg=$("#favoriteLeagues").value||"all";
 const items=favoriteCatalog.filter(x=>(followingEditing||isFav(x.team,x.sp,x.lg))&&(lg==="all"||lg===x.sp+"|"+x.lg)&&(!q||String(x.team?.displayName||x.team?.name||"").toLowerCase().includes(q)||x.league.toLowerCase().includes(q)));
 box.innerHTML=items.length?items.map(x=>'<button class="favorite-team" data-key="'+esc(favoriteKey(x.team,x.sp,x.lg))+'"><span>'+crest(x.team)+'<span><b>'+esc(x.team?.displayName||x.team?.name||"Equipo")+'</b><small>'+esc(leagueFlag(x.lg)+' '+x.league)+'</small></span></span><strong>'+(isFav(x.team,x.sp,x.lg)?"★":"☆")+'</strong></button>').join(""):(!followingEditing?'<div class="following-empty"><p>Empieza siguiendo tus equipos favoritos para verlos aquí.</p><button type="button" onclick="startFollowingEdit()">＋ Añadir equipos</button></div>':'<p class="empty">No hay equipos para mostrar con ese filtro.</p>');
 box.querySelectorAll("[data-key]").forEach(b=>b.onclick=()=>{const k=b.dataset.key;favorites=favorites.includes(k)?favorites.filter(x=>x!==k):favorites.concat(k);localStorage.setItem("sl-favorites",JSON.stringify(favorites));renderFavoriteCatalog();renderHomeTeams();render()});
 $("#favoriteCount").textContent=favoriteCatalog.filter(x=>isFav(x.team,x.sp,x.lg)).length+" equipos seguidos";renderFollowingPage();
}
async function loadFavoriteFixtures(){
 const day=dateKey(selectedDate),cached=favoriteFixtureCache[day];
 if(cached&&Date.now()-cached.time<60000)return cached.items;
 const sources=Object.entries(leagues).flatMap(([sp,arr])=>arr.map(([lg])=>({sp,lg,path:sp==="baseball"?"baseball/mlb":sp+"/"+lg})));
 const batches=await Promise.allSettled(sources.map(async x=>{const r=await fetch("https://site.api.espn.com/apis/site/v2/sports/"+x.path+"/scoreboard?dates="+day+"&limit=500");if(!r.ok)return [];const d=await r.json();return (d.events||[]).map(g=>({...g,_sport:x.sp,_league:x.lg}))}));
 const all=batches.filter(x=>x.status==="fulfilled").flatMap(x=>x.value);
 const items=all.filter(g=>(g.competitions?.[0]?.competitors||[]).some(t=>isFav(t.team,g._sport,g._league))&&(!liveOnly||g.status?.type?.state==="in"));
 favoriteFixtureCache[day]={time:Date.now(),items};return items;
}
function render(){
 const box=$("#games");if(!box)return;
 const byLeague=new Map();
 (activeLeagueOnly?(leagues[sport]||[]).filter(([id])=>id===$("#league").value):(leagues[sport]||[])).forEach(([id,name])=>byLeague.set(id,{id,name,games:[]}));
 games.forEach(g=>{const sp=g._sport||sport;if(sp!==sport&&!liveOnly)return;const id=g._league||$("#league").value;if(activeLeagueOnly&&!liveOnly&&id!==$("#league").value)return;let group=byLeague.get(id);if(!group){group={id,name:g._leagueName||g.season?.name||id,games:[]};byLeague.set(id,group)}group.games.push(g)});
 if(!games.length){const dateLabel=new Date(selectedDate).toLocaleDateString("es",{weekday:"long",day:"numeric",month:"long"});box.innerHTML='<section class="empty-state"><div class="empty-state-icon">◷</div><p class="eyebrow">SIN ENCUENTROS PARA ESTA FECHA</p><h3>No hay partidos publicados</h3><p>No encontramos partidos publicados para '+esc(dateLabel)+'. Prueba otra fecha o actualiza los resultados.</p><button type="button" class="empty-state-action" onclick="load()">↻ Actualizar partidos</button></section>';return;}
 const groups=[...byLeague.values()].filter(group=>group.games.length>0);
 if(!groups.length){box.innerHTML='<div class="empty-state"><h3>No hay ligas disponibles</h3><p>Vuelve a intentarlo en unos instantes.</p><button class="empty-state-action" onclick="load()">Actualizar</button></div>';return}
 box.innerHTML=groups.map((group,groupIndex)=>{
  const sorted=group.games.slice().sort((a,b)=>{const fav=g=>((g.competitions?.[0]?.competitors)||[]).some(t=>isFav(t.team,g._sport||sport,g._league||group.id));return Number(fav(b))-Number(fav(a))||new Date(a.date||0)-new Date(b.date||0)});
  const cards=sorted.length?sorted.map(g=>{
   const i=games.indexOf(g),c=g.competitions?.[0],cs=c?.competitors||[],home=cs.find(x=>x.homeAway==="home")||cs[0]||{},away=cs.find(x=>x.homeAway==="away")||cs[1]||{},sp=g._sport||sport,lg=g._league||group.id,status=(g.status?.type?.completed||g.status?.type?.state==="post")?"Finalizado":(g.status?.type?.state==="in"?"En juego":spanishStatus(g.status?.type?.shortDetail||g.status?.type?.detail||g.status?.type?.description||"Programado")),fav=cs.some(t=>isFav(t.team,sp,lg));
   return '<article class="game" onclick="details('+i+')"><div class="game-top"><span>'+esc(g.name||"Partido")+'</span><span class="status">'+esc(status)+'</span></div><div class="teams"><div class="team">'+crest(home.team)+'<span>'+esc(home.team?.displayName||"Local")+'</span></div><div class="team">'+crest(away.team)+'<span>'+esc(away.team?.displayName||"Visitante")+'</span></div><div class="score">'+(g.status?.type?.state==="pre"?"":(home.score??"–")+'<br>'+(away.score??"–"))+'</div><div class="score-time">'+esc(matchClock(g))+'</div></div><div class="game-foot"><span>'+esc(c?.venue?.fullName||"Sede por confirmar")+'</span><button class="game-star" aria-label="Marcar favorito" onclick="event.stopPropagation();toggleGameFav('+i+')">'+(fav?"★":"☆")+'</button><span class="open-match">VER PARTIDO ↗</span></div></article>';
  }).join(""):'<div class="league-no-games">No hay partidos para esta fecha</div>';
  return '<details class="league-accordion"'+(activeLeagueOnly||groupIndex===0?' open':'')+'><summary><span class="league-accordion-flag">'+leagueFlag(group.id)+'</span><span class="league-accordion-name">'+esc(group.name)+'</span><span class="league-accordion-count">'+group.games.length+'</span><span class="league-accordion-chevron">⌄</span></summary><div class="league-accordion-matches">'+cards+'</div></details>';
 }).join("");
}
function toggleGameFav(i){const g=games[i];(g.competitions?.[0]?.competitors||[]).forEach(t=>toggleFav(t.team,g._sport||sport,g._league||$("#league").value))}
function isGameLive(g){const t=g?.status?.type||{},raw=[t.state,t.name,t.shortDetail,t.detail,t.description,g?.status?.displayClock].filter(Boolean).join(" ").toLowerCase();return !t.completed&&(t.state==="in"||/in progress|live|en juego|en directo|en vivo|half time|top of|bottom of/.test(raw));}
function spanishStatus(value){let s=String(value||"Por confirmar");const map=[[/In Progress/gi,"En juego"],[/Scheduled/gi,"Programado"],[/Final/gi,"Finalizado"],[/Half Time/gi,"Descanso"],[/1st Half/gi,"1.ª parte"],[/2nd Half/gi,"2.ª parte"],[/1st Qtr/gi,"1.er cuarto"],[/2nd Qtr/gi,"2.º cuarto"],[/3rd Qtr/gi,"3.er cuarto"],[/4th Qtr/gi,"4.º cuarto"],[/End of Period/gi,"Fin del período"],[/Top/gi,"Alta"],[/Bottom/gi,"Baja"],[/Inning/gi,"Entrada"],[/Overtime/gi,"Prórroga"],[/Delayed/gi,"Aplazado"],[/Postponed/gi,"Pospuesto"],[/Live/gi,"En vivo"]];map.forEach(([re,v])=>s=s.replace(re,v));return s.replace(/\s+-\s+/g," · ").replace(/\s{2,}/g," ").trim()}
function teamNames(){const c=currentGame?.competitions?.[0];return (c?.competitors||[]).map(x=>x.team?.displayName||x.team?.name||"Equipo")}
function matchClock(g){
 const st=g?.status||{},type=st.type||{},state=type.state||"",clock=st.displayClock||st.clock||type.displayClock||"",raw=type.shortDetail||type.detail||"";
 if(state==="in"&&clock){const m=String(clock).match(/(\d+):(\d{1,2})/),sec=m?Number(m[1])*60+Number(m[2]):Math.max(0,Math.floor(Number(clock)||0)),mm=Math.floor(sec/60),ss=String(sec%60).padStart(2,"0"),period=st.period||st.periodNumber||"",added=raw.match(/\+\s*\d+/)?.[0]||"";return mm+":"+ss+(added?" "+added:"")+(period?" · P"+period:"");}
 if(type.completed||state==="post")return "Finalizado";
 return raw?spanishStatus(raw):"Tiempo no publicado"
}
function statLabel(key){const raw=String(key||"").replace(/[_-]/g," ").trim(),k=raw.toLowerCase().replace(/[^a-z]/g,"");const d={possession:"Posesión",possessionpct:"Posesión",shots:"Tiros",shotsontarget:"Tiros a puerta",shotsofftarget:"Tiros fuera",blockedshots:"Tiros bloqueados",corners:"Saques de esquina",fouls:"Faltas",yellowcards:"Tarjetas amarillas",redcards:"Tarjetas rojas",offsides:"Fuera de juego",totalpasses:"Pases totales",passes:"Pases",accuratepasses:"Pases precisos",passaccuracy:"Precisión de pases",saves:"Paradas",tackles:"Entradas",clearances:"Despejes",touches:"Toques",goals:"Goles",assists:"Asistencias",rebounds:"Rebotes",offensiverebounds:"Rebotes ofensivos",defensiverebounds:"Rebotes defensivos",steals:"Robos",blocks:"Tapones",turnovers:"Pérdidas",runs:"Carreras",hits:"Hits",errors:"Errores",strikeouts:"Ponches",baseonballs:"Bases por bolas",atbats:"Turnos al bate",inningspitched:"Entradas lanzadas",earnedruns:"Carreras limpias",hitsallowed:"Hits permitidos",homeruns:"Jonrones",battersfaced:"Bateadores enfrentados",fielding:"Defensa",batting:"Bateo",pitching:"Lanzamiento",team:"Equipo",general:"General",offensive:"Ataque",defensive:"Defensa",passing:"Pases",shooting:"Tiros",goalkeeping:"Portería"};if(d[k])return d[k];const m=Object.keys(d).sort((a,b)=>b.length-a.length).find(x=>k.includes(x));if(m)return d[m];return raw.split(/[ ·]/).map(w=>d[w.toLowerCase()]||w.replace(/\b\w/g,c=>c.toUpperCase())).join(" · ")}
function translateEvent(s){let v=String(s||"");[[/Goal/gi,"Gol"],[/Yellow Card/gi,"Tarjeta amarilla"],[/Red Card/gi,"Tarjeta roja"],[/Substitution/gi,"Sustitución"],[/Corner Kick/gi,"Tiro de esquina"],[/Offside/gi,"Fuera de juego"],[/Penalty/gi,"Penalti"],[/Half Time/gi,"Descanso"],[/Full Time/gi,"Final del partido"],[/Kick Off/gi,"Inicio del partido"],[/Shot on Goal/gi,"Tiro a puerta"],[/Shot Off Goal/gi,"Tiro fuera"],[/Foul/gi,"Falta"],[/Free Kick/gi,"Tiro libre"],[/End of Period/gi,"Fin del período"],[/Three Pointer/gi,"Triple"],[/Rebound/gi,"Rebote"],[/Turnover/gi,"Pérdida"],[/Steal/gi,"Robo"],[/Block/gi,"Tapón"],[/Strikeout/gi,"Ponche"],[/Home Run/gi,"Jonrón"],[/Walk/gi,"Base por bolas"],[/Single/gi,"Sencillo"],[/Double Play/gi,"Doble play"]].forEach(([r,t])=>v=v.replace(r,t));return v}
function possessionData(summary){const ts=summary?.boxscore?.teams||summary?.teams?.statistics||[];return ts.slice(0,2).map((t,i)=>{const st=t.statistics||t.stats||[],x=st.find(s=>/possession/i.test(s.name||s.label||s.abbreviation||""));return {name:t.team?.displayName||t.team?.name||t.displayName||teamNames()[i]||"Equipo",value:x?.displayValue??x?.value??x?.display??null}}).filter(x=>x.value!==null)}
function renderPossession(summary){const p=possessionData(summary);if(p.length<2)return '<div class="possession-box"><b>Posesión del balón</b><p>El proveedor todavía no publica el porcentaje de posesión en este partido.</p></div>';const v=p.map(x=>parseFloat(String(x.value).replace("%","")));if(!v.every(Number.isFinite))return '<div class="possession-box"><b>Posesión del balón</b><p>'+esc(p.map(x=>x.name+": "+x.value).join(" · "))+'</p></div>';const total=v[0]+v[1]||100,a=Math.round(v[0]/total*100),b=100-a,h=possessionSnapshots[String(currentGame?.id)]||[];return '<section class="possession-box"><div class="possession-title"><b>Posesión en vivo</b><span>'+a+'% — '+b+'%</span></div><div class="possession-names"><span>'+esc(p[0].name)+'</span><span>'+esc(p[1].name)+'</span></div><div class="possession-track"><i style="width:'+a+'%"></i></div><div class="possession-history"><b>Línea de tiempo de posesión</b>'+(h.length?h.slice(-8).map(x=>'<span>'+esc(x.time)+' · '+x.a+'% — '+x.b+'%</span>').join(""):'<span>Se irá formando con cada actualización en vivo.</span>')+'</div></section>'}
function recordPossession(){const p=possessionData(currentSummary);if(p.length<2)return;const v=p.map(x=>parseFloat(String(x.value).replace("%","")));if(!v.every(Number.isFinite))return;const t=v[0]+v[1]||100,key=String(currentGame?.id),h=possessionSnapshots[key]||(possessionSnapshots[key]=[]),a=Math.round(v[0]/t*100),b=100-a,last=h[h.length-1];if(!last||last.a!==a||last.b!==b){h.push({time:new Date().toLocaleTimeString("es",{hour:"2-digit",minute:"2-digit"}),a,b});if(h.length>24)h.shift()}}
function renderPeriodScoreStrip(game){
 const competitors=game?.competitions?.[0]?.competitors||[];
 const rows=competitors.map(c=>({name:c.team?.displayName||c.team?.name||"Equipo",scores:Array.isArray(c.linescores)?c.linescores:[],total:c.score??"–"}));
 if(rows.length<2||!rows.some(x=>x.scores.length))return "";
 const kind=game._sport||"soccer",count=Math.max(...rows.map(x=>x.scores.length));
 const labels=Array.from({length:count},(_,i)=>kind==="basketball"?"Q"+(i+1):kind==="baseball"?String(i+1):(["1T","2T"][i]||String(i+1)));
 return '<div class="period-score-strip"><div class="period-score-label">'+(kind==="basketball"?"POR CUARTOS":kind==="baseball"?"POR ENTRADAS":"PARCIALES")+'</div><div class="period-score-grid" style="--period-count:'+count+'"><span></span>'+labels.map(x=>'<b>'+x+'</b>').join("")+'<b>T</b>'+rows.map(row=>'<span>'+esc(row.name)+'</span>'+labels.map((_,i)=>'<b>'+esc(row.scores[i]?.displayValue??row.scores[i]?.value??row.scores[i]?.score??"–")+'</b>').join("")+'<strong>'+esc(row.total)+'</strong>').join("")+'</div></div>';
}
window.details=async i=>{
 currentGame=games[i];if(currentGame?._sport){sport=currentGame._sport;fillLeagues();if(currentGame._league)$("#league").value=currentGame._league;}currentSummary=null;
 const c=currentGame.competitions?.[0],cs=c?.competitors||[];
 const home=cs.find(x=>x.homeAway==="home")||cs[0]||{},away=cs.find(x=>x.homeAway==="away")||cs[1]||{};
 const teamBlock=(x,label)=>'<div class="match-team"><div class="match-logo">'+crest(x.team)+'</div><b>'+esc(x.team?.displayName||x.team?.name||label)+'</b></div>';
 const sportTabs=currentGame._sport==="basketball"?[["overview","Resumen"],["timeline","Jugada a jugada"],["lineups","Jugadores"],["stats","Estadísticas"],["h2h","Enfrentamientos"],["prediction","Predicción"]]:currentGame._sport==="baseball"?[["overview","Resumen"],["timeline","Jugadas"],["lineups","Bateo y lanzadores"],["stats","Estadísticas"],["venue","Estadio"],["prediction","Predicción"]]:[["overview","Resumen"],["timeline","Minuto a minuto"],["lineups","Alineaciones"],["standings","Clasificación"],["stats","Estadísticas"],["h2h","Cara a cara"],["prediction","Predicción"]];
 $("#detail").innerHTML='<div class="match-competition">'+esc(currentGame.season?.name||$("#league").selectedOptions[0]?.textContent||"PARTIDO")+'</div><section class="match-scoreboard">'+teamBlock(home,"Local")+'<div class="match-center"><div class="match-score" id="matchScoreValue">'+(currentGame.status?.type?.state==="pre"?"VS":esc(home.score??"–")+' <span>:</span> '+esc(away.score??"–"))+'</div><div class="match-status" id="matchClock">'+esc(matchClock(currentGame))+'</div></div>'+teamBlock(away,"Visitante")+'</section>'+renderPeriodScoreStrip(currentGame)+'<div class="detail-tabs">'+sportTabs.map((x,i)=>'<button class="'+(i===0?"active":"")+'" data-tab="'+x[0]+'">'+x[1]+'</button>').join("")+'</div><div id="tabContent" class="placeholder">Cargando información del encuentro…</div>';
 $("#modal").classList.remove("hidden");document.body.style.overflow="hidden";await loadSummary();showTab("overview")
};
async function loadSummary(force=false){
 const id=currentGame?.id;if(!id)return;
 const cacheKey=[sport,$("#league").value,id].join(":");
 if(!force&&summaryCache[cacheKey]){currentSummary=summaryCache[cacheKey];return}
 try{
  if(currentGame?._source==="sportapi"){
   if(currentGame._sport==="soccer"){
    const raw=await sportApiRequest("/fixtures/"+encodeURIComponent(id),30),m=raw.fixture||raw.data||raw;
    const plays=(m.events||[]).map((e,i)=>({id:e.id||i,type:{text:e.event_type||e.type||"Evento"},text:e.extra_info||e.event_type||e.type||"",minute:e.minute||"",player:{displayName:e.player_name||e.player||"Jugador"},team:{displayName:e.team_side==="home"?teamNames()[0]:teamNames()[1]}}));
    currentSummary={...m,plays:{items:plays},boxscore:{teams:[]},probableLineups:[],gameInfo:{venue:{fullName:m.home_stadium||m.venue||"Estadio no publicado",capacity:m.capacity||null}}};
   }else if(currentGame._sport==="basketball"){
    const raw=await sportApiRequest("/basketball/games/"+encodeURIComponent(id),30),m=raw.data||raw,stats=m.stats||{};
    const toStats=o=>Object.entries(o||{}).map(([name,value])=>({name,displayValue:String(value)}));
    currentSummary={...m,boxscore:{teams:[{team:{displayName:m.home?.name||teamNames()[0]},statistics:toStats(stats.home)},{team:{displayName:m.away?.name||teamNames()[1]},statistics:toStats(stats.away)}]},plays:{items:[]},probableLineups:[],gameInfo:{venue:{fullName:m.venue||"Estadio no publicado"}}};
   }else currentSummary={boxscore:{teams:[]},plays:{items:[]},probableLineups:[],gameInfo:{}};
  }else if(currentGame?._source==="sportscore"){
   const sportName=sport==="soccer"?"football":"basketball";
   const lookup=currentGame._slug?("slug="+encodeURIComponent(currentGame._slug)):("id="+encodeURIComponent(id));
   const r=await fetch("https://sportscore.com/api/widget/match/?sport="+sportName+"&"+lookup+"&src=scorelive");
   if(!r.ok)throw Error("detail unavailable");
   const raw=await r.json(),m=raw.match||raw;
   currentSummary={...m,rosters:m.rosters||m.lineups||m.teams,plays:m.plays||m.timeline||m.events,headToHead:m.head_to_head||m.headToHead,predictor:m.prediction||m.predictions||m.odds,gameInfo:m.gameInfo||{venue:m.venue,attendance:m.attendance}};
  }else if(currentGame?._source==="mlbstats"){
   const r=await fetch("https://statsapi.mlb.com/api/v1.1/game/"+encodeURIComponent(id)+"/feed/live");
   if(!r.ok)throw Error("MLB game feed unavailable");
   const raw=await r.json(),box=raw.liveData?.boxscore||{},gameData=raw.gameData||{};
   const sides=["home","away"].map(side=>{
    const t=box.teams?.[side]||{},stats=Object.entries(t.teamStats||{}).flatMap(([group,values])=>Object.entries(values||{}).map(([key,value])=>({name:group+" · "+key,displayValue:String(value)})));
    const battingOrder=(t.battingOrder||[]).map(String);const roster=Object.values(t.players||{}).map(p=>({displayName:p.person?.fullName||"Jugador",position:{abbreviation:p.position?.abbreviation||""},jersey:p.jerseyNumber||"",starter:battingOrder.includes(String(p.person?.id)),battingOrder:battingOrder.indexOf(String(p.person?.id))}));
    return {team:{displayName:t.team?.name||side},statistics:stats,roster};
   });
   const plays=(raw.liveData?.plays?.allPlays||[]).map(p=>({clock:{displayValue:p.about?.inning?((p.about.isTopInning?"Alta":"Baja")+" · Entrada "+p.about.inning):""},text:p.result?.description||p.result?.event||"",shortText:[p.matchup?.batter?.fullName&&("Bateador: "+p.matchup.batter.fullName),p.matchup?.pitcher?.fullName&&("Lanzador: "+p.matchup.pitcher.fullName),p.result?.eventType&&("Acción: "+p.result.eventType),p.result?.type&&("Resultado: "+p.result.type),p.result?.rbi>0&&("Carreras impulsadas: "+p.result.rbi),p.about?.outs!=null&&("Outs: "+p.about.outs)].filter(Boolean).join(" · "),team:{displayName:p.matchup?.batter?.fullName||""}}));
   const venue=gameData.venue||{};
   currentSummary={boxscore:{teams:sides},probableLineups:sides.map(s=>({team:s.team,roster:s.roster})),plays:{items:plays},gameInfo:{venue:{fullName:venue.name||"Estadio no publicado",address:{city:venue.location||"",country:""}},baseRunners:raw.liveData?.linescore?{first:!!raw.liveData.linescore.offense?.first,second:!!raw.liveData.linescore.offense?.second,third:!!raw.liveData.linescore.offense?.third,outs:raw.liveData.linescore.outs??null,inning:raw.liveData.linescore.currentInning??null,half:raw.liveData.linescore.inningState||""}:null}};
  }else{
   const url=apiBase()+"/summary?event="+encodeURIComponent(id);
   const r=await fetch(url);if(!r.ok)throw Error("summary unavailable");currentSummary=await r.json();try{const pr=await fetch(apiBase()+"/playbyplay?event="+encodeURIComponent(id));if(pr.ok){const pb=await pr.json();currentSummary.plays=currentSummary.plays||pb.plays||pb;currentSummary.commentary=currentSummary.commentary||pb.commentary||null;}}catch(e){}
  }
  summaryCache[cacheKey]=currentSummary;recordPossession();
 }catch(e){currentSummary={};}
}
function extractMatchEvents(summary){
 const arrays=[summary?.plays?.items,summary?.plays,summary?.commentary?.items,summary?.commentary,summary?.keyEvents,summary?.scoringPlays];
 const out=[];arrays.forEach(a=>{if(Array.isArray(a))out.push(...a);else if(Array.isArray(a?.items))out.push(...a.items)});
 const seen=new Set();return out.filter(x=>{const k=JSON.stringify([x.id,x.clock?.displayValue,x.text,x.shortText]);if(seen.has(k))return false;seen.add(k);return true});
}
function eventDescription(x){
 const type=String(x.type?.text||x.type?.name||x.type||x.result?.event||"");
 const text=x.text||x.shortText||x.result?.description||x.result?.event||"";
 const people=(x.participants||[]).map(p=>p.athlete?.displayName||p.player?.displayName||p.displayName||"").filter(Boolean);
 return [translateEvent(type),text,x.athlete?.displayName||x.player?.displayName||"",people.join(", "),x.team?.displayName||""].filter(Boolean).join(" · ");
}
function renderMatchIncidents(summary){
 const events=extractMatchEvents(summary).map(x=>{
  const type=String(x.type?.text||x.type?.name||x.type?.description||x.type?.id||x.type||"");
  const detail=translateEvent(String(x.text||x.shortText||x.description||x.result?.description||x.result?.event||""));
  const raw=(type+" "+detail+" "+String(x.shortType||"")).toLowerCase();
  return {x,raw,sub:/substitution|sustituci|cambio/.test(raw),yellow:/yellow.?card|yellowcard|tarjeta amarilla/.test(raw)||String(x.type?.id||"")==="2",red:/red.?card|redcard|tarjeta roja/.test(raw)||String(x.type?.id||"")==="3",goal:/goal|gol|scored/.test(raw)||String(x.type?.id||"")==="1"};
 }).filter(e=>e.sub||e.yellow||e.red||e.goal);
 if(!events.length)return '<p>El proveedor todavía no ha publicado goles, tarjetas ni sustituciones detalladas para este encuentro.</p>';
 return '<ul class="incident-list">'+events.map(({x,sub,yellow,red,goal})=>{
  const time=x.clock?.displayValue||x.time?.displayValue||x.minute||x.period?.displayValue||x.displayClock||"Minuto no publicado",p=x.participants||[];
  const athlete=x.athlete?.displayName||x.player?.displayName||x.scorer?.displayName||p[0]?.athlete?.displayName||p[0]?.player?.displayName||p[0]?.displayName||"Jugador no identificado";
  const out=x.substitution?.out?.displayName||x.playerOut?.displayName||x.out?.displayName||p[0]?.athlete?.displayName||"";
  const incoming=x.substitution?.in?.displayName||x.playerIn?.displayName||x.in?.displayName||p[1]?.athlete?.displayName||"";
  let icon="",desc="";
  if(sub){icon='<span class="event-icon out">⬇</span><span class="event-icon in">⬆</span>';desc=(out||"Jugador")+' sale · '+(incoming||"Jugador")+' entra';}
  else if(yellow){icon='<span class="card-icon yellow" aria-label="Tarjeta amarilla"></span>';desc='Tarjeta amarilla para '+athlete;}
  else if(red){icon='<span class="card-icon red" aria-label="Tarjeta roja"></span>';desc='Tarjeta roja para '+athlete;}
  else if(goal){icon='<span class="goal-icon" aria-label="Gol">⚽</span>';desc='Gol de '+athlete;}
  return '<li class="'+(goal?'goal-event':yellow?'yellow-event':red?'red-event':'sub-event')+'"><time>'+esc(time)+'</time><span class="incident-symbol">'+icon+'</span><span class="incident-description">'+esc(desc)+'</span></li>';
 }).join('')+'</ul>';
}

function renderStandings(summary){
 const groupRows=Array.isArray(summary?.standings?.groups)?summary.standings.groups.flatMap(g=>g.standings?.entries||g.entries||[]):[];
 const data=summary?.standings?.entries||groupRows||summary?.league?.standings?.entries||[];
 if(!Array.isArray(data)||!data.length)return '<p>La clasificación de esta competición no está disponible en la fuente para este partido.</p>';
 const value=(entry,keys)=>{const stats=entry.stats||[];const found=stats.find(x=>keys.includes(String(x.name||x.abbreviation||"").toLowerCase()));return found?.displayValue??found?.value??"—"};
 return '<div class="standings-table"><div class="standings-row standings-head"><b>#</b><b>Equipo</b><b>PJ</b><b>G</b><b>E</b><b>P</b><b>PTS</b></div>'+data.map((e,i)=>'<div class="standings-row"><b>'+(i+1)+'</b><span>'+esc(e.team?.displayName||e.team?.name||e.name||"Equipo")+'</span><span>'+esc(value(e,["gamesplayed","played"]))+'</span><span>'+esc(value(e,["wins","win"]))+'</span><span>'+esc(value(e,["ties","draws","tie"]))+'</span><span>'+esc(value(e,["losses","loss"]))+'</span><strong>'+esc(value(e,["points","pts"]))+'</strong></div>').join("")+'</div>';
}
function renderBaseDiamond(summary){
 const b=summary?.gameInfo?.baseRunners;if(!b)return '<p>La situación de corredores no está disponible para este momento del partido.</p>';
 const base=(key,label)=>'<span class="base '+(b[key]?'occupied':'')+'" aria-label="'+label+(b[key]?' ocupada':' vacía')+'"></span>';
 return '<section class="baseball-diamond-card"><div class="baseball-diamond"><i class="diamond-dirt"></i>'+base("second","Segunda base")+base("third","Tercera base")+base("first","Primera base")+'<span class="home-plate"></span></div><div class="baseball-state"><b>'+(b.half?esc(b.half):"Entrada")+' '+esc(b.inning??"—")+'</b><span>'+esc(b.outs??"—")+' outs</span></div></section>';
}
function showTab(tab){
 activeDetailTab=tab;
 document.querySelectorAll(".detail-tabs button").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
 const box=$("#tabContent");if(!box)return;
 if(!currentSummary){box.innerHTML="Consultando proveedor de estadísticas…";loadSummary().then(()=>showTab(tab));return}
 const c=currentGame?.competitions?.[0],cs=c?.competitors||[],names=teamNames();
 if(tab==="overview"){
  const v=c?.venue||currentSummary.gameInfo?.venue||{},imgs=v.images||[],photo=v.image?.href||v.image||imgs[0]?.href||imgs[0]?.url||"",capacity=v.capacity||v.seatingCapacity||v.maxCapacity||currentSummary.gameInfo?.venue?.capacity,venueName=v.fullName||v.name||"Estadio no publicado";
  box.innerHTML='<h3>Resumen del partido</h3><p>'+cs.map(x=>esc(x.team?.displayName||"Equipo")+" <b>"+esc(x.score??"–")+"</b>").join(" &nbsp; · &nbsp; ")+'</p><p>Estado: '+esc(spanishStatus(currentGame.status?.type?.detail||"Por confirmar"))+'</p><p>Competición: '+esc(currentGame.season?.name||$("#league").selectedOptions[0]?.textContent||"")+'</p><h3 class="stats-heading">Goles y cambios</h3>'+renderMatchIncidents(currentSummary)+'<h3 class="stats-heading">Estadio</h3><section class="venue-card">'+(photo?'<img class="venue-photo" src="'+esc(photo)+'" alt="Estadio '+esc(venueName)+'" loading="lazy">':'<div class="venue-photo-placeholder" id="venuePhotoPlaceholder">🏟️<span>Buscando fotografía del estadio…</span></div>')+'<b>'+esc(venueName)+'</b><p>Capacidad: '+esc(capacity?Number(capacity).toLocaleString("es")+" espectadores":"No publicada")+'</p></section>';
  if(currentGame?._sport==="baseball")box.innerHTML=box.innerHTML.replace('<h3 class="stats-heading">Goles y cambios</h3>','<h3 class="stats-heading">Situación del juego</h3>'+renderBaseDiamond(currentSummary)+'<h3 class="stats-heading">Jugadas destacadas</h3>');
  else if(currentGame?._sport==="basketball")box.innerHTML=box.innerHTML.replace("Goles y cambios","Resumen de acciones");
  if(!photo&&venueName!=="Estadio no publicado")loadVenuePhoto(venueName);
 }else if(tab==="standings"){
  box.innerHTML='<h3>Clasificación</h3>'+renderStandings(currentSummary);
 }else if(tab==="stats"){
  const live=!!(currentGame?.status?.type?.state==="in"||currentGame?.status?.type?.description?.toLowerCase().includes("live"));
  box.innerHTML='<div class="stats-live-head"><h3>Estadísticas del partido</h3><span>'+(live?'<i class="live-dot"></i> EN VIVO · Se actualiza automáticamente':'Datos del encuentro')+'</span></div>'+renderStats(currentSummary,names)+'<p class="stats-updated">' +(navigator.onLine?'Fuente conectada · última consulta: '+new Date().toLocaleTimeString():'Sin conexión · se muestran los últimos datos disponibles')+'</p>';
 }else if(tab==="venue"){
  const v=c?.venue||currentSummary.gameInfo?.venue||{},imgs=v.images||currentSummary.gameInfo?.venue?.images||[],photo=v.image?.href||v.image||imgs[0]?.href||imgs[0]?.url||currentSummary.gameInfo?.venue?.image?.href||"",capacity=v.capacity||v.seatingCapacity||v.maxCapacity||currentSummary.gameInfo?.venue?.capacity;
  const venueName=v.fullName||v.name||"Estadio no publicado";
  box.innerHTML='<h3>Estadio y sede</h3>'+(photo?'<img class="venue-photo" src="'+esc(photo)+'" alt="Estadio '+esc(venueName)+'" loading="lazy">' : '<div class="venue-photo-placeholder" id="venuePhotoPlaceholder">🏟️<span>Buscando fotografía de la sede…</span></div>')+'<p><b>'+esc(venueName)+'</b></p><p>'+esc([v.address?.city,v.address?.country].filter(Boolean).join(", ")||"Ubicación no disponible")+'</p><p>Capacidad: <b>'+esc(capacity?Number(capacity).toLocaleString("es")+" espectadores":"No publicada por la fuente")+'</b></p><p>Asistencia: '+esc(currentSummary.gameInfo?.attendance??"No publicada")+'</p><p>Superficie: '+esc(v.grass||v.surface||"No especificada")+'</p><small>Datos e imagen: ESPN / fuentes públicas cuando estén disponibles.</small>';
  if(!photo&&venueName!=="Estadio no publicado")loadVenuePhoto(venueName);
 }else if(tab==="lineups"){
  const groups=currentSummary.probableLineups||currentSummary.probable_lineups||currentSummary.rosters||currentSummary.lineups||currentSummary.boxscore?.players||[];
  box.innerHTML='<h3>'+(currentGame?._sport==="basketball"?"Jugadores y estadísticas individuales":currentGame?._sport==="baseball"?"Bateo y lanzadores":"Alineaciones y jugadores")+'</h3>'+(currentGame?._sport==="basketball"?renderPlayerBoxscore(currentSummary):renderRoster(groups,names));
 }else if(tab==="timeline"){
  const plays=extractMatchEvents(currentSummary);
  box.innerHTML='<h3>Narración minuto a minuto</h3><p class="muted">Acciones importantes narradas en español.</p>'+renderItems(plays,x=>[x.clock?.displayValue||x.time?.displayValue||x.period?.displayValue||"",translateEvent(eventDescription(x))].filter(Boolean).join(" · "),"El proveedor todavía no ofrece una narración escrita para este partido.");
 // ScoreLive: la sintaxis se valida en CI antes de empaquetar la APK.
const $=s=>document.querySelector(s);
const leagues={
 soccer:[["eng.1","Premier League"],["esp.1","LaLiga"],["ger.1","Bundesliga"],["ita.1","Serie A"],["fra.1","Ligue 1"],["eng.fa","FA Cup · Inglaterra"],["esp.copa_del_rey","Copa del Rey · España"],["ita.coppa_italia","Coppa Italia · Italia"],["ger.dfb_pokal","DFB-Pokal · Alemania"],["fra.coupe_de_france","Copa de Francia"],["ned.1","Eredivisie"],["por.1","Primeira Liga"],["bel.1","Pro League"],["tur.1","Super Lig"],["sco.1","Scottish Premiership"],["uefa.champions","Champions League"],["uefa.europa","Europa League"],["uefa.europa.conf","Conference League"],["eng.2","Championship"],["esp.2","LaLiga 2"],["ger.2","2. Bundesliga"],["ita.2","Serie B"],["fra.2","Ligue 2"],["ned.2","Eerste Divisie"],["eng.3","League One · Inglaterra"],["eng.4","League Two · Inglaterra"],["ger.3","3. Liga · Alemania"],["ita.3","Serie C · Italia"],["fra.3","National · Francia"],["ksa.1","Liga Profesional Saudí"],["afc.champions","Champions League Asiática"],["por.2","Liga Portugal 2"],["arg.2","Primera Nacional · Argentina"],["mex.2","Liga de Expansión · México"],["usa.usl.1","USL Championship · EE. UU."],["jpn.2","J2 League · Japón"],["bra.1","Brasil · Série A"],["bra.2","Brasil · Série B"],["arg.1","Argentina · Primera"]],
 baseball:[["mlb","Major League Baseball"]],
 basketball:[["nba","NBA"],["wnba","WNBA"],["euroleague","EuroLeague"]]
};
let sport="soccer",games=[],currentGame=null,currentSummary=null,summaryCache={},loadSequence=0,selectedDate=new Date(),activeDetailTab="overview",liveOnly=false,activeLeagueOnly=false,possessionSnapshots={},favorites=(()=>{try{const saved=JSON.parse(localStorage.getItem("sl-favorites")||"[]");return Array.isArray(saved)?saved:[]}catch(e){return[]}})(),favoriteCatalog=[],favoriteFixtureCache={},favoriteCatalogLoading=false,followedLeagues=(()=>{try{return JSON.parse(localStorage.getItem("sl-followed-leagues")||"[]")}catch(e){return[]}})(),activeFollowingTab="teams",followingEditing=false,newsCache={},sportApiKey=localStorage.getItem("sl-sportapi-key")||"",sportApiCache={};
function dateKey(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("");}
function dateISO(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
function shiftMonth(delta){
 const d=new Date(selectedDate),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+delta);
 const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(day,last));selectedDate=d;
 renderDateStrip();load();
}
function renderDateStrip(){
 const el=$("#datePicker");if(!el)return;
 const monthName=selectedDate.toLocaleDateString("es",{month:"long",year:"numeric"});
 const todayKey=dateISO(new Date()),start=new Date(selectedDate);start.setDate(start.getDate()-3);
 const days=Array.from({length:7},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);return d;});
 el.innerHTML='<div class="calendar-monthbar"><button type="button" class="month-arrow" id="datePrev" aria-label="Siete días anteriores">‹</button><b>'+monthName.toUpperCase()+'</b><button type="button" class="month-arrow" id="dateNext" aria-label="Siete días siguientes">›</button></div><div class="calendar-days">'+days.map(d=>{const key=dateISO(d),active=key===dateISO(selectedDate),today=key===todayKey;return '<button class="day-chip '+(active?"active":"")+'" data-date="'+key+'"><b>'+(today?"HOY":d.toLocaleDateString("es",{weekday:"short"}).replace(".","").toUpperCase())+'</b><span>'+String(d.getDate()).padStart(2,"0")+'</span></button>'}).join("")+'</div>';
 $("#datePrev").onclick=()=>{selectedDate=new Date(selectedDate);selectedDate.setDate(selectedDate.getDate()-7);renderDateStrip();load()};
 $("#dateNext").onclick=()=>{selectedDate=new Date(selectedDate);selectedDate.setDate(selectedDate.getDate()+7);renderDateStrip();load()};
 el.querySelectorAll("[data-date]").forEach(b=>b.onclick=()=>{selectedDate=new Date(b.dataset.date+"T12:00:00");renderDateStrip();load()});
 const active=el.querySelector(".day-chip.active");if(active)active.scrollIntoView({block:"nearest",inline:"center"});
 const longDate=selectedDate.toLocaleDateString("es",{weekday:"long",day:"numeric",month:"long"}),dateLabel=$("#dateLine"),titleDate=$("#homeDateTitle");if(dateLabel)dateLabel.textContent="PARTIDOS · "+longDate.toUpperCase();if(titleDate)titleDate.textContent=dateISO(selectedDate)===todayKey?"de hoy":selectedDate.toLocaleDateString("es",{day:"numeric",month:"short"});
}
const colors=["#b7f34a","#ffd43b","#4b9cff","#ff555d","#ff8b42","#b08b45","#a77bff","#ff75b7"];
const sportPath=()=>sport==="baseball"?"baseball/mlb":sport==="basketball"?"basketball/"+$("#league").value:"soccer/"+$("#league").value;
function setColor(c){document.documentElement.style.setProperty("--accent",c);localStorage.setItem("sl-color",c);document.querySelectorAll(".swatch").forEach(b=>b.classList.toggle("selected",b.dataset.c===c))}

function applyTheme(theme){
 document.body.classList.toggle("light",theme==="light");
 document.body.classList.toggle("amoled",theme==="amoled");
 localStorage.setItem("sl-theme",theme);
 const sel=$("#themeSelect");if(sel)sel.value=theme;
}
const uiText={
 es:{home:"Partidos",news:"Noticias",leagues:"Ligas",favorites:"Siguiendo",settings:"Más",settingsTitle:"Configuración",appearance:"Apariencia",accent:"Color de la aplicación",theme:"Tema",language:"Idioma",support:"Ayuda y soporte",type:"Tipo de reporte",details:"Cuéntanos qué ocurrió",send:"Enviar reporte",directory:"Equipos de esta competición",hint:"Describe el error o tu sugerencia. Se abrirá GitHub para enviar el reporte.",league:"Competición",refresh:"Actualizar"},
 en:{home:"Matches",news:"News",leagues:"Leagues",favorites:"Following",settings:"More",settingsTitle:"Settings",appearance:"Appearance",accent:"App color",theme:"Theme",language:"Language",support:"Help & support",type:"Report type",details:"Tell us what happened",send:"Send report",directory:"Teams in this competition",hint:"Describe the issue or suggestion. GitHub will open so you can submit it.",league:"Competition",refresh:"Refresh"},
 pt:{home:"Jogos",news:"Notícias",leagues:"Ligas",favorites:"Seguindo",settings:"Mais",settingsTitle:"Configurações",appearance:"Aparência",accent:"Cor do aplicativo",theme:"Tema",language:"Idioma",support:"Ajuda e suporte",type:"Tipo de relato",details:"Conte o que aconteceu",send:"Enviar relato",directory:"Equipes desta competição",hint:"Descreva o erro ou sugestão. O GitHub será aberto para enviar o relato.",league:"Competição",refresh:"Atualizar"}
};
function applyLanguage(lang){
 if(!uiText[lang])lang="es";
 localStorage.setItem("sl-language",lang);document.documentElement.lang=lang;
 const t=uiText[lang]||uiText.es,english=lang==="en",portuguese=lang==="pt";
 const put=(id,value)=>{const el=$("#"+id);if(el)el.textContent=value;};
 put("navHome",t.home);put("navNews",t.news);put("navLeagues",t.leagues);put("navFavorites",t.favorites);put("navSettings",t.settings);
 put("settingsTitle",t.settingsTitle);put("appearanceTitle",t.appearance);put("accentLabel",t.accent);
 put("themeLabel",t.theme);put("languageLabel",t.language);put("supportTitle",t.support);
 put("reportTypeLabel",t.type);put("reportTextLabel",t.details);put("sendFeedback",t.send);
 put("directoryTitle",t.directory);put("feedbackHint",t.hint);
 const brand=document.querySelector(".brand small");if(brand)brand.textContent=english?"LIVE SPORTS":portuguese?"ESPORTES AO VIVO":"DEPORTES EN DIRECTO";
 const eyebrow=document.querySelector(".home-heading .eyebrow");if(eyebrow)eyebrow.textContent=english?"SCORE CENTER":portuguese?"CENTRO DE RESULTADOS":"CENTRO DE MARCADORES";
 const hero=document.querySelector(".home-heading h1");if(hero)hero.firstChild.textContent=english?"Matches ":portuguese?"Jogos ":"Partidos ";
 
 const leagueLabel=document.querySelector('label[for="league"]');if(leagueLabel)leagueLabel.textContent=t.league;
 const refresh=$("#refresh");if(refresh)refresh.textContent=t.refresh;
 const live=$("#liveOnlyBtn");if(live&&!live.classList.contains("active"))live.textContent=english?"● LIVE":portuguese?"● AO VIVO":"● EN VIVO";
 const date=$("#dateLine");if(date)date.textContent=english?"MATCHES FOR SELECTED DAY":portuguese?"JOGOS DO DIA SELECIONADO":"PARTIDOS DEL DÍA SELECCIONADO";
 const sportLabels=english?["SOCCER","BASEBALL","NBA","EUROLEAGUE"]:portuguese?["FUTEBOL","BEISEBOL","NBA","EUROLIGA"]:["FÚTBOL","BÉISBOL","NBA","EUROLIGA"];
 document.querySelectorAll("[data-sport] b").forEach((el,i)=>{if(sportLabels[i])el.textContent=sportLabels[i]});
 const search=$("#favoriteSearch");if(search)search.placeholder=english?"Search team or league…":portuguese?"Buscar equipe ou liga…":"Buscar equipo o liga…";
 const allOption=$("#favoriteLeagues option[value='all']");if(allOption)allOption.textContent=english?"All leagues":portuguese?"Todas as ligas":"Todas las ligas";
 const note=document.querySelector(".note p");if(note)note.textContent=english?"Scores depend on data-provider availability. Lineups and advanced statistics appear when reliable data is available.":portuguese?"Os resultados dependem da disponibilidade dos provedores de dados. Escalações e estatísticas avançadas aparecem quando houver dados confiáveis.":"Los marcadores dependen de la disponibilidad de los proveedores de datos. Las alineaciones y estadísticas avanzadas se mostrarán cuando exista una fuente fiable.";
}

function sendFeedback(){
 const type=$("#feedbackType").value,detail=$("#feedbackText").value.trim();
 if(!detail){$("#feedbackText").focus();return;}
 const title="[ScoreLive] "+type+": "+detail.slice(0,65);
 const body="Tipo: "+type+"\n\nDescripción:\n"+detail+"\n\nVersión: 1.0\nIdioma: "+(localStorage.getItem("sl-language")||"es")+"\nTema: "+(localStorage.getItem("sl-theme")||"dark")+"\nPlataforma: "+navigator.userAgent+"\nConexión: "+(navigator.onLine?"online":"offline");
 const url="https://github.com/vincentalegria9105/ScoreLive/issues/new?title="+encodeURIComponent(title)+"&body="+encodeURIComponent(body);
 window.open(url,"_blank","noopener");
}

function updateNetworkStatus(message){
 let bar=$("#networkStatus");
 if(!bar){bar=document.createElement("div");bar.id="networkStatus";bar.setAttribute("role","status");document.querySelector("header").insertAdjacentElement("afterend",bar)}
 if(!navigator.onLine){bar.textContent="⚠ SIN CONEXIÓN A INTERNET · Comprueba tu Wi-Fi o datos móviles";bar.className="network-status offline"}
 else if(message){bar.textContent="⚠ "+message;bar.className="network-status limited"}
 else{bar.textContent="✓ CONECTADO A INTERNET";bar.className="network-status online"}
}
function init(){
 updateNetworkStatus();
 window.addEventListener("offline",()=>{updateNetworkStatus();$("#games").innerHTML="<div class=empty>Estás sin conexión a internet. Conéctate para consultar los marcadores en directo.</div>"});
 window.addEventListener("online",()=>{updateNetworkStatus();load()});
 const saved=localStorage.getItem("sl-color");if(saved)setColor(saved);
 applyTheme(localStorage.getItem("sl-theme")||"dark");applyLanguage(localStorage.getItem("sl-language")||"es");
 $("#dateLine").textContent="PARTIDOS DEL DÍA SELECCIONADO";renderDateStrip();
 $("#liveOnlyBtn").onclick=()=>{liveOnly=!liveOnly;document.body.classList.toggle("live-mode",liveOnly);$("#liveOnlyBtn").classList.toggle("active",liveOnly);$("#liveOnlyBtn").textContent=liveOnly?"● TODOS LOS DEPORTES EN VIVO · TOCAR PARA QUITAR":"● EN VIVO";load()};
 $("#league").onchange=()=>{activeLeagueOnly=true;renderHomeTeams();document.querySelectorAll("[data-sport]").forEach(b=>b.classList.toggle("active",b.dataset.sport===sport&&b.dataset.league===$("#league").value));load()};$("#refresh").onclick=load;document.querySelectorAll("[data-sport]").forEach(b=>b.onclick=()=>{sport=b.dataset.sport;activeLeagueOnly=!!b.dataset.league;liveOnly=false;document.body.classList.remove("live-mode");$("#liveOnlyBtn").classList.remove("active");$("#liveOnlyBtn").textContent="● EN VIVO";fillLeagues();$("#league").value=b.dataset.league||leagues[sport][0][0];document.querySelectorAll("[data-sport]").forEach(x=>x.classList.toggle("active",x===b));renderHomeTeams();load()});
 $("#themeBtn").onclick=()=>applyTheme(document.body.classList.contains("light")?"dark":"light");
 $("#settingsBtn").onclick=()=>showPage("settingsPage");
 $("#themeSelect").value=localStorage.getItem("sl-theme")||"dark";
 $("#themeSelect").onchange=e=>applyTheme(e.target.value);
 $("#languageSelect").value=localStorage.getItem("sl-language")||"es";
 $("#languageSelect").onchange=e=>applyLanguage(e.target.value);
 $("#sendFeedback").onclick=sendFeedback;$("#saveSportApiKey")?.addEventListener("click",saveSportApiKey);
 $("#close").onclick=()=>{$("#modal").classList.add("hidden");document.body.style.overflow=""};
 $("#swatches").innerHTML=colors.map(c=>'<button class="swatch" style="background:'+c+'" data-c="'+c+'" aria-label="Color"></button>').join("");
 document.querySelectorAll(".swatch").forEach(b=>b.onclick=()=>setColor(b.dataset.c));
 $("#detail").addEventListener("click",e=>{const b=e.target.closest("[data-tab]");if(b)showTab(b.dataset.tab)});
 $("#bottomNav").addEventListener("click",e=>{const b=e.target.closest("[data-page]");if(b)showPage(b.dataset.page)});$("#leagueHubSearch")?.addEventListener("input",renderLeagueHub);document.querySelectorAll("[data-follow-tab]").forEach(b=>b.onclick=()=>{activeFollowingTab=b.dataset.followTab;renderFollowingPage()});$("#editFollowing")?.addEventListener("click",()=>{followingEditing=!followingEditing;$("#editFollowing").textContent=followingEditing?"Listo":"Editar";renderFollowingPage();renderFavoriteCatalog()});
 $("#favoriteSearch").addEventListener("input",renderFavoriteCatalog);
 $("#favoriteLeagues").addEventListener("change",renderFavoriteCatalog);
 fillLeagues();renderHomeTeams();if($("#sportApiKeyInput"))$("#sportApiKeyInput").value=sportApiKey;$("#favoriteLeagues").innerHTML='<option value="all">Todas las ligas</option>'+Object.entries(leagues).flatMap(([sp,arr])=>arr.map(([id,n])=>'<option value="'+sp+"|"+id+'">'+n+'</option>')).join("");renderDateStrip();renderFavoriteLeagueDirectory();load();loadFavoriteCatalog();
 // Actualiza los marcadores automáticamente mientras la app está visible.
 setInterval(()=>{if(!document.hidden){load().then(()=>refreshOpenMatch())}},120000);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)load()});
 if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
}
function leagueFlag(id){const map={"eng":"\u{1F3F4}\u{E0067}\u{E006E}\u{E0067}\u{E006C}\u{E007F}","ksa":"🇸🇦","esp":"🇪🇸","ger":"🇩🇪","ita":"🇮🇹","fra":"🇫🇷","ned":"🇳🇱","por":"🇵🇹","bel":"🇧🇪","tur":"🇹🇷","sco":"\u{1F3F4}\u{E0067}\u{E0073}\u{E0063}\u{E0074}\u{E007F}","uefa":"🇪🇺","arg":"🇦🇷","mex":"🇲🇽","usa":"🇺🇸","jpn":"🇯🇵","bra":"🇧🇷","mlb":"🇺🇸","nba":"🇺🇸","wnba":"🇺🇸","euroleague":"🇪🇺"};return map[String(id).split(".")[0]]||"🌍"}
function fillLeagues(){$("#league").innerHTML=leagues[sport].map(([v,n])=>'<option value="'+v+'">'+leagueFlag(v)+' '+n+'</option>').join("")}
function selectSport(next){sport=next;liveOnly=false;$("#liveOnlyBtn").classList.remove("active");$("#liveOnlyBtn").textContent="● EN VIVO";document.querySelectorAll("[data-sport]").forEach(b=>b.classList.toggle("active",b.dataset.sport===sport));fillLeagues();load()}
function apiBase(){return "https://site.api.espn.com/apis/site/v2/sports/"+sportPath()}
async function fetchWithTimeout(url,options={},ms=12000){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);try{return await fetch(url,{...options,signal:controller.signal})}finally{clearTimeout(timer)}}
async function sportApiRequest(path,cacheSeconds=90){
 const key=sportApiKey.trim();if(!key)throw Error("Falta la clave gratuita de SportAPI");
 const cached=sportApiCache[path];if(cached&&Date.now()-cached.time<cacheSeconds*1000)return cached.data;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const r=await fetch("https://sportapi.ai/api"+path,{headers:{"X-Api-Key":key,Accept:"application/json"},signal:controller.signal});
  const data=await r.json().catch(()=>({}));
  if(!r.ok||data.success===false)throw Error(data.error||("SportAPI "+r.status));
  sportApiCache[path]={time:Date.now(),data};return data;
 }finally{clearTimeout(timer)}
}
function sportApiNormalizeName(v){return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"")}
function sportApiLeagueMatches(appId,appName,apiLeague){
 const a=sportApiNormalizeName(appName),b=sportApiNormalizeName(apiLeague?.name);
 if(!a||!b)return false;
 const prefix=String(appId||"").split(".")[0],geoMap={eng:"GB-ENG",esp:"ES",ger:"DE",ita:"IT",fra:"FR",ned:"NL",por:"PT",bel:"BE",tur:"TR",sco:"GB-SCT",ksa:"SA",arg:"AR",mex:"MX",usa:"US",jpn:"JP",bra:"BR"};
 const expected=geoMap[prefix],actual=String(apiLeague?.geo||apiLeague?.country||"").toUpperCase();
 const geoOk=!expected||!actual||actual.includes(expected);
 if((a===b||a.includes(b)||b.includes(a))&&geoOk)return true;
 const aliases={
  "eng.1":["premierleague"],"eng.2":["championship"],"eng.3":["leagueone"],"eng.4":["leaguetwo"],
  "esp.1":["laliga","laligaprimera"],"esp.2":["laliga2","laligasegunda"],
  "ger.1":["bundesliga"],"ger.2":["2bundesliga"],"ger.3":["3liga"],
  "ita.1":["seriea"],"ita.2":["serieb"],"ita.3":["seriec"],
  "fra.1":["ligue1"],"fra.2":["ligue2"],"ned.1":["eredivisie"],"ned.2":["eerstedivisie"],
  "por.1":["primeiraliga"],"por.2":["ligaportugal2"],"bel.1":["belgianproleague","proleague"],
  "tur.1":["superlig"],"sco.1":["scottishpremiership"],"uefa.champions":["uefachampionsleague","championsleague"],
  "uefa.europa":["uefaeuropaleague","europaleague"],"uefa.europa.conf":["uefaeuropaconferenceleague","conferenceleague"],
  "ksa.1":["saudiproleague"],"afc.champions":["afcchampionsleague"],"bra.1":["brasileiraoseriea","seriea"],"bra.2":["brasileiraoserieb","serieb"],
  "arg.1":["argentinaprimera","primeradivision"],"arg.2":["primeranacional"],"mex.2":["ligadeexpansionmx"],"usa.usl.1":["uslchampionship"],"jpn.2":["j2league"]
 };
 return geoOk&&(aliases[appId]||[]).includes(b);
}
function sportApiStatus(status,live,minute){
 const s=String(status||"").toUpperCase(),finished=["FT","AET","PENS","AOT","AP","FINAL","FINISHED"].includes(s),playing=!!live||["LIVE","1H","2H","HT","ET","BT","P","Q1","Q2","Q3","Q4","H1","H2","OT","P1","P2","P3"].includes(s);
 return {type:{state:finished?"post":playing?"in":"pre",completed:finished,shortDetail:minute?String(minute):s||"Programado",detail:s||"Programado",description:s||"Programado"}};
}
function sportApiTeam(t){
 if(!t)return null;
 const id=t.id??t.team_id??null,name=t.name||t.display_name||t.displayName||"Equipo";
 return {id,displayName:name,name,abbreviation:t.abbreviation||t.short_name||"",logo:t.logo_url||(id?"https://sportapi.ai/api/teams/"+id+"/logo":"")};
}
function sportApiFootballEvent(m,leagueId){
 const home=sportApiTeam({id:m.home_id,name:m.home_team,logo_url:m.home_id?"https://sportapi.ai/api/teams/"+m.home_id+"/logo":""});
 const away=sportApiTeam({id:m.away_id,name:m.away_team,logo_url:m.away_id?"https://sportapi.ai/api/teams/"+m.away_id+"/logo":""});
 const status=sportApiStatus(m.status,false,m.minute);
 return {id:String(m.id),name:(m.away_team||"Visitante")+" vs "+(m.home_team||"Local"),date:m.kickoff_utc||m.datetime||m.date,status,competitions:[{competitors:[{homeAway:"home",score:m.home_score??"–",team:home},{homeAway:"away",score:m.away_score??"–",team:away}],venue:{fullName:m.home_stadium||"Sede por confirmar"}}],_sport:"soccer",_league:leagueId||("sportapi-"+m.league_id),_leagueName:m.league_name||"Fútbol",_source:"sportapi",_sportApi:m};
}
function sportApiBasketballEvent(m){
 const slug=m.league?.slug||"",home=sportApiTeam(m.home),away=sportApiTeam(m.away),status=sportApiStatus(m.status,m.live,m.clock||m.status);
 return {id:String(m.id),name:(m.away?.name||"Visitante")+" vs "+(m.home?.name||"Local"),date:m.start||m.date,status,competitions:[{competitors:[{homeAway:"home",score:m.home?.score??"–",team:home},{homeAway:"away",score:m.away?.score??"–",team:away}],venue:{fullName:m.venue||"Sede por confirmar"}}],_sport:"basketball",_league:slug||"basketball",_leagueName:m.league?.name||slug.toUpperCase(),_source:"sportapi",_sportApi:m};
}
async function loadSportApiMatches(sp,day){
 if(sp==="soccer"){
  const [fixtures,leagueData]=await Promise.all([sportApiRequest("/fixtures/date/"+dateISO(selectedDate),45),sportApiRequest("/leagues",3600)]);
  const apiLeagues=(leagueData.data||[]).flatMap(c=>c.leagues||[]);
  const mapped=(leagues.soccer||[]).map(([id,name])=>({id,name,api:apiLeagues.find(x=>sportApiLeagueMatches(id,name,x))})).filter(x=>x.api);
  const idMap=new Map(mapped.map(x=>[String(x.api.id),x.id]));
  const allowed=activeLeagueOnly?new Set([$("#league").value]):new Set(mapped.map(x=>x.id));
  return (fixtures.data||[]).filter(m=>allowed.has(idMap.get(String(m.league_id)))).map(m=>sportApiFootballEvent(m,idMap.get(String(m.league_id))));
 }
 if(sp==="basketball"){
  const tz=Intl.DateTimeFormat().resolvedOptions().timeZone||"America/Toronto";
  const d=await sportApiRequest("/basketball/games/date/"+dateISO(selectedDate)+"?tz="+encodeURIComponent(tz),45),allowed=activeLeagueOnly?new Set([$("#league").value]):new Set((leagues.basketball||[]).map(x=>x[0]));
  return (d.data||[]).filter(m=>allowed.has(m.league?.slug)).map(sportApiBasketballEvent);
 }
 return [];
}
async function saveSportApiKey(){
 const input=$("#sportApiKeyInput"),key=(input?.value||"").trim();
 if(!key){$("#sportApiKeyStatus").textContent="Escribe tu clave para guardarla.";return}
 sportApiKey=key;localStorage.setItem("sl-sportapi-key",key);sportApiCache={};
 $("#sportApiKeyStatus").textContent="Clave guardada en este teléfono. Comprobando conexión…";
 try{
  const test=await sportApiRequest("/basketball/leagues",0);
  $("#sportApiKeyStatus").textContent="Conexión correcta. SportAPI está listo para fútbol, NBA y Euroliga.";
  loadFavoriteCatalog(true);load();
 }catch(e){$("#sportApiKeyStatus").textContent="No se pudo validar la clave: "+e.message}
}
async function load(){
 const requestId=++loadSequence,requestedSport=sport;
 if(!navigator.onLine){updateNetworkStatus();$("#games").innerHTML="<div class=empty>Estás sin conexión a internet. Conéctate para consultar los marcadores en directo.</div>";return}
 updateNetworkStatus();$("#games").innerHTML='<div class="loading">Cargando partidos de las ligas…</div>';
 const selectedDay=liveOnly?dateKey(new Date()):dateKey(selectedDate);
 if(sportApiKey&&!liveOnly){
  try{
   let apiGames=await loadSportApiMatches(requestedSport,selectedDay);
   if(requestId!==loadSequence)return;
   if(requestedSport==="baseball")apiGames=(await loadMlbStatsApi()).map(g=>({...g,_sport:"baseball",_league:"mlb",_leagueName:"Major League Baseball"}));
   if(liveOnly)apiGames=apiGames.filter(g=>g.status?.type?.state==="in");
   if(apiGames.length){
    games=apiGames;
    updateNetworkStatus();render();return;
   }
   // Una respuesta válida pero vacía no debe bloquear el proveedor alternativo.
   updateNetworkStatus("SportAPI no publicó partidos para esta fecha; consultando fuentes alternativas.");
  }catch(e){updateNetworkStatus("SportAPI no respondió ("+e.message+"). Se intentará el proveedor alternativo.");}
 }
 const sources=liveOnly?[...leagues.soccer.map(x=>({sp:"soccer",lg:x[0],path:"soccer/"+x[0],name:x[1]})),{sp:"baseball",lg:"mlb",path:"baseball/mlb",name:"Major League Baseball"},...leagues.basketball.map(x=>({sp:"basketball",lg:x[0],path:"basketball/"+x[0],name:x[1]}))]:(activeLeagueOnly?(leagues[requestedSport]||[]).filter(([lg])=>lg===$("#league").value):(leagues[requestedSport]||[])).map(([lg,name])=>({sp:requestedSport,lg,path:requestedSport==="baseball"?"baseball/mlb":requestedSport+"/"+lg,name}));
 let result=[],successfulFeeds=0;
 for(let i=0;i<sources.length;i+=6){
  const batch=sources.slice(i,i+6);
  const got=await Promise.allSettled(batch.map(async item=>{
   const url="https://site.api.espn.com/apis/site/v2/sports/"+item.path+"/scoreboard?dates="+selectedDay+"&limit=500";
   const r=await fetchWithTimeout(url,{},12000);
   if(!r.ok)throw Error("ESPN "+r.status+" · "+item.path);
   const d=await r.json();
   return (d.events||[]).map(g=>({...g,_sport:item.sp,_league:item.lg,_leagueName:item.name}));
  }));
  successfulFeeds+=got.filter(x=>x.status==="fulfilled").length;
  result.push(...got.filter(x=>x.status==="fulfilled").flatMap(x=>x.value));
  if(requestId!==loadSequence)return;
 }
 if(liveOnly){try{const mlbLive=await loadMlbStatsApi();result.push(...mlbLive.map(g=>({...g,_sport:"baseball",_league:"mlb",_leagueName:"Major League Baseball"})))}catch(e){}}
 if(requestedSport==="baseball"&&!result.length){try{result=(await loadMlbStatsApi()).map(g=>({...g,_sport:"baseball",_league:"mlb",_leagueName:"Major League Baseball"}))}catch(e){}}
 if(!liveOnly&&requestedSport!=="baseball"&&!result.length&&dateISO(selectedDate)===dateISO(new Date())){try{result=(await loadSportScore()).map(g=>({...g,_sport:requestedSport,_league:$("#league").value,_leagueName:$("#league").selectedOptions[0]?.textContent||"Competición"}))}catch(e){}}
 if(requestId!==loadSequence)return;
 if(successfulFeeds===0){
  games=[];updateNetworkStatus("No se pudo conectar con el proveedor de marcadores. Pulsa Actualizar o revisa tu conexión.");
  $("#games").innerHTML='<div class="empty">No fue posible consultar los partidos de esta fecha. La conexión al proveedor falló; vuelve a intentarlo en unos segundos.</div>';
  return;
 }
 if(liveOnly)result=result.filter(g=>g.status?.type?.state==="in"||/live|in progress|en juego|en directo/i.test(g.status?.type?.shortDetail||g.status?.type?.description||""));
 if(favorites.length){try{const favs=await loadFavoriteFixtures(),ids=new Set(result.map(g=>String(g.id)));result.push(...favs.filter(g=>(liveOnly?g.status?.type?.state==="in":true)&&!ids.has(String(g.id))))}catch(e){}}
 if(requestId!==loadSequence)return;
 const unique=new Set();result=result.filter(g=>{const id=String(g.id);if(unique.has(id))return false;unique.add(id);return true});
 result.sort((a,b)=>new Date(a.date||a.competitions?.[0]?.date||0)-new Date(b.date||b.competitions?.[0]?.date||0));
 games=result;
 if(currentGame){const fresh=games.find(g=>String(g.id)===String(currentGame.id));if(fresh){currentGame=fresh;const cs=fresh.competitions?.[0]?.competitors||[],h=cs.find(x=>x.homeAway==="home")||cs[0]||{},a=cs.find(x=>x.homeAway==="away")||cs[1]||{},sv=$("#matchScoreValue"),cl=$("#matchClock");if(sv)sv.innerHTML=esc(h.score??"–")+' <span>:</span> '+esc(a.score??"–");if(cl)cl.textContent=matchClock(fresh)}}
 updateNetworkStatus();render();
}
async function loadSportScore(){
 const sportName=sport==="soccer"?"football":"basketball";
 const r=await fetch("https://sportscore.com/api/widget/matches/?sport="+sportName+"&limit=50&src=scorelive");
 if(!r.ok)throw Error("SportScore no disponible");
 const data=await r.json(),items=data.matches||data.events||data.fixtures||[];
 const aliases={"eng.1":"premier league","eng.2":"championship","eng.3":"league one","eng.4":"league two","esp.1":"la liga","esp.2":"segunda division","ger.1":"bundesliga","ger.2":"2 bundesliga","ger.3":"3 liga","ita.1":"serie a","ita.2":"serie b","ita.3":"serie c","fra.1":"ligue 1","fra.2":"ligue 2","fra.3":"national","ned.1":"eredivisie","ned.2":"eerste divisie","tur.1":"super lig","sco.1":"scottish premiership","por.1":"primeira liga","por.2":"liga portugal 2","bra.1":"brazil serie a","bra.2":"brazil serie b","arg.1":"primera division","arg.2":"primera nacional","mex.2":"liga de expansion","usa.usl.1":"usl championship","jpn.2":"j2 league","ksa.1":"saudi pro league","afc.champions":"afc champions league","uefa.champions":"champions league","uefa.europa":"europa league","uefa.europa.conf":"conference league","nba":"nba","wnba":"wnba","euroleague":"euroleague"};
 const wanted=(aliases[$("#league").value]||$("#league").selectedOptions[0]?.textContent||"").toLowerCase().replace(/[^a-z0-9]+/g," ");
 const filtered=items.filter(m=>{const c=m.competition?.name||m.league?.name||m.competition_name||m.tournament?.name||"";const n=String(c).toLowerCase().replace(/[^a-z0-9]+/g," "),st=String(m.status?.short||m.status?.name||m.status||m.state||"");return liveOnly?/live|in progress|playing|en juego|en directo/i.test(st):wanted&&n.includes(wanted)});
 const getName=t=>typeof t==="string"?t:(t?.name||t?.display_name||t?.displayName||t?.short_name||"Equipo");
 return filtered.map((m,i)=>{
  const h=m.home_team||m.homeTeam||m.home||m.teams?.home||{},a=m.away_team||m.awayTeam||m.away||m.teams?.away||{};
  const hs=m.home_score??m.homeScore??m.scores?.home??h.score??"–",as=m.away_score??m.awayScore??m.scores?.away??a.score??"–";
  const home={homeAway:"home",score:hs,team:{displayName:getName(h),abbreviation:h.abbreviation||h.short_name||"LOC",logo:h.logo||h.badge||h.crest||""}};
  const away={homeAway:"away",score:as,team:{displayName:getName(a),abbreviation:a.abbreviation||a.short_name||"VIS",logo:a.logo||a.badge||a.crest||""}};
  const st=m.status?.short||m.status?.name||m.status||m.state||"Programado";
  const statusText=String(st),state=/live|in progress|playing|en juego|en directo/i.test(statusText)?"in":/final|finished|ended|finalizado/i.test(statusText)?"post":"pre";
  return {id:String(m.id||m.match_id||m.slug||i),name:getName(a)+" vs "+getName(h),status:{type:{state,shortDetail:statusText,detail:statusText}},competitions:[{competitors:[away,home],venue:{fullName:m.venue?.name||m.venue||"Sede no publicada"}}],season:{name:m.competition?.name||m.league?.name||"Fútbol / Baloncesto"},_source:"sportscore",_slug:m.slug||m.match_slug||""};
 });
}
async function loadMlbStatsApi(){
 const date=dateISO(selectedDate);
 const endpoint="https://statsapi.mlb.com/api/v1/schedule?sportId=1&date="+date+"&hydrate=team,venue,linescore,probablePitcher";
 const r=await fetch(endpoint);if(!r.ok)throw Error("MLB StatsAPI no disponible");
 const data=await r.json(),list=(data.dates||[]).flatMap(x=>x.games||[]);
 return list.map(g=>{
  const h=g.teams?.home||{},a=g.teams?.away||{},ht=h.team||{},at=a.team||{};
  const home={homeAway:"home",score:h.score??"–",probablePitcher:h.probablePitcher||null,team:{id:ht.id,displayName:ht.name||"Local",name:ht.name,abbreviation:ht.abbreviation,logo:ht.id?"https://www.mlbstatic.com/team-logos/"+ht.id+".svg":""}};
  const away={homeAway:"away",score:a.score??"–",probablePitcher:a.probablePitcher||null,team:{id:at.id,displayName:at.name||"Visitante",name:at.name,abbreviation:at.abbreviation,logo:at.id?"https://www.mlbstatic.com/team-logos/"+at.id+".svg":""}};
  const state=g.status?.detailedState||g.status?.abstractGameState||"Programado";
  const inning=g.linescore?.currentInning?(" · "+(g.linescore.inningState||"") +" "+g.linescore.currentInning):"";
  const abstractState=g.status?.abstractGameState||"Preview",gameState=abstractState==="Live"?"in":abstractState==="Final"?"post":"pre";
  return {id:String(g.gamePk),name:(at.name||"Visitante")+" vs "+(ht.name||"Local"),date:g.gameDate,status:{type:{state:gameState,shortDetail:state+inning,detail:state}},competitions:[{competitors:[away,home],venue:{fullName:g.venue?.name||"Sede por confirmar"}}],season:{name:String(g.season||selectedDate.getFullYear())},_source:"mlbstats"};
 });
}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function teamLogo(t){return t?.logo||t?.logos?.[0]?.href||t?.logos?.[0]?.url||""}
function crest(t){const logo=teamLogo(t);return logo?'<img class="crest-img" src="'+esc(logo)+'" alt="'+esc(t?.displayName||t?.name||"Escudo")+'" loading="lazy" onerror="this.outerHTML=\'<span class=crest-fallback>'+esc((t?.abbreviation||t?.shortDisplayName||"EQ").slice(0,3))+'</span>\'">':'<span class="crest-fallback">'+esc((t?.abbreviation||t?.shortDisplayName||"EQ").slice(0,3))+'</span>'}
function favoriteKey(t,sp,lg){return [sp,lg,String(t?.id||t?.displayName||t?.name||"")].join("|")}
function isFav(t,sp,lg){return favorites.includes(favoriteKey(t,sp,lg))}
function toggleFav(t,sp,lg){const k=favoriteKey(t,sp,lg);favorites=favorites.includes(k)?favorites.filter(x=>x!==k):favorites.concat(k);localStorage.setItem("sl-favorites",JSON.stringify(favorites));render();renderFavoriteCatalog();renderHomeTeams()}
function showPage(p){
 ["home","favorites","leaguesPage","newsPage","settingsPage"].forEach(id=>{const el=$("#"+(id==="home"?"homePage":id==="favorites"?"favoritesPage":id));if(el)el.classList.toggle("hidden",id!==p)});
 document.querySelectorAll("[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===p));
 if(p==="favorites"){followingEditing=false;loadFavoriteCatalog();renderFollowingPage()}
 if(p==="leaguesPage")renderLeagueHub();
 if(p==="newsPage")loadNews();
 if(p==="home")renderHomeTeams();
}
function collectTeamObjects(data) {
 const found=[],seen=new Set();
 const visit=node=>{
  if(!node||typeof node!=="object")return;
  if(Array.isArray(node)){node.forEach(visit);return;}
  const wrapped=!!(node.team&&typeof node.team==="object");
  const candidate=wrapped?node.team:node;
  const name=candidate.displayName||candidate.display_name||candidate.fullName||candidate.name||candidate.shortDisplayName;
  const id=candidate.id??candidate.uid??candidate.slug;
  const looksLikeTeam=wrapped||!!(candidate.abbreviation||candidate.shortDisplayName||candidate.logo||candidate.logos||candidate.color||candidate.alternateColor||candidate.location||candidate.record||candidate.isActive!==undefined);
  if(name&&id!==undefined&&id!==null&&looksLikeTeam){
   const key=String(id);if(!seen.has(key)){seen.add(key);found.push(candidate);}
  }
  Object.values(node).forEach(visit);
 };
 visit(data);return found;
}
async function loadSportApiFavoriteCatalog(){
 const out=[];
 const football=await sportApiRequest('/leagues',3600);
 const allFootball=(football.data||[]).flatMap(c=>c.leagues||[]);
 const mapped=(leagues.soccer||[]).map(([id,name])=>({sp:'soccer',lg:id,name,api:allFootball.find(x=>sportApiLeagueMatches(id,name,x))})).filter(x=>x.api);
 for(let i=0;i<mapped.length;i+=5){
  const batch=mapped.slice(i,i+5);
  const results=await Promise.allSettled(batch.map(async x=>{
   const d=await sportApiRequest('/leagues/'+x.api.id,3600);
   return (d.teams||[]).map(t=>({team:{id:t.id,name:t.name,displayName:t.name,logo:t.id?'https://sportapi.ai/api/teams/'+t.id+'/logo':''},sp:x.sp,lg:x.lg,league:x.name}));
  }));
  out.push(...results.filter(x=>x.status==='fulfilled').flatMap(x=>x.value));
 }
 const basketball=await Promise.allSettled((leagues.basketball||[]).map(async ([lg,name])=>{
  const d=await sportApiRequest('/basketball/leagues/'+lg,3600),teams=d.data?.teams||d.teams||[];
  return teams.map(t=>({team:{id:t.id,name:t.name,displayName:t.name,abbreviation:t.abbreviation||'',logo:t.logo_url||''},sp:'basketball',lg,league:name}));
 }));
 out.push(...basketball.filter(x=>x.status==='fulfilled').flatMap(x=>x.value));
 try{const r=await fetch('https://statsapi.mlb.com/api/v1/teams?sportIds=1');if(r.ok){const d=await r.json();out.push(...(d.teams||[]).map(t=>({team:{id:t.id,name:t.name,displayName:t.name,abbreviation:t.abbreviation||'',logo:t.id?'https://www.mlbstatic.com/team-logos/'+t.id+'.svg':''},sp:'baseball',lg:'mlb',league:'Major League Baseball'})));}}catch(e){}
 const seen=new Set();
 return out.filter(x=>{const k=[x.sp,x.lg,String(x.team?.id||x.team?.name)].join('|');if(!x.team?.name||seen.has(k))return false;seen.add(k);return true});
}
async function loadFavoriteCatalog(force=false){
 if(favoriteCatalogLoading)return;
 if(favoriteCatalog.length&&!force){renderFavoriteCatalog();renderHomeTeams();return;}
 favoriteCatalogLoading=true;
 const box=$("#favoriteTeams");
 if(sportApiKey){
  try{
   const apiTeams=await loadSportApiFavoriteCatalog();
   if(apiTeams.length){favoriteCatalog=apiTeams;renderFavoriteCatalog();renderHomeTeams();renderFavoriteLeagueDirectory();favoriteCatalogLoading=false;return;}
  }catch(e){if(box)box.innerHTML='<p class="empty">SportAPI no pudo cargar el catálogo. Comprueba la clave y vuelve a intentarlo.</p>';}
 }
 const all=Object.entries(leagues).flatMap(([sp,arr])=>arr.map(([lg,name])=>({sp,lg,name})));
 const collected=[];
 try{
  for(let i=0;i<all.length;i+=5){
   const batch=all.slice(i,i+5);
   const results=await Promise.allSettled(batch.map(async league=>{
    const path=league.sp==="baseball"?"baseball/mlb":league.sp+"/"+league.lg;
    const base="https://site.api.espn.com/apis/site/v2/sports/"+path;
    let teams=[];
    for(const suffix of ["/teams?limit=1000","/teams?limit=500","/teams"]){
     try{const r=await fetchWithTimeout(base+suffix,{},9000);if(r.ok){const data=await r.json();teams=collectTeamObjects(data);if(teams.length)break;}}catch(e){}
    }
    if(!teams.length){
     for(const day of [dateKey(new Date()),dateKey(selectedDate)]){
      try{const r=await fetchWithTimeout(base+"/scoreboard?dates="+day+"&limit=500",{},9000);if(r.ok){const d=await r.json();teams=(d.events||[]).flatMap(g=>(g.competitions?.[0]?.competitors||[]).map(x=>x.team).filter(Boolean));if(teams.length)break;}}catch(e){}
     }
    }
    return teams.map(team=>({team,sp:league.sp,lg:league.lg,league:league.name}));
   }));
   collected.push(...results.filter(x=>x.status==="fulfilled").flatMap(x=>x.value));
  }
  if(!collected.some(x=>x.sp==="baseball")){
   try{const r=await fetchWithTimeout("https://statsapi.mlb.com/api/v1/teams?sportIds=1",{},10000);if(r.ok){const d=await r.json();collected.push(...(d.teams||[]).map(t=>({team:{id:t.id,name:t.name,displayName:t.name,abbreviation:t.abbreviation||"",logo:t.id?"https://www.mlbstatic.com/team-logos/"+t.id+".svg":""},sp:"baseball",lg:"mlb",league:"Major League Baseball"})));}}catch(e){}
  }
  const seen=new Set();
  favoriteCatalog=collected.filter(x=>{
   const id=x.team?.id??x.team?.uid??x.team?.slug;
   const key=[x.sp,x.lg,String(id??x.team?.displayName??x.team?.name??"")].join("|");
   if(!x.team||!String(id??x.team?.displayName??x.team?.name??"").trim()||seen.has(key))return false;
   seen.add(key);return true;
  });
  renderFavoriteCatalog();renderHomeTeams();renderFavoriteLeagueDirectory();
  if(!favoriteCatalog.length&&box)box.innerHTML='<p class="empty">No se pudo cargar el catálogo de equipos. Conecta SportAPI desde Configuración para disponer de las listas completas.</p><button class="retry-catalog" onclick="showPage(\'settingsPage\')">Configurar proveedor</button><button class="retry-catalog" onclick="loadFavoriteCatalog(true)">↻ Reintentar</button>';
 }finally{favoriteCatalogLoading=false;}
}
function renderHomeTeams(){
 const favBox=$("#homeFavoriteTeams");
 if(!favBox)return;
 const chosen=favoriteCatalog.filter(x=>isFav(x.team,x.sp,x.lg));
 const favSection=favBox.closest(".home-favorites");
 if(favSection)favSection.classList.toggle("hidden",chosen.length===0);
 favBox.innerHTML=chosen.map(x=>'<button class="home-team favorite-home-team" data-team-key="'+esc(favoriteKey(x.team,x.sp,x.lg))+'">'+crest(x.team)+'<span>'+esc(x.team.displayName||x.team.name||"Equipo")+'<small>'+esc(leagueFlag(x.lg)+' '+x.league)+'</small></span><strong>★</strong></button>').join("");
 favBox.querySelectorAll("[data-team-key]").forEach(b=>b.onclick=()=>{const k=b.dataset.teamKey;favorites=favorites.filter(v=>v!==k);localStorage.setItem("sl-favorites",JSON.stringify(favorites));renderHomeTeams();renderFavoriteCatalog();});
}
function renderFavoriteLeagueDirectory(){
 const box=$("#favoriteLeagueDirectory");if(!box)return;
 box.innerHTML=Object.entries(leagues).map(([sp,arr])=>'<section class="favorite-sport-group"><h3>'+({soccer:'⚽ FÚTBOL',baseball:'⚾ BÉISBOL',basketball:'🏀 BALONCESTO'}[sp]||sp.toUpperCase())+'</h3><div class="favorite-league-chips">'+arr.map(([id,name])=>'<button type="button" data-fav-league="'+sp+'|'+id+'">'+leagueFlag(id)+' '+esc(name)+'</button>').join("")+'</div></section>').join("");
 box.querySelectorAll("[data-fav-league]").forEach(b=>b.onclick=()=>{const sel=$("#favoriteLeagues");sel.value=b.dataset.favLeague;renderFavoriteCatalog();$("#favoriteTeams")?.scrollIntoView({behavior:"smooth",block:"start"});});
}
function renderFollowingPage(){
 const teams=$("#favoriteTeams"),players=$("#followingPlayers"),search=$("#favoriteSearch");
 document.querySelectorAll("[data-follow-tab]").forEach(b=>b.classList.toggle("active",b.dataset.followTab===activeFollowingTab));
 if(teams)teams.classList.toggle("hidden",activeFollowingTab!=="teams");
 if(players)players.classList.toggle("hidden",activeFollowingTab!=="players");
 if(search)search.classList.toggle("hidden",activeFollowingTab!=="teams"||!followingEditing);
 const dirs=$("#favoriteLeagueDirectory");if(dirs)dirs.classList.toggle("hidden",activeFollowingTab!=="teams"||!followingEditing);
 const sel=$("#favoriteLeagues");if(sel)sel.classList.toggle("hidden",activeFollowingTab!=="teams"||!followingEditing);
 const edit=$("#editFollowing");if(edit)edit.classList.toggle("hidden",activeFollowingTab!=="teams");
}
window.startFollowingEdit=()=>{followingEditing=true;const b=$("#editFollowing");if(b)b.textContent="Listo";renderFollowingPage();renderFavoriteCatalog()};
function renderLeagueHub(){
 const q=($("#leagueHubSearch")?.value||"").trim().toLowerCase(),follow=$("#leagueHubFollowing"),list=$("#leagueHubList");
 if(!follow||!list)return;
 const all=Object.entries(leagues).flatMap(([sp,arr])=>arr.map(([id,name])=>({sp,id,name,key:sp+"|"+id})));
 const saved=all.filter(x=>followedLeagues.includes(x.key));
 follow.innerHTML='<div class="hub-section-title"><b>Siguiendo</b><span>'+saved.length+'</span></div>'+(saved.length?saved.map(x=>'<div class="hub-league-row followed"><button class="hub-league-open" data-open-league="'+x.key+'"><span class="hub-league-icon">'+leagueFlag(x.id)+'</span><span>'+esc(x.name)+'</span></button><button class="hub-follow-toggle selected" data-toggle-league="'+x.key+'" aria-label="Dejar de seguir">✓</button></div>').join(""):'<p class="hub-empty">Todavía no sigues ligas. Añade tus competiciones favoritas.</p>');
 const filtered=all.filter(x=>!q||x.name.toLowerCase().includes(q)||x.sp.includes(q));
 const groups={soccer:"Fútbol",basketball:"Baloncesto",baseball:"Béisbol"};
 list.innerHTML=Object.entries(groups).map(([sp,label])=>{const rows=filtered.filter(x=>x.sp===sp);return rows.length?'<section class="hub-sport-group"><h3>'+({soccer:"⚽ ",basketball:"🏀 ",baseball:"⚾ "}[sp])+label+'</h3>'+rows.map(x=>'<div class="hub-league-row"><button class="hub-league-open" data-open-league="'+x.key+'"><span class="hub-league-icon">'+leagueFlag(x.id)+'</span><span>'+esc(x.name)+'</span></button><button class="hub-follow-toggle '+(followedLeagues.includes(x.key)?"selected":"")+'" data-toggle-league="'+x.key+'" aria-label="Seguir liga">'+(followedLeagues.includes(x.key)?"✓":"+")+'</button></div>').join("")+'</section>':""}).join("")||'<p class="hub-empty">No se encontraron ligas.</p>';
 list.querySelectorAll("[data-open-league]").forEach(b=>b.onclick=()=>{const [sp,id]=b.dataset.openLeague.split("|");sport=sp;fillLeagues();$("#league").value=id;activeLeagueOnly=true;document.querySelectorAll("[data-sport]").forEach(x=>x.classList.toggle("active",x.dataset.sport===sp&&x.dataset.league===id));renderHomeTeams();showPage("home");load()});
 document.querySelectorAll("[data-toggle-league]").forEach(b=>b.onclick=e=>{e.stopPropagation();const k=b.dataset.toggleLeague;followedLeagues=followedLeagues.includes(k)?followedLeagues.filter(x=>x!==k):followedLeagues.concat(k);localStorage.setItem("sl-followed-leagues",JSON.stringify(followedLeagues));renderLeagueHub()});
}
async function loadNews(force=false){
 const box=$("#newsFeed");if(!box)return;const key=sportPath();
 if(!force&&newsCache[key]&&Date.now()-newsCache[key].time<300000){box.innerHTML=newsCache[key].html;return}
 box.innerHTML='<div class="loading">Buscando noticias…</div>';
 try{
  const r=await fetchWithTimeout("https://site.api.espn.com/apis/site/v2/sports/"+key+"/news?limit=20",{},12000);
  if(!r.ok)throw Error("Noticias no disponibles");const d=await r.json(),items=d.articles||[];
  const html=items.map(a=>{const img=a.images?.[0]?.url||"",url=a.links?.web?.href||"#",title=a.headline||a.title||"Noticia deportiva",desc=a.description||a.summary||"",date=a.published?new Date(a.published).toLocaleString("es",{dateStyle:"medium",timeStyle:"short"}):"";return '<article class="news-card">'+(img?'<img src="'+esc(img)+'" alt="" loading="lazy">':"")+'<div><small>'+esc(date)+'</small><h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p><a href="'+esc(url)+'" target="_blank" rel="noopener">Leer noticia ↗</a></div></article>'}).join("");
  if(!html)throw Error("El proveedor no publicó noticias para este deporte.");newsCache[key]={time:Date.now(),html};box.innerHTML=html;
 }catch(e){box.innerHTML='<div class="empty">No se pudieron cargar noticias ahora. Comprueba tu conexión e inténtalo de nuevo.<button type="button" onclick="loadNews(true)">↻ Reintentar</button></div>'}
}
function renderFavoriteCatalog(){
 const box=$("#favoriteTeams");if(!box)return;const q=($("#favoriteSearch").value||"").toLowerCase(),lg=$("#favoriteLeagues").value||"all";
 const items=favoriteCatalog.filter(x=>(followingEditing||isFav(x.team,x.sp,x.lg))&&(lg==="all"||lg===x.sp+"|"+x.lg)&&(!q||String(x.team?.displayName||x.team?.name||"").toLowerCase().includes(q)||x.league.toLowerCase().includes(q)));
 box.innerHTML=items.length?items.map(x=>'<button class="favorite-team" data-key="'+esc(favoriteKey(x.team,x.sp,x.lg))+'"><span>'+crest(x.team)+'<span><b>'+esc(x.team?.displayName||x.team?.name||"Equipo")+'</b><small>'+esc(leagueFlag(x.lg)+' '+x.league)+'</small></span></span><strong>'+(isFav(x.team,x.sp,x.lg)?"★":"☆")+'</strong></button>').join(""):(!followingEditing?'<div class="following-empty"><p>Empieza siguiendo tus equipos favoritos para verlos aquí.</p><button type="button" onclick="startFollowingEdit()">＋ Añadir equipos</button></div>':'<p class="empty">No hay equipos para mostrar con ese filtro.</p>');
 box.querySelectorAll("[data-key]").forEach(b=>b.onclick=()=>{const k=b.dataset.key;favorites=favorites.includes(k)?favorites.filter(x=>x!==k):favorites.concat(k);localStorage.setItem("sl-favorites",JSON.stringify(favorites));renderFavoriteCatalog();renderHomeTeams();render()});
 $("#favoriteCount").textContent=favoriteCatalog.filter(x=>isFav(x.team,x.sp,x.lg)).length+" equipos seguidos";renderFollowingPage();
}
async function loadFavoriteFixtures(){
 const day=dateKey(selectedDate),cached=favoriteFixtureCache[day];
 if(cached&&Date.now()-cached.time<60000)return cached.items;
 const sources=Object.entries(leagues).flatMap(([sp,arr])=>arr.map(([lg])=>({sp,lg,path:sp==="baseball"?"baseball/mlb":sp+"/"+lg})));
 const batches=await Promise.allSettled(sources.map(async x=>{const r=await fetch("https://site.api.espn.com/apis/site/v2/sports/"+x.path+"/scoreboard?dates="+day+"&limit=500");if(!r.ok)return [];const d=await r.json();return (d.events||[]).map(g=>({...g,_sport:x.sp,_league:x.lg}))}));
 const all=batches.filter(x=>x.status==="fulfilled").flatMap(x=>x.value);
 const items=all.filter(g=>(g.competitions?.[0]?.competitors||[]).some(t=>isFav(t.team,g._sport,g._league))&&(!liveOnly||g.status?.type?.state==="in"));
 favoriteFixtureCache[day]={time:Date.now(),items};return items;
}
function render(){
 const box=$("#games");if(!box)return;
 const byLeague=new Map();
 (activeLeagueOnly?(leagues[sport]||[]).filter(([id])=>id===$("#league").value):(leagues[sport]||[])).forEach(([id,name])=>byLeague.set(id,{id,name,games:[]}));
 games.forEach(g=>{const sp=g._sport||sport;if(sp!==sport&&!liveOnly)return;const id=g._league||$("#league").value;if(activeLeagueOnly&&!liveOnly&&id!==$("#league").value)return;let group=byLeague.get(id);if(!group){group={id,name:g._leagueName||g.season?.name||id,games:[]};byLeague.set(id,group)}group.games.push(g)});
 if(!games.length){const dateLabel=new Date(selectedDate).toLocaleDateString("es",{weekday:"long",day:"numeric",month:"long"});box.innerHTML='<section class="empty-state"><div class="empty-state-icon">◷</div><p class="eyebrow">SIN ENCUENTROS PARA ESTA FECHA</p><h3>No hay partidos publicados</h3><p>No encontramos partidos publicados para '+esc(dateLabel)+'. Prueba otra fecha o actualiza los resultados.</p><button type="button" class="empty-state-action" onclick="load()">↻ Actualizar partidos</button></section>';return;}
 const groups=[...byLeague.values()].filter(group=>group.games.length>0);
 if(!groups.length){box.innerHTML='<div class="empty-state"><h3>No hay ligas disponibles</h3><p>Vuelve a intentarlo en unos instantes.</p><button class="empty-state-action" onclick="load()">Actualizar</button></div>';return}
 box.innerHTML=groups.map((group,groupIndex)=>{
  const sorted=group.games.slice().sort((a,b)=>{const fav=g=>((g.competitions?.[0]?.competitors)||[]).some(t=>isFav(t.team,g._sport||sport,g._league||group.id));return Number(fav(b))-Number(fav(a))||new Date(a.date||0)-new Date(b.date||0)});
  const cards=sorted.length?sorted.map(g=>{
   const i=games.indexOf(g),c=g.competitions?.[0],cs=c?.competitors||[],home=cs.find(x=>x.homeAway==="home")||cs[0]||{},away=cs.find(x=>x.homeAway==="away")||cs[1]||{},sp=g._sport||sport,lg=g._league||group.id,status=(g.status?.type?.completed||g.status?.type?.state==="post")?"Finalizado":(g.status?.type?.state==="in"?"En juego":spanishStatus(g.status?.type?.shortDetail||g.status?.type?.detail||g.status?.type?.description||"Programado")),fav=cs.some(t=>isFav(t.team,sp,lg));
   return '<article class="game" onclick="details('+i+')"><div class="game-top"><span>'+esc(g.name||"Partido")+'</span><span class="status">'+esc(status)+'</span></div><div class="teams"><div class="team">'+crest(home.team)+'<span>'+esc(home.team?.displayName||"Local")+'</span></div><div class="team">'+crest(away.team)+'<span>'+esc(away.team?.displayName||"Visitante")+'</span></div><div class="score">'+(g.status?.type?.state==="pre"?"":(home.score??"–")+'<br>'+(away.score??"–"))+'</div><div class="score-time">'+esc(matchClock(g))+'</div></div><div class="game-foot"><span>'+esc(c?.venue?.fullName||"Sede por confirmar")+'</span><button class="game-star" aria-label="Marcar favorito" onclick="event.stopPropagation();toggleGameFav('+i+')">'+(fav?"★":"☆")+'</button><span class="open-match">VER PARTIDO ↗</span></div></article>';
  }).join(""):'<div class="league-no-games">No hay partidos para esta fecha</div>';
  return '<details class="league-accordion"'+(activeLeagueOnly||groupIndex===0?' open':'')+'><summary><span class="league-accordion-flag">'+leagueFlag(group.id)+'</span><span class="league-accordion-name">'+esc(group.name)+'</span><span class="league-accordion-count">'+group.games.length+'</span><span class="league-accordion-chevron">⌄</span></summary><div class="league-accordion-matches">'+cards+'</div></details>';
 }).join("");
}
function toggleGameFav(i){const g=games[i];(g.competitions?.[0]?.competitors||[]).forEach(t=>toggleFav(t.team,g._sport||sport,g._league||$("#league").value))}
function spanishStatus(value){let s=String(value||"Por confirmar");const map=[[/In Progress/gi,"En juego"],[/Scheduled/gi,"Programado"],[/Final/gi,"Finalizado"],[/Half Time/gi,"Descanso"],[/1st Half/gi,"1.ª parte"],[/2nd Half/gi,"2.ª parte"],[/1st Qtr/gi,"1.er cuarto"],[/2nd Qtr/gi,"2.º cuarto"],[/3rd Qtr/gi,"3.er cuarto"],[/4th Qtr/gi,"4.º cuarto"],[/End of Period/gi,"Fin del período"],[/Top/gi,"Alta"],[/Bottom/gi,"Baja"],[/Inning/gi,"Entrada"],[/Overtime/gi,"Prórroga"],[/Delayed/gi,"Aplazado"],[/Postponed/gi,"Pospuesto"],[/Live/gi,"En vivo"]];map.forEach(([re,v])=>s=s.replace(re,v));return s.replace(/\s+-\s+/g," · ").replace(/\s{2,}/g," ").trim()}
function teamNames(){const c=currentGame?.competitions?.[0];return (c?.competitors||[]).map(x=>x.team?.displayName||x.team?.name||"Equipo")}
function matchClock(g){
 const st=g?.status||{},type=st.type||{},state=type.state||"",clock=st.displayClock||st.clock||type.displayClock||"",raw=type.shortDetail||type.detail||"";
 if(state==="in"&&clock){const m=String(clock).match(/(\d+):(\d{1,2})/),sec=m?Number(m[1])*60+Number(m[2]):Math.max(0,Math.floor(Number(clock)||0)),mm=Math.floor(sec/60),ss=String(sec%60).padStart(2,"0"),period=st.period||st.periodNumber||"",added=raw.match(/\+\s*\d+/)?.[0]||"";return mm+":"+ss+(added?" "+added:"")+(period?" · P"+period:"");}
 if(type.completed||state==="post")return "Finalizado";
 return raw?spanishStatus(raw):"Tiempo no publicado"
}
function statLabel(key){const raw=String(key||"").replace(/[_-]/g," ").trim(),k=raw.toLowerCase().replace(/[^a-z]/g,"");const d={possession:"Posesión",possessionpct:"Posesión",shots:"Tiros",shotsontarget:"Tiros a puerta",shotsofftarget:"Tiros fuera",blockedshots:"Tiros bloqueados",corners:"Saques de esquina",fouls:"Faltas",yellowcards:"Tarjetas amarillas",redcards:"Tarjetas rojas",offsides:"Fuera de juego",totalpasses:"Pases totales",passes:"Pases",accuratepasses:"Pases precisos",passaccuracy:"Precisión de pases",saves:"Paradas",tackles:"Entradas",clearances:"Despejes",touches:"Toques",goals:"Goles",assists:"Asistencias",rebounds:"Rebotes",offensiverebounds:"Rebotes ofensivos",defensiverebounds:"Rebotes defensivos",steals:"Robos",blocks:"Tapones",turnovers:"Pérdidas",runs:"Carreras",hits:"Hits",errors:"Errores",strikeouts:"Ponches",baseonballs:"Bases por bolas",atbats:"Turnos al bate",inningspitched:"Entradas lanzadas",earnedruns:"Carreras limpias",hitsallowed:"Hits permitidos",homeruns:"Jonrones",battersfaced:"Bateadores enfrentados",fielding:"Defensa",batting:"Bateo",pitching:"Lanzamiento",team:"Equipo",general:"General",offensive:"Ataque",defensive:"Defensa",passing:"Pases",shooting:"Tiros",goalkeeping:"Portería"};if(d[k])return d[k];const m=Object.keys(d).sort((a,b)=>b.length-a.length).find(x=>k.includes(x));if(m)return d[m];return raw.split(/[ ·]/).map(w=>d[w.toLowerCase()]||w.replace(/\b\w/g,c=>c.toUpperCase())).join(" · ")}
function translateEvent(s){let v=String(s||"");[[/Goal/gi,"Gol"],[/Yellow Card/gi,"Tarjeta amarilla"],[/Red Card/gi,"Tarjeta roja"],[/Substitution/gi,"Sustitución"],[/Corner Kick/gi,"Tiro de esquina"],[/Offside/gi,"Fuera de juego"],[/Penalty/gi,"Penalti"],[/Half Time/gi,"Descanso"],[/Full Time/gi,"Final del partido"],[/Kick Off/gi,"Inicio del partido"],[/Shot on Goal/gi,"Tiro a puerta"],[/Shot Off Goal/gi,"Tiro fuera"],[/Foul/gi,"Falta"],[/Free Kick/gi,"Tiro libre"],[/End of Period/gi,"Fin del período"],[/Three Pointer/gi,"Triple"],[/Rebound/gi,"Rebote"],[/Turnover/gi,"Pérdida"],[/Steal/gi,"Robo"],[/Block/gi,"Tapón"],[/Strikeout/gi,"Ponche"],[/Home Run/gi,"Jonrón"],[/Walk/gi,"Base por bolas"],[/Single/gi,"Sencillo"],[/Double Play/gi,"Doble play"]].forEach(([r,t])=>v=v.replace(r,t));return v}
function possessionData(summary){const ts=summary?.boxscore?.teams||summary?.teams?.statistics||[];return ts.slice(0,2).map((t,i)=>{const st=t.statistics||t.stats||[],x=st.find(s=>/possession/i.test(s.name||s.label||s.abbreviation||""));return {name:t.team?.displayName||t.team?.name||t.displayName||teamNames()[i]||"Equipo",value:x?.displayValue??x?.value??x?.display??null}}).filter(x=>x.value!==null)}
function renderPossession(summary){const p=possessionData(summary);if(p.length<2)return '<div class="possession-box"><b>Posesión del balón</b><p>El proveedor todavía no publica el porcentaje de posesión en este partido.</p></div>';const v=p.map(x=>parseFloat(String(x.value).replace("%","")));if(!v.every(Number.isFinite))return '<div class="possession-box"><b>Posesión del balón</b><p>'+esc(p.map(x=>x.name+": "+x.value).join(" · "))+'</p></div>';const total=v[0]+v[1]||100,a=Math.round(v[0]/total*100),b=100-a,h=possessionSnapshots[String(currentGame?.id)]||[];return '<section class="possession-box"><div class="possession-title"><b>Posesión en vivo</b><span>'+a+'% — '+b+'%</span></div><div class="possession-names"><span>'+esc(p[0].name)+'</span><span>'+esc(p[1].name)+'</span></div><div class="possession-track"><i style="width:'+a+'%"></i></div><div class="possession-history"><b>Línea de tiempo de posesión</b>'+(h.length?h.slice(-8).map(x=>'<span>'+esc(x.time)+' · '+x.a+'% — '+x.b+'%</span>').join(""):'<span>Se irá formando con cada actualización en vivo.</span>')+'</div></section>'}
function recordPossession(){const p=possessionData(currentSummary);if(p.length<2)return;const v=p.map(x=>parseFloat(String(x.value).replace("%","")));if(!v.every(Number.isFinite))return;const t=v[0]+v[1]||100,key=String(currentGame?.id),h=possessionSnapshots[key]||(possessionSnapshots[key]=[]),a=Math.round(v[0]/t*100),b=100-a,last=h[h.length-1];if(!last||last.a!==a||last.b!==b){h.push({time:new Date().toLocaleTimeString("es",{hour:"2-digit",minute:"2-digit"}),a,b});if(h.length>24)h.shift()}}
function renderPeriodScoreStrip(game){
 const competitors=game?.competitions?.[0]?.competitors||[];
 const rows=competitors.map(c=>({name:c.team?.displayName||c.team?.name||"Equipo",scores:Array.isArray(c.linescores)?c.linescores:[],total:c.score??"–"}));
 if(rows.length<2||!rows.some(x=>x.scores.length))return "";
 const kind=game._sport||"soccer",count=Math.max(...rows.map(x=>x.scores.length));
 const labels=Array.from({length:count},(_,i)=>kind==="basketball"?"Q"+(i+1):kind==="baseball"?String(i+1):(["1T","2T"][i]||String(i+1)));
 return '<div class="period-score-strip"><div class="period-score-label">'+(kind==="basketball"?"POR CUARTOS":kind==="baseball"?"POR ENTRADAS":"PARCIALES")+'</div><div class="period-score-grid" style="--period-count:'+count+'"><span></span>'+labels.map(x=>'<b>'+x+'</b>').join("")+'<b>T</b>'+rows.map(row=>'<span>'+esc(row.name)+'</span>'+labels.map((_,i)=>'<b>'+esc(row.scores[i]?.displayValue??row.scores[i]?.value??row.scores[i]?.score??"–")+'</b>').join("")+'<strong>'+esc(row.total)+'</strong>').join("")+'</div></div>';
}
window.details=async i=>{
 currentGame=games[i];if(currentGame?._sport){sport=currentGame._sport;fillLeagues();if(currentGame._league)$("#league").value=currentGame._league;}currentSummary=null;
 const c=currentGame.competitions?.[0],cs=c?.competitors||[];
 const home=cs.find(x=>x.homeAway==="home")||cs[0]||{},away=cs.find(x=>x.homeAway==="away")||cs[1]||{};
 const teamBlock=(x,label)=>'<div class="match-team"><div class="match-logo">'+crest(x.team)+'</div><b>'+esc(x.team?.displayName||x.team?.name||label)+'</b></div>';
 const sportTabs=currentGame._sport==="basketball"?[["overview","Resumen"],["timeline","Jugada a jugada"],["lineups","Jugadores"],["stats","Estadísticas"],["h2h","Enfrentamientos"],["prediction","Predicción"]]:currentGame._sport==="baseball"?[["overview","Resumen"],["timeline","Jugadas"],["lineups","Bateo y lanzadores"],["stats","Estadísticas"],["venue","Estadio"],["prediction","Predicción"]]:[["overview","Resumen"],["timeline","Minuto a minuto"],["lineups","Alineaciones"],["standings","Clasificación"],["stats","Estadísticas"],["h2h","Cara a cara"],["prediction","Predicción"]];
 $("#detail").innerHTML='<div class="match-competition">'+esc(currentGame.season?.name||$("#league").selectedOptions[0]?.textContent||"PARTIDO")+'</div><section class="match-scoreboard">'+teamBlock(home,"Local")+'<div class="match-center"><div class="match-score" id="matchScoreValue">'+(currentGame.status?.type?.state==="pre"?"VS":esc(home.score??"–")+' <span>:</span> '+esc(away.score??"–"))+'</div><div class="match-status" id="matchClock">'+esc(matchClock(currentGame))+'</div></div>'+teamBlock(away,"Visitante")+'</section>'+renderPeriodScoreStrip(currentGame)+'<div class="detail-tabs">'+sportTabs.map((x,i)=>'<button class="'+(i===0?"active":"")+'" data-tab="'+x[0]+'">'+x[1]+'</button>').join("")+'</div><div id="tabContent" class="placeholder">Cargando información del encuentro…</div>';
 $("#modal").classList.remove("hidden");document.body.style.overflow="hidden";await loadSummary();showTab("overview")
};
async function loadSummary(force=false){
 const id=currentGame?.id;if(!id)return;
 const cacheKey=[sport,$("#league").value,id].join(":");
 if(!force&&summaryCache[cacheKey]){currentSummary=summaryCache[cacheKey];return}
 try{
  if(currentGame?._source==="sportapi"){
   if(currentGame._sport==="soccer"){
    const raw=await sportApiRequest("/fixtures/"+encodeURIComponent(id),30),m=raw.fixture||raw.data||raw;
    const plays=(m.events||[]).map((e,i)=>({id:e.id||i,type:{text:e.event_type||e.type||"Evento"},text:e.extra_info||e.event_type||e.type||"",minute:e.minute||"",player:{displayName:e.player_name||e.player||"Jugador"},team:{displayName:e.team_side==="home"?teamNames()[0]:teamNames()[1]}}));
    currentSummary={...m,plays:{items:plays},boxscore:{teams:[]},probableLineups:[],gameInfo:{venue:{fullName:m.home_stadium||m.venue||"Estadio no publicado",capacity:m.capacity||null}}};
   }else if(currentGame._sport==="basketball"){
    const raw=await sportApiRequest("/basketball/games/"+encodeURIComponent(id),30),m=raw.data||raw,stats=m.stats||{};
    const toStats=o=>Object.entries(o||{}).map(([name,value])=>({name,displayValue:String(value)}));
    currentSummary={...m,boxscore:{teams:[{team:{displayName:m.home?.name||teamNames()[0]},statistics:toStats(stats.home)},{team:{displayName:m.away?.name||teamNames()[1]},statistics:toStats(stats.away)}]},plays:{items:[]},probableLineups:[],gameInfo:{venue:{fullName:m.venue||"Estadio no publicado"}}};
   }else currentSummary={boxscore:{teams:[]},plays:{items:[]},probableLineups:[],gameInfo:{}};
  }else if(currentGame?._source==="sportscore"){
   const sportName=sport==="soccer"?"football":"basketball";
   const lookup=currentGame._slug?("slug="+encodeURIComponent(currentGame._slug)):("id="+encodeURIComponent(id));
   const r=await fetch("https://sportscore.com/api/widget/match/?sport="+sportName+"&"+lookup+"&src=scorelive");
   if(!r.ok)throw Error("detail unavailable");
   const raw=await r.json(),m=raw.match||raw;
   currentSummary={...m,rosters:m.rosters||m.lineups||m.teams,plays:m.plays||m.timeline||m.events,headToHead:m.head_to_head||m.headToHead,predictor:m.prediction||m.predictions||m.odds,gameInfo:m.gameInfo||{venue:m.venue,attendance:m.attendance}};
  }else if(currentGame?._source==="mlbstats"){
   const r=await fetch("https://statsapi.mlb.com/api/v1.1/game/"+encodeURIComponent(id)+"/feed/live");
   if(!r.ok)throw Error("MLB game feed unavailable");
   const raw=await r.json(),box=raw.liveData?.boxscore||{},gameData=raw.gameData||{};
   const sides=["home","away"].map(side=>{
    const t=box.teams?.[side]||{},stats=Object.entries(t.teamStats||{}).flatMap(([group,values])=>Object.entries(values||{}).map(([key,value])=>({name:group+" · "+key,displayValue:String(value)})));
    const battingOrder=(t.battingOrder||[]).map(String);const roster=Object.values(t.players||{}).map(p=>({displayName:p.person?.fullName||"Jugador",position:{abbreviation:p.position?.abbreviation||""},jersey:p.jerseyNumber||"",starter:battingOrder.includes(String(p.person?.id)),battingOrder:battingOrder.indexOf(String(p.person?.id))}));
    return {team:{displayName:t.team?.name||side},statistics:stats,roster};
   });
   const plays=(raw.liveData?.plays?.allPlays||[]).map(p=>({clock:{displayValue:p.about?.inning?((p.about.isTopInning?"Alta":"Baja")+" · Entrada "+p.about.inning):""},text:p.result?.description||p.result?.event||"",shortText:[p.matchup?.batter?.fullName&&("Bateador: "+p.matchup.batter.fullName),p.matchup?.pitcher?.fullName&&("Lanzador: "+p.matchup.pitcher.fullName),p.result?.eventType&&("Acción: "+p.result.eventType),p.result?.type&&("Resultado: "+p.result.type),p.result?.rbi>0&&("Carreras impulsadas: "+p.result.rbi),p.about?.outs!=null&&("Outs: "+p.about.outs)].filter(Boolean).join(" · "),team:{displayName:p.matchup?.batter?.fullName||""}}));
   const venue=gameData.venue||{};
   currentSummary={boxscore:{teams:sides},probableLineups:sides.map(s=>({team:s.team,roster:s.roster})),plays:{items:plays},gameInfo:{venue:{fullName:venue.name||"Estadio no publicado",address:{city:venue.location||"",country:""}},baseRunners:raw.liveData?.linescore?{first:!!raw.liveData.linescore.offense?.first,second:!!raw.liveData.linescore.offense?.second,third:!!raw.liveData.linescore.offense?.third,outs:raw.liveData.linescore.outs??null,inning:raw.liveData.linescore.currentInning??null,half:raw.liveData.linescore.inningState||""}:null}};
  }else{
   const url=apiBase()+"/summary?event="+encodeURIComponent(id);
   const r=await fetch(url);if(!r.ok)throw Error("summary unavailable");currentSummary=await r.json();try{const pr=await fetch(apiBase()+"/playbyplay?event="+encodeURIComponent(id));if(pr.ok){const pb=await pr.json();currentSummary.plays=currentSummary.plays||pb.plays||pb;currentSummary.commentary=currentSummary.commentary||pb.commentary||null;}}catch(e){}
  }
  summaryCache[cacheKey]=currentSummary;recordPossession();
 }catch(e){currentSummary={};}
}
function extractMatchEvents(summary){
 const arrays=[summary?.plays?.items,summary?.plays,summary?.commentary?.items,summary?.commentary,summary?.keyEvents,summary?.scoringPlays];
 const out=[];arrays.forEach(a=>{if(Array.isArray(a))out.push(...a);else if(Array.isArray(a?.items))out.push(...a.items)});
 const seen=new Set();return out.filter(x=>{const k=JSON.stringify([x.id,x.clock?.displayValue,x.text,x.shortText]);if(seen.has(k))return false;seen.add(k);return true});
}
function eventDescription(x){
 const type=String(x.type?.text||x.type?.name||x.type||x.result?.event||"");
 const text=x.text||x.shortText||x.result?.description||x.result?.event||"";
 const people=(x.participants||[]).map(p=>p.athlete?.displayName||p.player?.displayName||p.displayName||"").filter(Boolean);
 return [translateEvent(type),text,x.athlete?.displayName||x.player?.displayName||"",people.join(", "),x.team?.displayName||""].filter(Boolean).join(" · ");
}
function renderMatchIncidents(summary){
 const events=extractMatchEvents(summary).map(x=>{
  const type=String(x.type?.text||x.type?.name||x.type?.description||x.type?.id||x.type||"");
  const detail=String(x.text||x.shortText||x.description||x.result?.description||x.result?.event||"");
  const raw=(type+" "+detail+" "+String(x.shortType||"")).toLowerCase();
  return {x,raw,sub:/substitution|sustituci|cambio/.test(raw),yellow:/yellow.?card|yellowcard|tarjeta amarilla/.test(raw)||String(x.type?.id||"")==="2",red:/red.?card|redcard|tarjeta roja/.test(raw)||String(x.type?.id||"")==="3",goal:/goal|gol|scored/.test(raw)||String(x.type?.id||"")==="1"};
 }).filter(e=>e.sub||e.yellow||e.red||e.goal);
 if(!events.length)return '<p>El proveedor todavía no ha publicado goles, tarjetas ni sustituciones detalladas para este encuentro.</p>';
 return '<ul class="incident-list">'+events.map(({x,sub,yellow,red,goal})=>{
  const time=x.clock?.displayValue||x.time?.displayValue||x.minute||x.period?.displayValue||x.displayClock||"Minuto no publicado",p=x.participants||[];
  const athlete=x.athlete?.displayName||x.player?.displayName||x.scorer?.displayName||p[0]?.athlete?.displayName||p[0]?.player?.displayName||p[0]?.displayName||"Jugador no identificado";
  const out=x.substitution?.out?.displayName||x.playerOut?.displayName||x.out?.displayName||p[0]?.athlete?.displayName||"";
  const incoming=x.substitution?.in?.displayName||x.playerIn?.displayName||x.in?.displayName||p[1]?.athlete?.displayName||"";
  let icon="",desc="";
  if(sub){icon='<span class="event-icon out">⬇</span><span class="event-icon in">⬆</span>';desc=(out||"Jugador")+' sale · '+(incoming||"Jugador")+' entra';}
  else if(yellow){icon='<span class="card-icon yellow" aria-label="Tarjeta amarilla"></span>';desc='Tarjeta amarilla para '+athlete;}
  else if(red){icon='<span class="card-icon red" aria-label="Tarjeta roja"></span>';desc='Tarjeta roja para '+athlete;}
  else if(goal){icon='<span class="goal-icon" aria-label="Gol">⚽</span>';desc='Gol de '+athlete;}
  return '<li class="'+(goal?'goal-event':yellow?'yellow-event':red?'red-event':'sub-event')+'"><time>'+esc(time)+'</time><span class="incident-symbol">'+icon+'</span><span class="incident-description">'+esc(desc)+'</span></li>';
 }).join('')+'</ul>';
}

function renderStandings(summary){
 const groupRows=Array.isArray(summary?.standings?.groups)?summary.standings.groups.flatMap(g=>g.standings?.entries||g.entries||[]):[];
 const data=summary?.standings?.entries||groupRows||summary?.league?.standings?.entries||[];
 if(!Array.isArray(data)||!data.length)return '<p>La clasificación de esta competición no está disponible en la fuente para este partido.</p>';
 const value=(entry,keys)=>{const stats=entry.stats||[];const found=stats.find(x=>keys.includes(String(x.name||x.abbreviation||"").toLowerCase()));return found?.displayValue??found?.value??"—"};
 return '<div class="standings-table"><div class="standings-row standings-head"><b>#</b><b>Equipo</b><b>PJ</b><b>G</b><b>E</b><b>P</b><b>PTS</b></div>'+data.map((e,i)=>'<div class="standings-row"><b>'+(i+1)+'</b><span>'+esc(e.team?.displayName||e.team?.name||e.name||"Equipo")+'</span><span>'+esc(value(e,["gamesplayed","played"]))+'</span><span>'+esc(value(e,["wins","win"]))+'</span><span>'+esc(value(e,["ties","draws","tie"]))+'</span><span>'+esc(value(e,["losses","loss"]))+'</span><strong>'+esc(value(e,["points","pts"]))+'</strong></div>').join("")+'</div>';
}
function renderBaseDiamond(summary){
 const b=summary?.gameInfo?.baseRunners;if(!b)return '<p>La situación de corredores no está disponible para este momento del partido.</p>';
 const base=(key,label)=>'<span class="base '+(b[key]?'occupied':'')+'" aria-label="'+label+(b[key]?' ocupada':' vacía')+'"></span>';
 return '<section class="baseball-diamond-card"><div class="baseball-diamond"><i class="diamond-dirt"></i>'+base("second","Segunda base")+base("third","Tercera base")+base("first","Primera base")+'<span class="home-plate"></span></div><div class="baseball-state"><b>'+(b.half?esc(b.half):"Entrada")+' '+esc(b.inning??"—")+'</b><span>'+esc(b.outs??"—")+' outs</span></div></section>';
}
function showTab(tab){
 activeDetailTab=tab;
 document.querySelectorAll(".detail-tabs button").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
 const box=$("#tabContent");if(!box)return;
 if(!currentSummary){box.innerHTML="Consultando proveedor de estadísticas…";loadSummary().then(()=>showTab(tab));return}
 const c=currentGame?.competitions?.[0],cs=c?.competitors||[],names=teamNames();
 if(tab==="overview"){
  const v=c?.venue||currentSummary.gameInfo?.venue||{},imgs=v.images||[],photo=v.image?.href||v.image||imgs[0]?.href||imgs[0]?.url||"",capacity=v.capacity||v.seatingCapacity||v.maxCapacity||currentSummary.gameInfo?.venue?.capacity,venueName=v.fullName||v.name||"Estadio no publicado";
  box.innerHTML='<h3>Resumen del partido</h3><p>'+cs.map(x=>esc(x.team?.displayName||"Equipo")+" <b>"+esc(x.score??"–")+"</b>").join(" &nbsp; · &nbsp; ")+'</p><p>Estado: '+esc(spanishStatus(currentGame.status?.type?.detail||"Por confirmar"))+'</p><p>Competición: '+esc(currentGame.season?.name||$("#league").selectedOptions[0]?.textContent||"")+'</p><h3 class="stats-heading">Goles y cambios</h3>'+renderMatchIncidents(currentSummary)+'<h3 class="stats-heading">Estadio</h3><section class="venue-card">'+(photo?'<img class="venue-photo" src="'+esc(photo)+'" alt="Estadio '+esc(venueName)+'" loading="lazy">':'<div class="venue-photo-placeholder" id="venuePhotoPlaceholder">🏟️<span>Buscando fotografía del estadio…</span></div>')+'<b>'+esc(venueName)+'</b><p>Capacidad: '+esc(capacity?Number(capacity).toLocaleString("es")+" espectadores":"No publicada")+'</p></section>';
  if(currentGame?._sport==="baseball")box.innerHTML=box.innerHTML.replace('<h3 class="stats-heading">Goles y cambios</h3>','<h3 class="stats-heading">Situación del juego</h3>'+renderBaseDiamond(currentSummary)+'<h3 class="stats-heading">Jugadas destacadas</h3>');
  else if(currentGame?._sport==="basketball")box.innerHTML=box.innerHTML.replace("Goles y cambios","Resumen de acciones");
  if(!photo&&venueName!=="Estadio no publicado")loadVenuePhoto(venueName);
 }else if(tab==="standings"){
  box.innerHTML='<h3>Clasificación</h3>'+renderStandings(currentSummary);
 }else if(tab==="stats"){
  const live=!!(currentGame?.status?.type?.state==="in"||currentGame?.status?.type?.description?.toLowerCase().includes("live"));
  box.innerHTML='<div class="stats-live-head"><h3>Estadísticas del partido</h3><span>'+(live?'<i class="live-dot"></i> EN VIVO · Se actualiza automáticamente':'Datos del encuentro')+'</span></div>'+renderStats(currentSummary,names)+'<p class="stats-updated">' +(navigator.onLine?'Fuente conectada · última consulta: '+new Date().toLocaleTimeString():'Sin conexión · se muestran los últimos datos disponibles')+'</p>';
 }else if(tab==="venue"){
  const v=c?.venue||currentSummary.gameInfo?.venue||{},imgs=v.images||currentSummary.gameInfo?.venue?.images||[],photo=v.image?.href||v.image||imgs[0]?.href||imgs[0]?.url||currentSummary.gameInfo?.venue?.image?.href||"",capacity=v.capacity||v.seatingCapacity||v.maxCapacity||currentSummary.gameInfo?.venue?.capacity;
  const venueName=v.fullName||v.name||"Estadio no publicado";
  box.innerHTML='<h3>Estadio y sede</h3>'+(photo?'<img class="venue-photo" src="'+esc(photo)+'" alt="Estadio '+esc(venueName)+'" loading="lazy">' : '<div class="venue-photo-placeholder" id="venuePhotoPlaceholder">🏟️<span>Buscando fotografía de la sede…</span></div>')+'<p><b>'+esc(venueName)+'</b></p><p>'+esc([v.address?.city,v.address?.country].filter(Boolean).join(", ")||"Ubicación no disponible")+'</p><p>Capacidad: <b>'+esc(capacity?Number(capacity).toLocaleString("es")+" espectadores":"No publicada por la fuente")+'</b></p><p>Asistencia: '+esc(currentSummary.gameInfo?.attendance??"No publicada")+'</p><p>Superficie: '+esc(v.grass||v.surface||"No especificada")+'</p><small>Datos e imagen: ESPN / fuentes públicas cuando estén disponibles.</small>';
  if(!photo&&venueName!=="Estadio no publicado")loadVenuePhoto(venueName);
 }else if(tab==="lineups"){
  const groups=currentSummary.probableLineups||currentSummary.probable_lineups||currentSummary.rosters||currentSummary.lineups||currentSummary.boxscore?.players||[];
  box.innerHTML='<h3>'+(currentGame?._sport==="basketball"?"Jugadores y estadísticas individuales":currentGame?._sport==="baseball"?"Bateo y lanzadores":"Alineaciones y jugadores")+'</h3>'+(currentGame?._sport==="basketball"?renderPlayerBoxscore(currentSummary):renderRoster(groups,names));
 }else if(tab==="timeline"){
  const plays=extractMatchEvents(currentSummary);
  box.innerHTML='<h3>Narración minuto a minuto</h3><p class="muted">Acciones importantes narradas en español.</p>'+renderItems(plays,x=>[x.clock?.displayValue||x.time?.displayValue||x.period?.displayValue||"",translateEvent(eventDescription(x))].filter(Boolean).join(" · "),"El proveedor todavía no ofrece una narración escrita para este partido.");
 }else if(tab==="prediction"){
  box.innerHTML='<h3>Predicción</h3>'+renderPrediction(currentSummary?.pickcenter||currentSummary?.odds||[],names);
 }else if(tab==="h2h"){
  const h=currentSummary.headToHead||currentSummary.head_to_head||currentSummary.previousMeetings||currentSummary.previous_meetings||currentSummary.history||currentSummary.teamHistory||[];
  box.innerHTML='<h3>Enfrentamientos directos</h3>'+renderItems(h,x=>[x.date,x.name,x.shortName,x.summary,x.competitions?.[0]?.competitors?.map(y=>y.team?.displayName+" "+(y.score??"")).join(" - ")].filter(Boolean).join(" · "),"El proveedor no ha publicado el historial directo de estos equipos para este partido.");
 }else if(tab==="prediction"){
  const p=currentSummary.predictor||currentSummary.winprobability||currentSummary.odds||currentSummary.pickcenter||[];
  box.innerHTML='<h3>Pronóstico del partido</h3>'+renderPrediction(p,names);
 }
}
async function refreshOpenMatch(){
 if(!currentGame||$("#modal").classList.contains("hidden"))return;
 const state=currentGame?.status?.type?.state||"";
 if(!navigator.onLine){if(activeDetailTab==="stats"){const box=$("#tabContent");if(box){const note=box.querySelector(".stats-updated");if(note)note.textContent="Sin conexión · esperando internet para actualizar";}}return}
 if(state!=="in"&&state!=="post")return;
 const gameId=currentGame.id;
 await loadSummary(true);
 if(currentGame?.id!==gameId)return;
 const sheet=$(".match-sheet"),scroll=sheet?.scrollTop||0,cs=currentGame.competitions?.[0]?.competitors||[],home=cs.find(x=>x.homeAway==="home")||cs[0]||{},away=cs.find(x=>x.homeAway==="away")||cs[1]||{},score=$("#matchScoreValue"),clock=$("#matchClock");if(score)score.innerHTML=esc(home.score??"–")+' <span>:</span> '+esc(away.score??"–");if(clock)clock.textContent=matchClock(currentGame);showTab(activeDetailTab);if(sheet)sheet.scrollTop=scroll;
}
async function loadVenuePhoto(venueName){
 const holder=$("#venuePhotoPlaceholder");if(!holder)return;
 try{
  const query=encodeURIComponent(venueName+" stadium arena ballpark");
  const r=await fetch("https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch="+query+"&gsrlimit=5&prop=pageimages&piprop=thumbnail&pithumbsize=1000&format=json&origin=*");
  if(!r.ok)throw Error("image search");
  const data=await r.json(),pages=Object.values(data.query?.pages||{}),best=pages.find(p=>p.thumbnail?.source);
  if(best&&$("#venuePhotoPlaceholder")){$("#venuePhotoPlaceholder").outerHTML='<img class="venue-photo" src="'+esc(best.thumbnail.source)+'" alt="Fotografía de '+esc(venueName)+'" loading="lazy">';}
  else if($("#venuePhotoPlaceholder"))$("#venuePhotoPlaceholder").innerHTML='🏟️<span>Fotografía no localizada en fuentes públicas</span>';
 }catch(e){if($("#venuePhotoPlaceholder"))$("#venuePhotoPlaceholder").innerHTML='🏟️<span>Fotografía no disponible ahora</span>'}
}
function renderStats(summary,names){
 const teams=summary?.boxscore?.teams||summary?.teams?.statistics||summary?.statistics?.teams||[];
 if(!Array.isArray(teams)||!teams.length)return '<p>Las estadísticas detalladas todavía no están disponibles para este encuentro. Se mostrarán aquí cuando el proveedor las publique.</p>';
 const sides=teams.slice(0,2).map((t,i)=>({name:t.team?.displayName||t.team?.name||t.displayName||names[i]||("Equipo "+(i+1)),stats:t.statistics||t.stats||[]}));
 const maps=sides.map(s=>new Map(s.stats.map(x=>[x.name||x.label||x.abbreviation,x.displayValue??x.value??x.display??"—"])));
 const keys=[...new Set(sides.flatMap(s=>s.stats.map(x=>x.name||x.label||x.abbreviation).filter(Boolean)))];
 if(!keys.length)return '<p>El proveedor aún no ha publicado estadísticas para este partido.</p>';
 return '<div class="stats-table"><div class="stats-head"><b>'+esc(sides[0].name)+'</b><b>ESTADÍSTICA</b><b>'+esc(sides[1]?.name||"") +'</b></div>'+keys.map(k=>'<div class="stats-row"><span>'+esc(maps[0].get(k)??"—")+'</span><b>'+esc(statLabel(k))+'</b><span>'+esc(maps[1]?.get(k)??"—")+'</span></div>').join("")+'</div>';
}
function renderPlayerBoxscore(summary){
 const groups=summary?.boxscore?.players||summary?.players||[];
 if(!Array.isArray(groups)||!groups.length)return '<p>El proveedor todavía no ha publicado las estadísticas individuales de los jugadores.</p>';
 const wanted=['MIN','FG','3PT','FT','REB','AST','STL','BLK','TO','PTS'];
 const labels={MIN:'MIN',FG:'TC','3PT':'3P',FT:'TL',REB:'REB',AST:'AST',STL:'ROB',BLK:'TAP',TO:'PER',PTS:'PTS'};
 const sections=groups.map(group=>{
  const team=group.team?.displayName||group.team?.name||'Equipo';
  const athletes=(group.statistics||[]).flatMap(block=>{
   const names=block.names||block.labels||[];
   return (block.athletes||[]).map(row=>{
    const raw=row.stats||row.statistics||[];
    const stats=Array.isArray(raw)?Object.fromEntries(names.map((n,i)=>[String(n).toUpperCase(),raw[i]??'—'])):raw;
    const athlete=row.athlete||row.player||{};
    return {name:athlete.displayName||athlete.fullName||row.displayName||row.name||'Jugador',stats};
   });
  });
  if(!athletes.length)return '';
  return '<section class="player-boxscore-team"><h4>'+esc(team)+'</h4><div class="player-boxscore-scroll"><table class="player-boxscore"><thead><tr><th>Jugador</th>'+wanted.map(k=>'<th>'+labels[k]+'</th>').join('')+'</tr></thead><tbody>'+athletes.map(p=>'<tr><td>'+esc(p.name)+'</td>'+wanted.map(k=>'<td>'+esc(p.stats[k]??p.stats[k.toLowerCase()]??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></section>';
 }).join('');
 return sections||'<p>No hay estadísticas individuales publicadas para este encuentro.</p>';
}
function renderRoster(groups,names){
 const competitors=currentGame?.competitions?.[0]?.competitors||[],home=competitors.find(x=>x.homeAway==="home")||competitors[0]||{},away=competitors.find(x=>x.homeAway==="away")||competitors[1]||{};
 if(!Array.isArray(groups)||!groups.length)return '<p>El proveedor todavía no ha publicado las alineaciones oficiales o probables.</p>';
 const norm=v=>String(v||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
 const build=(side,i)=>{
  const id=String(side.team?.id||""),name=side.team?.displayName||side.team?.name||names[i]||"Equipo";
  const group=groups.find(g=>id&&String(g.team?.id||g.teamId||"")===id)||groups.find(g=>norm(g.team?.displayName||g.team?.name)===norm(name))||groups[i]||{};
  let players=group.roster||group.athletes||group.players||[];
  if(!Array.isArray(players))players=[];
  if(!players.length&&Array.isArray(group.statistics))players=group.statistics.flatMap(x=>x.athletes||[]);
  if(!players.length&&Array.isArray(group.stats))players=group.stats.flatMap(x=>x.athletes||[]);
  const pos=p=>String(p.position?.abbreviation||p.position?.displayName||p.position?.name||p.athlete?.position?.abbreviation||p.athlete?.position?.displayName||"").toUpperCase();
  const starter=p=>p.starter===true||p.isStarter===true||p.athlete?.starter===true||p.lineupSlot!=null||p.order!=null||p.battingOrder!=null;
  let first=players.filter(starter),bench=players.filter(p=>!starter(p));
  if(!first.length&&players.length===11){first=players;bench=[]}
  const rank=p=>{const v=pos(p);if(/GK|GOAL|PORTERO/.test(v))return 0;if(/DF|BACK|CB|LB|RB|WB|DEF/.test(v))return 1;if(/MF|MID|DM|CM|AM|MED/.test(v))return 2;return 3};
  const ranked=[0,1,2,3].map(n=>first.filter(p=>rank(p)===n)).filter(x=>x.length);
  const player=p=>{const athlete=p.athlete||p,photo=athlete.headshot?.href||p.headshot?.href||athlete.images?.[0]?.href||"",rating=p.rating?.displayValue||p.rating?.value||athlete.rating?.displayValue||athlete.rating?.value||"",number=p.jersey||athlete.jersey||p.uniformNumber||"",avatar=photo?'<img class="fotmob-player-photo" src="'+esc(photo)+'" alt="" loading="lazy">':'<span class="fotmob-shirt">'+esc(number)+'</span>';return '<div class="fotmob-player">'+avatar+'<b>'+esc(athlete.displayName||p.displayName||p.fullName||p.name||"Jugador")+'</b>'+(rating?'<small class="player-rating">'+esc(rating)+'</small>':'')+(pos(p)?'<small>'+esc(pos(p))+'</small>':'')+'</div>'};
  const formation=group.formation||group.formationText||group.displayFormation||"";
  const coach=group.coach?.displayName||group.coach?.fullName||group.coaches?.[0]?.athlete?.displayName||"No publicado";
  const injuries=[...(Array.isArray(group.injuries)?group.injuries:[]),...(Array.isArray(group.injuredPlayers)?group.injuredPlayers:[]),...(Array.isArray(group.suspendedPlayers)?group.suspendedPlayers:[]),...(Array.isArray(group.suspensions)?group.suspensions:[])].filter(Boolean);
  return {name,first,bench,ranked,formation,coach,injuries,player};
 };
 const h=build(home,0),a=build(away,1);
 if(!h.first.length&&!a.first.length)return '<p>El proveedor todavía no ha entregado los titulares de este partido. No mostraré una formación inventada.</p>';
 const rows=(x,reverse)=>{let r=x.ranked.slice();if(reverse)r=r.reverse();return r.map(row=>'<div class="fotmob-line" style="--players-in-row:'+row.length+'">'+row.map(x.player).join("")+'</div>').join("")};
 const field='<section class="fotmob-lineup-card tactical-card"><div class="tactical-head"><div><b>'+esc(a.name)+'</b><small>'+esc(a.formation||a.first.length+" titulares")+'</small></div><span>VISITANTE</span><div><b>'+esc(h.name)+'</b><small>'+esc(h.formation||h.first.length+" titulares")+'</small></div></div><div class="fotmob-pitch tactical-pitch"><div class="fotmob-pitch-lines"><i></i><b></b><em></em><small></small></div><div class="tactical-half away-half">'+rows(a,false)+'</div><div class="tactical-half home-half">'+rows(h,true)+'</div></div><div class="tactical-coaches"><span>ENTRENADOR · '+esc(a.coach)+'</span><span>ENTRENADOR · '+esc(h.coach)+'</span></div></section>';
 const bench=(x)=>'<section class="tactical-bench"><h4>SUPLENTES · '+esc(x.name)+'</h4><div class="fotmob-bench">'+(x.bench.length?x.bench.map(x.player).join(""):'<p>Suplentes no publicados</p>')+'</div></section>';
 const injuries=[...a.injuries.map(p=>({p,team:a.name})),...h.injuries.map(p=>({p,team:h.name}))];
 const unavailable=injuries.length?'<section class="tactical-bench"><h4>LESIONADOS Y SUSPENDIDOS</h4><div class="unavailable-players">'+injuries.map(({p,team})=>'<p><b>'+esc(p.athlete?.displayName||p.displayName||p.name||"Jugador")+'</b> · '+esc(team)+' · '+esc(p.type?.description||p.status||p.reason||"No disponible")+'</p>').join("")+'</div></section>':'';
 return '<div class="fotmob-lineups">'+field+bench(a)+bench(h)+unavailable+'</div>';
}
function renderItems(items,mapper,empty){
 if(!Array.isArray(items)||!items.length)return '<p>'+esc(empty)+'</p>';
 return '<ul class="event-list">'+items.slice(0,80).map(x=>'<li>'+esc(mapper(x)||"Información del evento")+'</li>').join("")+'</ul>'
}
function renderPrediction(p,names){
 const competitors=currentGame?.competitions?.[0]?.competitors||[];
 const home=competitors.find(x=>x.homeAway==="home")||competitors[0]||{},away=competitors.find(x=>x.homeAway==="away")||competitors[1]||{};
 const homeName=home.team?.displayName||home.team?.name||names[0]||"Equipo local",awayName=away.team?.displayName||away.team?.name||names[1]||"Equipo visitante";
 const safeColor=(v,fallback)=>/^([0-9a-f]{6})$/i.test(String(v||""))?"#"+v:fallback;
 const palettes={"barcelona":["#004D98","#A50044"],"real madrid":["#FFFFFF","#FEBE10"],"manchester united":["#DA291C","#000000"],"manchester city":["#6CABDD","#FFFFFF"],"liverpool":["#C8102E","#00B2A9"],"arsenal":["#EF0107","#FFFFFF"],"chelsea":["#034694","#FFFFFF"],"tottenham":["#FFFFFF","#132257"],"bayern":["#DC052D","#0066B2"],"borussia dortmund":["#FDE100","#000000"],"juventus":["#000000","#FFFFFF"],"inter":["#0068A8","#000000"],"milan":["#FB090B","#000000"],"napoli":["#00A0DF","#FFFFFF"],"psg":["#004170","#DA291C"],"ajax":["#D2122E","#FFFFFF"],"benfica":["#E83030","#FFFFFF"],"porto":["#003399","#FFFFFF"],"sporting":["#008B45","#FFFFFF"],"boca":["#003DA5","#F7C600"],"river plate":["#FFFFFF","#D71920"],"flamengo":["#C8102E","#000000"],"palmeiras":["#006437","#FFFFFF"],"golden state warriors":["#1D428A","#FFC72C"],"los angeles lakers":["#552583","#FDB927"],"boston celtics":["#007A33","#FFFFFF"],"chicago bulls":["#CE1141","#000000"]};
 const palette=(team,name,fallback)=>{const key=String(name).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,""),k=Object.keys(palettes).find(x=>key.includes(x));return k?palettes[k]:[safeColor(team?.color||team?.teamColor,fallback),safeColor(team?.alternateColor||team?.altColor,"#FFFFFF")]};
 const hc=palette(home.team,homeName,"#315B9A"),ac=palette(away.team,awayName,"#C43B42");
 const sources=[currentSummary?.winprobability,currentSummary?.predictor,currentSummary?.prediction,currentSummary?.predictions,currentSummary?.odds,currentSummary?.pickcenter,p].filter(Boolean);
 const find=(obj,keys)=>{let out=null;const walk=o=>{if(!o||typeof o!=="object"||out!==null)return;for(const [k,v] of Object.entries(o)){const key=k.toLowerCase().replace(/[^a-z]/g,"");if(keys.includes(key)&&v!==null&&v!==""&&Number.isFinite(Number(v))){out=Number(v);return}if(v&&typeof v==="object")walk(v)}};walk(obj);return out};
 let hp=null,dp=null,ap=null,sourceLabel="";
 for(const src of sources){hp=find(src,["homewinpercentage","homewinprobability","homewinpct","homeprobability","hometeamwinprobability","homepercent"]);dp=find(src,["drawpercentage","drawprobability","drawpct","tiepercentage","tieprobability","tiepercent","drawpercent"]);ap=find(src,["awaywinpercentage","awaywinprobability","awaywinpct","awayprobability","awayteamwinprobability","awaypercent"]);if(hp!==null&&dp!==null&&ap!==null){sourceLabel="probabilidades publicadas por el proveedor";break}}
 const americanProb=v=>v<0?(-v)/(-v+100):100/(v+100);
 if(hp===null||dp===null||ap===null){
  const odds=Array.isArray(p)?p:(Array.isArray(currentSummary?.pickcenter)?currentSummary.pickcenter:[]);
  const candidate=odds.find(x=>x.homeTeamOdds?.moneyLine!==undefined&&x.awayTeamOdds?.moneyLine!==undefined&&(x.drawTeamOdds?.moneyLine!==undefined||x.drawOdds?.moneyLine!==undefined||x.drawTeamOdds!==undefined||x.drawOdds!==undefined));
  if(candidate){const h=americanProb(Number(candidate.homeTeamOdds.moneyLine)),a=americanProb(Number(candidate.awayTeamOdds.moneyLine)),draw=candidate.drawTeamOdds?.moneyLine??candidate.drawOdds?.moneyLine??candidate.drawTeamOdds?.moneyLine??candidate.drawOdds;const d=typeof draw==="number"?americanProb(draw):draw?.moneyLine!==undefined?americanProb(Number(draw.moneyLine)):null;if(Number.isFinite(h)&&Number.isFinite(a)&&Number.isFinite(d)){hp=h;dp=d;ap=a;sourceLabel="cuotas 1X2 del proveedor convertidas a probabilidades implícitas"}} 
 }
 if([hp,dp,ap].every(v=>Number.isFinite(v)&&v>=0)&&hp+dp+ap>0){
  const total=hp+dp+ap,homePct=Math.round(hp/total*100),drawPct=Math.round(dp/total*100),awayPct=100-homePct-drawPct;
  const chart="conic-gradient("+hc[0]+" 0 "+homePct+"%,"+ "#8995A3 "+homePct+"% "+(homePct+drawPct)+"%,"+ac[0]+" "+(homePct+drawPct)+"% 100%)";
  const winner=homePct>=awayPct?homeName:awayName,top=Math.max(homePct,awayPct),explanation=top===drawPct||Math.abs(homePct-awayPct)<4?"El pronóstico señala un encuentro muy equilibrado, con el empate como posibilidad importante.":winner+" aparece como favorito según las probabilidades disponibles. El empate conserva una posibilidad del "+drawPct+"%.";
  return '<div class="ai-prediction"><div class="prediction-chart-wrap"><div class="prediction-donut" role="img" aria-label="'+esc(homeName)+': '+homePct+'%; empate: '+drawPct+'%; '+esc(awayName)+': '+awayPct+'%" style="background:'+chart+'"><div class="donut-hole"><b>IA</b><span>PRONÓSTICO</span></div></div></div><div class="prediction-legend"><div><i style="background:'+hc[0]+'"></i><span>'+esc(homeName)+'</span><b>'+homePct+'%</b></div><div><i style="background:#8995A3"></i><span>Empate</span><b>'+drawPct+'%</b></div><div><i style="background:'+ac[0]+'"></i><span>'+esc(awayName)+'</span><b>'+awayPct+'%</b></div></div><section class="ai-explanation"><b>Análisis predictivo</b><p>'+esc(explanation)+'</p><small>Estimación orientativa basada en '+esc(sourceLabel)+'. Los porcentajes suman 100 % y no garantizan el resultado.</small></section></div>';
 }
 return '<div class="ai-prediction-empty"><h3>Pronóstico IA</h3><p>El proveedor no ha publicado probabilidades completas de victoria local, empate y victoria visitante ni cuotas 1X2 suficientes. No inventaré porcentajes: el gráfico aparecerá cuando haya datos verificables.</p></div>';
}
init();