import { createClient } from "@supabase/supabase-js";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import "./styles.css";

const supabase = createClient(
  "https://qbmifwyajssefdzxxkwo.supabase.co",
  "sb_publishable_k46qXvvRWFltwEBX39W6qg_7s62sGC-"
);
const app = document.querySelector("#app");
const fresh = () => ({ onboarding:null, goals:[], habits:[], tasks:[], focusSessions:[], focusMinutes:0, settings:{wake:"06:30",sleep:"22:30",commitment:0} });
let data = fresh(), user = null, tab = "home", seconds = 1500, timer = null;

const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today = () => new Date().toISOString().slice(0,10);
const time = s => s || "—";
const clock = n => String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
const mins = n => Math.floor(n/60) ? Math.floor(n/60)+"h "+(n%60)+"min" : n+"min";

async function requestReminderPermission() {
  if (Capacitor.isNativePlatform()) {
    const permission = await LocalNotifications.requestPermissions();
    return permission.display === "granted";
  }
  if ("Notification" in window) return (await Notification.requestPermission()) === "granted";
  return false;
}
async function scheduleTaskReminder(task) {
  if (!task.remind || !task.time || task.date !== today() || task.done) return;
  const parts = task.time.split(":").map(Number);
  const at = new Date();
  at.setHours(parts[0], parts[1], 0, 0);
  if (at <= new Date()) return;
  if (Capacitor.isNativePlatform()) {
    const permission = await LocalNotifications.checkPermissions();
    if (permission.display !== "granted") return;
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.some(n => n.extra && n.extra.taskId === task.id)) return;
    await LocalNotifications.schedule({ notifications: [{
      title: "Está na hora: " + task.title,
      body: "Você reservou este tempo para si. Comece agora.",
      id: Math.floor(Date.now() % 2147483647),
      schedule: { at: at },
      extra: { taskId: task.id }
    }] });
  } else if ("Notification" in window && Notification.permission === "granted") {
    setTimeout(() => new Notification("Está na hora: " + task.title, { body: "Você reservou este tempo para si. Comece agora.", icon: "/icon.svg" }), at.getTime() - Date.now());
  }
}
async function restoreTaskReminders() {
  for (const task of data.tasks) await scheduleTaskReminder(task);
}
async function save() {
  localStorage.setItem("lifelock-data", JSON.stringify(data));
  if (!user) return;
  const {error} = await supabase.from("lifelock_user_data").upsert({user_id:user.id,data:data,updated_at:new Date().toISOString()});
  if (error) console.warn("Sincronização LIFELOCK:", error.message);
}
async function load() {
  const local = localStorage.getItem("lifelock-data");
  if (local) { try { data = Object.assign(fresh(), JSON.parse(local)); } catch {} }
  const {data:row,error} = await supabase.from("lifelock_user_data").select("data").eq("user_id",user.id).maybeSingle();
  if (!error && row && row.data) data = Object.assign(fresh(),row.data);
  await save();
}
function notice(title,body) {
  if ("Notification" in window && Notification.permission === "granted") new Notification(title,{body:body,icon:"/icon.svg"});
}
function auth(message) {
  app.innerHTML = '<main class="auth-shell"><section class="auth-visual"><div class="brand"><span class="brand-mark">L</span><span>LIFELOCK</span></div><div class="auth-copy"><p class="eyebrow">RECUPERE O SEU TEMPO</p><h1>Você já tentou mudar.<br><em>Agora chega.</em></h1><p>Menos distração. Mais presença. Um dia de cada vez, com um plano que cabe na sua vida.</p><div class="visual-points"><span>01 <b>Conheça os seus hábitos</b></span><span>02 <b>Organize a sua rotina</b></span><span>03 <b>Cumpra o que importa</b></span></div></div><p class="fine-print">Privacidade primeiro. Os seus dados pertencem a si.</p></section><section class="auth-panel"><div class="auth-card"><p class="eyebrow">COMECE A SUA MUDANÇA</p><h2>Entre na sua conta</h2><p class="muted">Crie a sua conta gratuita ou continue de onde parou.</p>'+(message?'<div class="notice">'+esc(message)+'</div>':'')+'<form id="auth-form"><label>E-mail<input name="email" type="email" placeholder="voce@email.com" required></label><label>Palavra-passe<input name="password" type="password" minlength="8" placeholder="Mínimo de 8 caracteres" required></label><button class="btn primary full" name="mode" value="login">Entrar</button><button class="btn secondary full" name="mode" value="signup">Criar conta gratuita</button></form><button class="text-button" id="forgot">Esqueci a palavra-passe</button><p class="tiny muted">O LIFELOCK nunca bloqueia chamadas de emergência.</p></div></section></main>';
  document.querySelector("#auth-form").addEventListener("submit",async e=>{
    e.preventDefault(); const f=new FormData(e.currentTarget),email=f.get("email").trim(),password=f.get("password"),mode=e.submitter.value;
    try {
      const r=mode==="signup"?await supabase.auth.signUp({email,password}):await supabase.auth.signInWithPassword({email,password});
      if(r.error) throw r.error;
      if(mode==="signup"&&!r.data.session) return auth("Conta criada. Confirme o seu e-mail para concluir o acesso.");
      user=r.data.user; await load(); render();
    } catch(err) { auth(err.message||"Não foi possível autenticar."); }
  });
  document.querySelector("#forgot").addEventListener("click",async()=>{
    const email=document.querySelector('[name="email"]').value.trim();
    if(!email) return auth("Introduza o seu e-mail para receber o link de recuperação.");
    const r=await supabase.auth.resetPasswordForEmail(email,{redirectTo:location.origin});
    auth(r.error?r.error.message:"Se o endereço estiver registado, receberá um link de recuperação.");
  });
}
function onboarding() {
  const goals=["Abandonar pornografia","Reduzir redes sociais","Combater procrastinação","Estudar diariamente","Trabalhar nos meus projetos","Ler mais","Correr ou treinar","Dormir melhor","Acordar mais cedo","Criar hábitos espirituais"];
  app.innerHTML='<main class="onboard-shell"><header class="brand"><span class="brand-mark">L</span><span>LIFELOCK</span><span class="step-pill">CONFIGURAÇÃO INICIAL</span></header><section class="onboard-card"><div class="progress"><span></span></div><p class="eyebrow">VAMOS COMEÇAR COM A SUA REALIDADE</p><h1>Um plano possível<br><em>é melhor do que um perfeito.</em></h1><p class="muted">Conte-nos um pouco sobre a sua rotina. Pode alterar tudo depois.</p><form id="onboard-form"><div class="field-grid"><label>Como devemos chamar-lhe?<input name="name" placeholder="O seu nome" required maxlength="60"></label><label>Hora de acordar<input name="wake" type="time" value="06:30"></label><label>Hora de dormir<input name="sleep" type="time" value="22:30"></label><label>Horas em distrações por dia<input name="screen" type="number" min="0" max="18" step=".5" value="4"></label><label>Início do trabalho/estudo<input name="workStart" type="time" value="08:00"></label><label>Fim do trabalho/estudo<input name="workEnd" type="time" value="17:00"></label></div><div class="form-section"><h3>O que deseja melhorar?</h3><div class="choice-grid">'+goals.map((g,i)=>'<label class="choice"><input type="checkbox" name="goals" value="'+esc(g)+'" '+(i===0||i===2?"checked":"")+'><span>'+esc(g)+'</span></label>').join("")+'</div></div><div class="form-section"><h3>Quais aplicações mais o distraem?</h3><input name="apps" placeholder="Ex.: Instagram, TikTok, YouTube, jogos"><p class="tiny muted">Pode configurar as aplicações que deseja evitar. O bloqueio efetivo do dispositivo depende das permissões e do módulo nativo.</p></div><button class="btn primary full">Criar o meu plano →</button></form></section></main>';
  document.querySelector("#onboard-form").addEventListener("submit",async e=>{
    e.preventDefault(); const f=new FormData(e.currentTarget),goals=f.getAll("goals"),hours=Number(f.get("screen")||0);
    data.onboarding={name:f.get("name").trim(),screenHours:hours,createdAt:new Date().toISOString()};
    data.goals=goals; data.settings={wake:f.get("wake"),sleep:f.get("sleep"),workStart:f.get("workStart"),workEnd:f.get("workEnd"),blockedApps:String(f.get("apps")||"").split(",").map(x=>x.trim()).filter(Boolean)};
    const tasks=[["Organizar o dia",f.get("wake"),"Rotina"],["Trabalho ou estudo focado",f.get("workStart"),"Produtividade"],["Movimentar o corpo","17:30","Saúde"],["Leitura ou projeto pessoal","20:00","Desenvolvimento"],["Preparar para dormir",f.get("sleep"),"Descanso"]];
    data.tasks=tasks.map(t=>({id:crypto.randomUUID(),title:t[0],time:t[1],category:t[2],date:today(),done:false}));
    data.habits=goals.slice(0,5).map(g=>({id:crypto.randomUUID(),title:g,doneDates:[]}));
    await save(); render(); notice("O seu plano está pronto","Comece pela próxima atividade.");
  });
}
function nav(t,l,i){return '<button class="nav-item '+(tab===t?"active":"")+'" data-tab="'+t+'"><span class="nav-icon">'+i+'</span><span>'+l+'</span></button>';}
function layout(content) {
  const name=data.onboarding.name||user.email.split("@")[0];
  app.innerHTML='<div class="app-shell"><aside class="sidebar"><div class="brand"><span class="brand-mark">L</span><span>LIFELOCK</span></div><nav>'+nav("home","Início","⌂")+nav("routine","Rotina","▦")+nav("focus","Foco","◎")+nav("progress","Progresso","↗")+nav("settings","Definições","⚙")+'</nav><div class="sidebar-bottom"><div class="user-chip"><span class="avatar">'+esc(name.charAt(0).toUpperCase())+'</span><div><b>'+esc(name)+'</b><small>Conta gratuita</small></div></div><button class="text-button" id="logout">Terminar sessão</button></div></aside><main class="main-area"><header class="topbar"><div><span class="eyebrow">O SEU DIA, COM INTENÇÃO</span><h2>Olá, '+esc(name)+'.</h2></div><div class="date-label">'+new Intl.DateTimeFormat("pt-PT",{weekday:"long",day:"numeric",month:"long"}).format(new Date())+'</div></header>'+content+'<footer class="app-footer">LIFELOCK · Os seus dados são privados · Versão inicial</footer></main><nav class="mobile-nav">'+nav("home","Início","⌂")+nav("routine","Rotina","▦")+nav("focus","Foco","◎")+nav("progress","Progresso","↗")+nav("settings","Perfil","⚙")+'</nav></div>';
  document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{tab=b.dataset.tab;render();}));
  document.querySelector("#logout").addEventListener("click",async()=>{await supabase.auth.signOut();user=null;data=fresh();auth();});
}
function taskList(){return data.tasks.filter(t=>t.date===today()).sort((a,b)=>(a.time||"").localeCompare(b.time||""));}
function habitRow(h){const done=(h.doneDates||[]).includes(today());return '<div class="habit-row"><button class="check '+(done?"checked":"")+'" data-habit="'+h.id+'">'+(done?"✓":"")+'</button><span class="'+(done?"done-text":"")+'">'+esc(h.title)+'</span><small>'+(done?"Concluído":"Pendente")+'</small></div>';}
function home() {
  const tasks=taskList(),done=tasks.filter(t=>t.done).length,hours=Number(data.onboarding.screenHours||0),dh=data.habits.filter(h=>(h.doneDates||[]).includes(today())).length;
  const next=tasks.find(t=>!t.done);
  return '<section class="hero-card"><div><p class="eyebrow">HOJE É UMA NOVA OPORTUNIDADE</p><h1>Você já errou muito.<br><em>Agora chega.</em></h1><p>Não precisa mudar tudo hoje. Só precisa cumprir o próximo passo.</p><button class="btn light" data-tab="routine">Ver a minha rotina →</button></div><div class="hero-orbit"><div class="orbit-inner"><span>'+done+'/'+tasks.length+'</span><small>tarefas feitas</small></div></div></section><section class="stat-grid"><article class="stat-card"><span class="stat-label">DISTRAÇÕES / DIA</span><b>'+hours+'h</b><small>Estimativa informada</small></article><article class="stat-card"><span class="stat-label">POTENCIAL / SEMANA</span><b>'+Math.round(hours*7)+'h</b><small>Tempo que pode recuperar</small></article><article class="stat-card"><span class="stat-label">HÁBITOS DE HOJE</span><b>'+dh+'/'+data.habits.length+'</b><small>Concluídos</small></article></section><div class="content-grid"><section class="panel"><div class="panel-head"><div><p class="eyebrow">PRÓXIMO PASSO</p><h3>'+(next?esc(next.title):"Escolha uma tarefa importante")+'</h3></div><span class="time-chip">'+(next?time(next.time):"Hoje")+'</span></div><p class="muted">O seu próximo compromisso está à sua espera.</p><button class="btn primary" data-tab="routine">Abrir rotina</button></section><section class="panel"><p class="eyebrow">MOMENTO DE CONCENTRAÇÃO</p><h3>O que importa merece espaço.</h3><p class="muted">Reserve um período para uma tarefa importante.</p><button class="btn secondary" data-tab="focus">Iniciar foco de 25 min</button></section></div><section class="panel habit-panel"><div class="panel-head"><div><p class="eyebrow">PEQUENAS AÇÕES, TODOS OS DIAS</p><h3>Hábitos de hoje</h3></div><button class="text-button" data-tab="routine">Gerir hábitos →</button></div>'+(data.habits.length?data.habits.slice(0,5).map(h=>habitRow(h)).join(""):'<p class="muted">Adicione hábitos à sua rotina.</p>')+'</section><p class="disclaimer">Os cálculos são estimativas baseadas nas respostas do questionário, não medições automáticas do telemóvel.</p>';
}
function routine() {
  const tasks=taskList();
  return '<section class="page-intro"><p class="eyebrow">PLANEAMENTO PESSOAL</p><h1>A sua rotina.</h1><p>Organize trabalho, estudo, leitura, corrida, descanso e tudo o que é importante.</p></section><div class="content-grid"><section class="panel"><div class="panel-head"><div><p class="eyebrow">AGENDA DE HOJE</p><h3>Atividades</h3></div><span class="count-chip">'+tasks.filter(t=>t.done).length+'/'+tasks.length+'</span></div>'+(tasks.length?tasks.map(t=>'<div class="task-row"><span class="task-time">'+esc(t.time||"—")+'</span><button class="check '+(t.done?"checked":"")+'" data-task="'+t.id+'">'+(t.done?"✓":"")+'</button><div class="task-info"><b class="'+(t.done?"done-text":"")+'">'+esc(t.title)+'</b><small>'+esc(t.category||"Pessoal")+'</small></div><button class="icon-button" data-delete="'+t.id+'">×</button></div>').join(""):'<p class="muted">Sem atividades para hoje.</p>')+'</section><section class="panel"><p class="eyebrow">ADICIONAR À ROTINA</p><h3>Nova atividade</h3><form id="task-form" class="stack-form"><label>O que vai fazer?<input name="title" placeholder="Ex.: Estudar inglês" required maxlength="80"></label><div class="field-grid"><label>Horário<input name="time" type="time" value="19:00"></label><label>Categoria<select name="category"><option>Produtividade</option><option>Estudo</option><option>Saúde</option><option>Leitura</option><option>Trabalho</option><option>Descanso</option><option>Espiritualidade</option><option>Pessoal</option></select></label></div><label class="inline-check"><input type="checkbox" name="remind" checked> Lembrar-me desta atividade</label><button class="btn primary full">Adicionar atividade</button></form></section></div><section class="panel habit-panel"><p class="eyebrow">CONSISTÊNCIA</p><h3>Os seus hábitos</h3>'+data.habits.map(h=>habitRow(h)).join("")+'<form id="habit-form" class="inline-form"><input name="title" placeholder="Adicionar um novo hábito…" required maxlength="70"><button class="btn secondary">Adicionar</button></form></section>';
}
function focusPage() {
  return '<section class="page-intro"><p class="eyebrow">CONCENTRAÇÃO SEM PRESSA</p><h1>Proteja o seu foco.</h1><p>Reserve um período para uma tarefa importante.</p></section><section class="focus-card"><p class="eyebrow">SESSÃO DE CONCENTRAÇÃO</p><div class="focus-clock" id="clock">'+clock(seconds)+'</div><p class="muted" id="focus-status">'+(timer?"Sessão em andamento":"Um período de cada vez.")+'</p><div class="focus-presets"><button data-min="15">15 min</button><button class="selected" data-min="25">25 min</button><button data-min="45">45 min</button><button data-min="60">60 min</button></div><div class="focus-actions"><button class="btn primary" id="start">'+(timer?"Continuar":"Começar sessão")+'</button><button class="btn secondary" id="reset">Reiniciar</button></div><p class="tiny muted">Esta versão controla a sessão dentro do LIFELOCK. Ainda não bloqueia outras aplicações do dispositivo.</p></section>';
}
function progress() {
  const completed=data.habits.filter(h=>(h.doneDates||[]).includes(today())).length;
  return '<section class="page-intro"><p class="eyebrow">EVOLUÇÃO, NÃO PERFEIÇÃO</p><h1>O seu progresso.</h1><p>Observe a sua consistência e ajuste o plano quando necessário.</p></section><section class="stat-grid"><article class="stat-card"><span class="stat-label">FOCO ACUMULADO</span><b>'+mins(data.focusMinutes)+'</b><small>'+(data.focusSessions||[]).length+' sessões concluídas</small></article><article class="stat-card"><span class="stat-label">HÁBITOS DE HOJE</span><b>'+completed+'/'+data.habits.length+'</b><small>Concluídos</small></article><article class="stat-card"><span class="stat-label">TEMPO POTENCIAL / MÊS</span><b>'+Math.round(Number(data.onboarding.screenHours||0)*30)+'h</b><small>Estimativa do questionário</small></article></section><section class="panel"><p class="eyebrow">COMPROMISSO PESSOAL</p><h3>Um dia de cada vez</h3><p class="muted">Escolha um compromisso realista para a sua rotina.</p><div class="commitment-row"><button class="btn secondary" data-commit="7">7 dias</button><button class="btn secondary" data-commit="30">30 dias</button><button class="btn secondary" data-commit="90">90 dias</button></div><p class="tiny muted">Compromisso atual: '+(data.settings.commitment||"Não definido")+' dias.</p></section><section class="panel"><p class="eyebrow">SESSÕES RECENTES</p><h3>Histórico de foco</h3>'+((data.focusSessions||[]).slice(-5).reverse().map(s=>'<div class="habit-row"><span>'+new Date(s.date).toLocaleDateString("pt-PT")+'</span><small>'+s.minutes+' minutos</small></div>').join("")||'<p class="muted">As sessões concluídas aparecerão aqui.</p>')+'</section>';
}
function settings() {
  return '<section class="page-intro"><p class="eyebrow">A SUA CONTA E AS SUAS REGRAS</p><h1>Definições.</h1><p>Altere o seu plano e escolha os horários.</p></section><section class="panel"><p class="eyebrow">ROTINA BASE</p><div class="field-grid"><label>Hora de acordar<input id="wake" type="time" value="'+esc(data.settings.wake||"06:30")+'"></label><label>Hora de dormir<input id="sleep" type="time" value="'+esc(data.settings.sleep||"22:30")+'"></label></div><button class="btn primary" id="save-settings">Guardar horários</button></section><section class="panel"><p class="eyebrow">LEMBRETES</p><h3>Notificações de atividades</h3><p class="muted">Ative as notificações para receber lembretes das atividades que adicionou. No Android, o LIFELOCK pode programar notificações locais para os horários escolhidos.</p><button class="btn secondary" id="enable-notifications">Ativar notificações</button></section><section class="panel"><p class="eyebrow">PROTEÇÃO DO DISPOSITIVO</p><h3>Bloqueio de aplicações e sites</h3><p class="muted">O painel organiza horários e objetivos. O bloqueio efetivo de outras aplicações, navegação e conteúdo adulto exige componentes nativos e permissões específicas. Ainda não está ativo nesta versão.</p><div class="notice">Não considere o LIFELOCK uma proteção completa contra pornografia até o módulo nativo ser desenvolvido e testado.</div></section><section class="panel"><p class="eyebrow">PRIVACIDADE</p><h3>Os seus dados</h3><p class="muted">A sincronização é feita na sua conta LIFELOCK.</p><button class="btn secondary" id="export">Exportar os meus dados</button></section>';
}
function render() {
  if(!user) return auth();
  if(!data.onboarding) return onboarding();
  const content=tab==="routine"?routine():tab==="focus"?focusPage():tab==="progress"?progress():tab==="settings"?settings():home();
  layout(content); bind();
}
function bind() {
  document.querySelectorAll("[data-habit]").forEach(b=>b.addEventListener("click",async()=>{const h=data.habits.find(x=>x.id===b.dataset.habit);h.doneDates=h.doneDates||[];h.doneDates=h.doneDates.includes(today())?h.doneDates.filter(d=>d!==today()):h.doneDates.concat(today());await save();render();}));
  document.querySelectorAll("[data-task]").forEach(b=>b.addEventListener("click",async()=>{const t=data.tasks.find(x=>x.id===b.dataset.task);t.done=!t.done;await save();render();}));
  document.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",async()=>{data.tasks=data.tasks.filter(t=>t.id!==b.dataset.delete);await save();render();}));
  document.querySelector("#task-form")?.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const task={id:crypto.randomUUID(),title:f.get("title").trim(),time:f.get("time"),category:f.get("category"),date:today(),done:false,remind:f.has("remind")};data.tasks.push(task);await save();await scheduleTaskReminder(task);render();});
  document.querySelector("#habit-form")?.addEventListener("submit",async e=>{e.preventDefault();const title=new FormData(e.currentTarget).get("title").trim();if(title){data.habits.push({id:crypto.randomUUID(),title:title,doneDates:[]});await save();render();}});
  document.querySelectorAll("[data-min]").forEach(b=>b.addEventListener("click",()=>{seconds=Number(b.dataset.min)*60;document.querySelector("#clock").textContent=clock(seconds);document.querySelectorAll("[data-min]").forEach(x=>x.classList.toggle("selected",x===b));}));
  document.querySelector("#start")?.addEventListener("click",()=>{if(timer){clearInterval(timer);timer=null;document.querySelector("#focus-status").textContent="Sessão pausada";document.querySelector("#start").textContent="Continuar";return;}document.querySelector("#start").textContent="Pausar";document.querySelector("#focus-status").textContent="Concentre-se numa tarefa de cada vez.";timer=setInterval(async()=>{seconds--;const el=document.querySelector("#clock");if(el)el.textContent=clock(seconds);if(seconds<=0){clearInterval(timer);timer=null;const n=Number(document.querySelector(".focus-presets .selected")?.dataset.min||25);data.focusMinutes+=n;data.focusSessions.push({date:new Date().toISOString(),minutes:n});seconds=1500;await save();notice("Sessão concluída","Bom trabalho. Faça uma pausa.");render();}},1000);});
  document.querySelector("#reset")?.addEventListener("click",()=>{clearInterval(timer);timer=null;seconds=1500;document.querySelector("#clock").textContent="25:00";document.querySelector("#start").textContent="Começar sessão";});
  document.querySelectorAll("[data-commit]").forEach(b=>b.addEventListener("click",async()=>{data.settings.commitment=Number(b.dataset.commit);await save();render();}));
  document.querySelector("#save-settings")?.addEventListener("click",async()=>{data.settings.wake=document.querySelector("#wake").value;data.settings.sleep=document.querySelector("#sleep").value;await save();notice("Horários guardados","A rotina base foi atualizada.");});
  document.querySelector("#enable-notifications")?.addEventListener("click",async()=>{try{const granted=await requestReminderPermission();if(granted){await restoreTaskReminders();notice("Notificações ativadas","Os lembretes pendentes foram programados.");}else alert("A permissão de notificações não foi concedida nas definições do dispositivo.");}catch(err){alert("Não foi possível ativar notificações: "+err.message);}});
  document.querySelector("#export")?.addEventListener("click",()=>{const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="lifelock-dados.json";a.click();URL.revokeObjectURL(a.href);});
}
supabase.auth.getSession().then(async r=>{user=r.data.session?.user||null;if(user){await load();render();}else auth();});
supabase.auth.onAuthStateChange(async(event,session)=>{if(event==="SIGNED_IN"&&session?.user&&!user){user=session.user;await load();render();}if(event==="SIGNED_OUT"){user=null;data=fresh();auth();}});
if("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));