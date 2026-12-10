import { createClient } from "@supabase/supabase-js";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { normalizeDomain, estimateRecoveredHours, isWithinWindow } from "./core.js";
import { passwordAuth } from "./auth-flow.js";
import "./styles.css";

// Vite bundles the animated mascot into the web and native builds when present.
const lionAssets = import.meta.glob("./assets/lion-mascot.webp", { eager: true, query: "?url", import: "default" });
const lionAsset = lionAssets["./assets/lion-mascot.webp"];

const supabase = createClient(
  "https://qbmifwyajssefdzxxkwo.supabase.co",
  "sb_publishable_k46qXvvRWFltwEBX39W6qg_7s62sGC-",
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
);
const capacitorPlatform = Capacitor.getPlatform();
const isAndroid = capacitorPlatform === "android";
const isIOS = capacitorPlatform === "ios";
const isWindows = !!window.lifelockWindows;
const isNative = isAndroid || isWindows;
const NativeProtection = isAndroid ? registerPlugin("LifelockProtection") : (window.lifelockWindows || {});
const app = document.querySelector("#app");
const fresh = () => ({
  onboarding: null,
  goals: [],
  tasks: [],
  habits: [],
  focusSessions: [],
  focusMinutes: 0,
  settings: { wake: "06:30", sleep: "22:30", workStart: "08:00", workEnd: "17:00", commitment: 0, mascot: "lion" },
  protection: {
    adultFilterEnabled: true,
    appBlockingEnabled: true,
    strictMode: false,
    blockedPackages: [],
    allowedPackages: [],
    customDomains: [],
    schedule: { enabled: true, start: "22:00", end: "06:30", days: [0,1,2,3,4,5,6] },
    wakeCheckinEnabled: false,
    wakePhotoRequired: false
  }
});
let data = fresh();
let user = null;
let tab = "home";
let authMode = "signup";
let authMessage = "";
let demoMode = localStorage.getItem("lifelock-demo-mode") === "1";
let ownedPartnerLink = null;
let acceptedPartnerLinks = [];
let partnerInvites = [];
let partnerPendingRequests = [];
let ownerUnlockRequests = [];
let partnerDataError = "";
let onboardingStep = 0;
let installedApps = [];
let nativeStatus = {};
let seconds = 1500;
let focusSessionTotalSeconds = 1500;
let focusTimer = null;
let toastTimer = null;

const goals = [
  "Parar com conteúdo adulto",
  "Reduzir redes sociais",
  "Controlar jogos",
  "Estudar com consistência",
  "Trabalhar nos meus projetos",
  "Ler todos os dias",
  "Correr e treinar",
  "Dormir melhor",
  "Acordar mais cedo",
  "Fortalecer a vida espiritual"
];
const weekdays = [
  { id: 1, label: "Seg" }, { id: 2, label: "Ter" }, { id: 3, label: "Qua" },
  { id: 4, label: "Qui" }, { id: 5, label: "Sex" }, { id: 6, label: "Sáb" },
  { id: 0, label: "Dom" }
];

function dogMascot(size = "large", mood = "happy") {
  const angry = mood === "focused";
  return '<svg class="mascot mascot-dog mascot-' + size + '" viewBox="0 0 240 250" role="img" aria-label="Mascote LIFELOCK: cão">' +
    '<defs><linearGradient id="fur" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffe4ad"/><stop offset="1" stop-color="#f2bd7b"/></linearGradient><linearGradient id="patch" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#c88962"/><stop offset="1" stop-color="#9c5d42"/></linearGradient><filter id="shadow"><feGaussianBlur stdDeviation="5"/></filter></defs>' +
    '<ellipse cx="121" cy="237" rx="65" ry="8" fill="#4d9fff" opacity=".25" filter="url(#shadow)"/>' +
    '<path class="mascot-tail" d="M171 178 Q220 160 208 203 Q201 229 166 217" fill="url(#patch)" stroke="#a96e4e" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M69 157 Q47 172 50 208 Q52 228 76 221 L93 184" fill="url(#fur)" stroke="#e6b67c" stroke-width="3"/>' +
    '<path d="M158 157 Q185 170 184 208 Q183 229 160 221 L143 184" fill="url(#fur)" stroke="#e6b67c" stroke-width="3"/>' +
    '<path d="M78 169 Q68 205 75 231 Q80 246 108 242 L115 190 L132 190 L140 242 Q168 248 175 230 Q181 201 164 168" fill="url(#fur)" stroke="#e6b67c" stroke-width="3"/>' +
    '<ellipse cx="120" cy="180" rx="34" ry="30" fill="#eebd87" opacity=".75"/>' +
    '<path d="M40 78 Q14 7 71 31 Q96 42 111 72 Z" fill="url(#patch)" stroke="#a96e4e" stroke-width="5"/>' +
    '<path d="M200 78 Q226 7 169 31 Q144 42 129 72 Z" fill="url(#patch)" stroke="#a96e4e" stroke-width="5"/>' +
    '<path d="M48 70 Q29 24 71 43 L93 72 Z" fill="#f38e8d"/><path d="M192 70 Q211 24 169 43 L147 72 Z" fill="#f38e8d"/>' +
    '<path d="M37 99 Q39 49 91 40 Q121 28 149 40 Q201 49 203 99 Q204 158 164 174 Q121 191 76 174 Q35 157 37 99 Z" fill="url(#fur)" stroke="#e6b67c" stroke-width="4"/>' +
    '<path d="M121 38 Q171 24 197 74 Q211 115 183 147 Q168 159 145 147 Q132 133 130 108 Z" fill="url(#patch)" opacity=".96"/>' +
    '<g class="mascot-eyes"><ellipse cx="83" cy="109" rx="27" ry="31" fill="#fff"/><ellipse cx="157" cy="109" rx="27" ry="31" fill="#fff"/>' +
    '<ellipse cx="89" cy="111" rx="11" ry="15" fill="#111a24"/><ellipse cx="151" cy="111" rx="11" ry="15" fill="#111a24"/>' +
    '<circle cx="93" cy="104" r="4" fill="#fff"/><circle cx="155" cy="104" r="4" fill="#fff"/></g>' +
    '<ellipse cx="120" cy="138" rx="28" ry="21" fill="#f7d7aa"/><ellipse cx="120" cy="128" rx="19" ry="14" fill="#17191d"/><ellipse cx="114" cy="123" rx="7" ry="4" fill="#fff" opacity=".7"/>' +
    '<path d="M105 149 Q120 163 136 149" fill="none" stroke="#9c654d" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M68 174 Q120 194 173 174 L179 189 Q121 213 62 189 Z" fill="#4388ff"/><circle cx="120" cy="194" r="5" fill="#c5e0ff"/>' +
    (angry ? '<path d="M65 86 L98 94 M175 86 L142 94" stroke="#8b523d" stroke-width="6" stroke-linecap="round"/>' : '') +
    '</svg>';
}

function lionMascot(size = "large", mood = "happy") {
  if (lionAsset) {
    return '<img class="mascot mascot-lion-image mascot-' + size + '" src="' + lionAsset + '" alt="Leão LIFELOCK" width="320" height="301" decoding="async" draggable="false">';
  }
  const focused = mood === "focused";
  return '<svg class="mascot mascot-lion mascot-' + size + '" viewBox="0 0 240 250" role="img" aria-label="Mascote LIFELOCK: leão">' +
    '<defs>' +
      '<linearGradient id="lionGold" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffd77f"/><stop offset=".55" stop-color="#f5a83f"/><stop offset="1" stop-color="#d87925"/></linearGradient>' +
      '<linearGradient id="lionMane" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#9b4e24"/><stop offset=".48" stop-color="#6c321d"/><stop offset="1" stop-color="#3e211b"/></linearGradient>' +
      '<linearGradient id="lionCream" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff0c9"/><stop offset="1" stop-color="#eebf78"/></linearGradient>' +
      '<filter id="lionShadow"><feGaussianBlur stdDeviation="4"/></filter>' +
    '</defs>' +
    '<ellipse cx="120" cy="238" rx="62" ry="8" fill="#4d9fff" opacity=".22" filter="url(#lionShadow)"/>' +
    '<path class="lion-tail mascot-tail" d="M174 192 Q213 205 211 174 Q209 155 226 160 Q244 170 226 197 Q211 220 180 213" fill="url(#lionGold)" stroke="#b96a28" stroke-width="5" stroke-linecap="round"/>' +
    '<path d="M78 170 Q61 188 67 220 Q70 240 95 237 L108 194" fill="url(#lionGold)" stroke="#c9792d" stroke-width="3"/>' +
    '<path d="M160 170 Q180 186 174 220 Q170 240 146 237 L133 194" fill="url(#lionGold)" stroke="#c9792d" stroke-width="3"/>' +
    '<path d="M83 169 Q73 202 79 231 Q83 245 111 242 L116 195 L128 195 L133 242 Q162 246 166 230 Q171 200 157 169" fill="url(#lionGold)" stroke="#c9792d" stroke-width="3"/>' +
    '<ellipse cx="120" cy="184" rx="31" ry="26" fill="#e99138" opacity=".72"/>' +
    '<path d="M43 94 Q12 54 39 30 Q63 9 91 51 L91 92 Z" fill="url(#lionGold)" stroke="#a95625" stroke-width="5"/>' +
    '<path d="M197 94 Q228 54 201 30 Q177 9 149 51 L149 92 Z" fill="url(#lionGold)" stroke="#a95625" stroke-width="5"/>' +
    '<path d="M48 78 Q28 48 49 38 Q66 33 78 72 Z" fill="#f18d75"/><path d="M192 78 Q212 48 191 38 Q174 33 162 72 Z" fill="#f18d75"/>' +
    '<path class="lion-mane" d="M120 17 Q139 18 151 30 Q173 20 185 42 Q208 42 213 67 Q231 82 218 107 Q229 131 208 149 Q207 174 184 181 Q166 201 145 187 Q120 203 99 187 Q74 200 57 179 Q32 172 34 147 Q14 128 27 105 Q15 82 36 63 Q36 39 60 37 Q77 16 98 30 Q108 17 120 17 Z" fill="url(#lionMane)" stroke="#512819" stroke-width="4"/>' +
    '<path d="M49 89 Q47 48 89 43 Q120 28 151 43 Q193 48 191 91 Q194 145 163 163 Q120 182 77 163 Q46 145 49 89 Z" fill="url(#lionGold)" stroke="#c9792d" stroke-width="3"/>' +
    '<path d="M88 43 Q98 24 112 36 Q120 16 132 35 Q145 23 153 47 Q135 43 121 53 Q105 44 88 43 Z" fill="#a95628"/>' +
    '<g class="mascot-eyes"><ellipse cx="87" cy="101" rx="24" ry="28" fill="#fff"/><ellipse cx="153" cy="101" rx="24" ry="28" fill="#fff"/>' +
      '<ellipse cx="91" cy="104" rx="10" ry="14" fill="#171b20"/><ellipse cx="149" cy="104" rx="10" ry="14" fill="#171b20"/>' +
      '<circle cx="95" cy="97" r="4" fill="#fff"/><circle cx="153" cy="97" r="4" fill="#fff"/></g>' +
    '<ellipse cx="120" cy="135" rx="42" ry="31" fill="url(#lionCream)"/>' +
    '<ellipse cx="120" cy="124" rx="17" ry="12" fill="#35231d"/><ellipse cx="115" cy="120" rx="6" ry="3" fill="#fff" opacity=".65"/>' +
    '<path d="M120 135 Q119 148 105 150 M120 135 Q121 148 135 150" fill="none" stroke="#9c542e" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M106 157 Q120 166 134 157" fill="none" stroke="#8b3d2d" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M65 169 Q120 188 175 169 L181 187 Q121 207 59 187 Z" fill="#2778e8"/>' +
    '<path d="M120 178 L137 184 L136 203 Q120 216 104 203 L103 184 Z" fill="#e9f4ff" stroke="#1755a8" stroke-width="3"/>' +
    '<path d="M111 194 L118 200 L130 187" fill="none" stroke="#2581eb" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
    (focused ? '<path d="M64 77 L100 88 M176 77 L140 88" stroke="#63301d" stroke-width="6" stroke-linecap="round"/>' : '') +
    '</svg>';
}

function mascot(size = "large", mood = "happy") {
  return lionMascot(size, mood);
}

const esc = value => String(value == null ? "" : value).replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const today = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
};
const clock = value => String(Math.floor(value / 60)).padStart(2, "0") + ":" + String(value % 60).padStart(2, "0");
const minutesLabel = value => Math.floor(value / 60) ? Math.floor(value / 60) + "h " + (value % 60) + "min" : value + "min";
function isScheduleActiveNow(schedule) {
  if (!schedule || !schedule.enabled) return false;
  const now = new Date();
  const current = now.getHours() * 60 + now.getMinutes();
  const parse = value => { const parts = String(value || "00:00").split(":").map(Number); return (parts[0] || 0) * 60 + (parts[1] || 0); };
  const start = parse(schedule.start), end = parse(schedule.end), todayIndex = now.getDay(), previousIndex = (todayIndex + 6) % 7;
  const days = schedule.days || [0,1,2,3,4,5,6];
  if (start === end) return days.includes(todayIndex);
  if (start < end) return days.includes(todayIndex) && current >= start && current < end;
  if (current >= start) return days.includes(todayIndex);
  if (current < end) return days.includes(previousIndex);
  return false;
}
const profileName = () => data.onboarding?.name || user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Olá";
const toast = (title, message) => {
  let el = document.querySelector("#toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.innerHTML = "<b>" + esc(title) + "</b><span>" + esc(message || "") + "</span>";
  el.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("visible"), 3400);
};


async function completeWindowsWakeCheckin(method) {
  try {
    await window.lifelockWindows.completeWakeCheckin(method);
    document.querySelector("#wake-checkin-modal")?.classList.remove("visible");
    toast("Check-in concluído", "O seu dia começa com intenção.");
  } catch (error) {
    toast("Não foi possível concluir", error.message || "Tente novamente.");
  }
}

function showWindowsWakeCheckin(payload = {}) {
  let modal = document.querySelector("#wake-checkin-modal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "wake-checkin-modal";
    modal.className = "wake-modal";
    modal.innerHTML = '<div class="wake-modal-card">' + mascot("medium") +
      '<p class="eyebrow">PRIMEIRO, CUIDE DE SI</p><h2>Bom dia. Já está de pé?</h2>' +
      '<p class="muted">Antes de começar a navegar, confirme que já se levantou ou tire uma fotografia do seu primeiro compromisso do dia.</p>' +
      '<button class="btn primary full" id="wake-photo-button">Tirar / escolher fotografia</button>' +
      '<input id="wake-photo-file" type="file" accept="image/*" capture="environment" hidden>' +
      '<button class="btn secondary full" id="wake-self-button">Já me levantei</button>' +
      '<small class="tiny muted">A fotografia fica no seu dispositivo; o LIFELOCK não a envia nem verifica o seu conteúdo.</small></div>';
    document.body.appendChild(modal);
    document.querySelector("#wake-photo-button").addEventListener("click", () => document.querySelector("#wake-photo-file").click());
    document.querySelector("#wake-photo-file").addEventListener("change", async event => {
      if (event.target.files && event.target.files.length) await completeWindowsWakeCheckin("photo");
    });
    document.querySelector("#wake-self-button").addEventListener("click", () => completeWindowsWakeCheckin("self"));
  }
  const selfButton = document.querySelector("#wake-self-button");
  if (selfButton) selfButton.hidden = !!payload.photoRequired;
  modal.classList.add("visible");
}

async function save() {
  if (!user) return;
  localStorage.setItem("lifelock-data:" + user.id, JSON.stringify(data));
  if (demoMode) return;
  const { error } = await supabase.from("lifelock_user_data").upsert({
    user_id: user.id,
    data,
    updated_at: new Date().toISOString()
  });
  if (error) console.warn("LIFELOCK sync:", error.message);
}

async function load() {
  data = fresh();
  const local = user ? localStorage.getItem("lifelock-data:" + user.id) : null;
  if (local) {
    try {
      const saved = JSON.parse(local);
      data = {
        ...fresh(),
        ...saved,
        settings: { ...fresh().settings, ...(saved.settings || {}) },
        protection: {
          ...fresh().protection,
          ...(saved.protection || {}),
          schedule: { ...fresh().protection.schedule, ...(saved.protection?.schedule || {}) }
        }
      };
    } catch { data = fresh(); }
  }
  if (demoMode || !user) return;
  const { data: row, error } = await supabase.from("lifelock_user_data").select("data").eq("user_id", user.id).maybeSingle();
  if (!error && row?.data) {
    const saved = row.data;
    data = {
      ...fresh(),
      ...saved,
      settings: { ...fresh().settings, ...(saved.settings || {}) },
      protection: {
        ...fresh().protection,
        ...(saved.protection || {}),
        schedule: { ...fresh().protection.schedule, ...(saved.protection?.schedule || {}) }
      }
    };
  }
  // A failed cloud read must not overwrite previously synchronized data.
  if (!error) await save();
}

async function refreshNativeStatus() {
  if (!isNative) {
    nativeStatus = { available: false };
    return nativeStatus;
  }
  try {
    nativeStatus = await NativeProtection.getProtectionStatus();
  } catch (error) {
    nativeStatus = { available: true, error: error.message };
  }
  return nativeStatus;
}

async function syncNativeRules() {
  if (!isNative) return;
  try {
    await NativeProtection.saveProtectionSettings({
      adultFilterEnabled: data.protection.adultFilterEnabled,
      appBlockingEnabled: data.protection.appBlockingEnabled,
      strictMode: data.protection.strictMode,
      blockedPackages: data.protection.blockedPackages,
      allowedPackages: data.protection.allowedPackages,
      customDomains: data.protection.customDomains,
      schedule: data.protection.schedule,
      wakeTime: data.settings.wake,
      wakeCheckinEnabled: data.protection.wakeCheckinEnabled,
      wakePhotoRequired: data.protection.wakePhotoRequired
    });
  } catch (error) {
    toast("Não foi possível sincronizar", error.message || "Verifique as permissões.");
  }
}


async function setNativeFocusMode(active, durationSeconds = 0) {
  if (!isNative || typeof NativeProtection.setFocusMode !== "function") return;
  try {
    await NativeProtection.setFocusMode({
      until: active ? Date.now() + Math.max(0, Number(durationSeconds) || 0) * 1000 : 0
    });
  } catch (error) {
    toast("Modo foco", error.message || "Não foi possível sincronizar o bloqueio de aplicações.");
  }
}

async function requestVpnAndStart() {
  if (isAndroid) {
    try {
      await NativeProtection.openPrivateDnsSettings();
      toast("DNS familiar sem VPN", "Nas definições do Android, escolha DNS Privado > Nome do host do provedor e escreva family.cloudflare-dns.com. O LIFELOCK verifica o estado ao voltar.");
    } catch (error) {
      toast("Não foi possível abrir as definições", error.message || "Configure o DNS Privado nas definições do Android.");
    }
    return;
  }
  if (!isWindows) return toast("Bloqueio nativo", "Instale o LIFELOCK Android ou Windows para ativar a proteção.");
  try {
    data.protection.adultFilterEnabled = true;
    await syncNativeRules();
    await NativeProtection.startAdultFilter();
    await save();
    await refreshNativeStatus();
    render();
    toast("Filtro familiar iniciado", "O Windows está a usar o DNS familiar para bloquear domínios adultos conhecidos.");
  } catch (error) {
    toast("Falha ao iniciar o filtro", error.message || "Tente novamente.");
  }
}

async function enableWindowsAppBlocking() {
  if (!isWindows) return;
  data.protection.appBlockingEnabled = true;
  await syncNativeRules();
  await save();
  await refreshNativeStatus();
  render();
  toast("Bloqueio Windows ativado", "Escolha as aplicações que deseja fechar durante os horários definidos.");
}

async function stopAdultFilter() {
  if (!isNative) return;
  try {
    await NativeProtection.stopAdultFilter();
    data.protection.adultFilterEnabled = false;
    await save();
    await refreshNativeStatus();
    render();
  } catch (error) {
    toast("Não foi possível parar o filtro", error.message);
  }
}

async function openAndroidSetting(method) {
  if (!isNative) return toast("Disponível no dispositivo", "Instale a aplicação LIFELOCK para ativar esta proteção.");
  try {
    const result = await NativeProtection[method]();
    toast(isWindows ? "Configuração do Windows" : "Definições do Android", result?.message || "Conclua a configuração e depois volte ao LIFELOCK.");
  } catch (error) {
    toast("Não foi possível abrir as definições", error.message || "Tente novamente.");
  }
}


async function loadPartnerData() {
  if (!user || demoMode) {
    partnerDataError = "";
    ownedPartnerLink = null;
    acceptedPartnerLinks = [];
    partnerInvites = [];
    partnerPendingRequests = [];
    ownerUnlockRequests = [];
    return;
  }
  const email = String(user.email || "").toLowerCase();
  try {
    const [owned, accepted, invited, pending, ownRequests] = await Promise.all([
      supabase.from("lifelock_partner_links").select("*").eq("owner_user_id", user.id).order("created_at", { ascending: false }).limit(1),
      supabase.from("lifelock_partner_links").select("*").eq("partner_user_id", user.id).eq("status", "accepted").order("created_at", { ascending: false }),
      Promise.resolve({ data: [] }),
      supabase.from("lifelock_unlock_requests").select("*").eq("partner_user_id", user.id).eq("status", "pending").order("created_at", { ascending: false }),
      supabase.from("lifelock_unlock_requests").select("*").eq("owner_user_id", user.id).order("created_at", { ascending: false }).limit(10)
    ]);
    const failed = [owned, accepted, invited, pending, ownRequests].find(result => result?.error);
    if (failed) throw failed.error;
    ownedPartnerLink = owned.data?.[0] || null;
    acceptedPartnerLinks = accepted.data || [];
    partnerInvites = invited.data || [];
    partnerPendingRequests = pending.data || [];
    ownerUnlockRequests = ownRequests.data || [];
    partnerDataError = "";
  } catch (error) {
    partnerDataError = "Não foi possível carregar os dados do parceiro. Pode continuar a utilizar os restantes recursos e tentar novamente mais tarde.";
    ownedPartnerLink = null;
    acceptedPartnerLinks = [];
    partnerInvites = [];
    partnerPendingRequests = [];
    ownerUnlockRequests = [];
    console.warn("LIFELOCK partner data:", error.message);
  }
}

async function createPartnerInvite(emailValue) {
  if (demoMode) return toast("Conta de demonstração", "Crie uma conta para utilizar o parceiro de responsabilidade.");
  const email = String(emailValue || "").trim().toLowerCase();
  if (!email || !email.includes("@")) return toast("E-mail inválido", "Introduza o e-mail do seu parceiro.");
  if (email === String(user.email || "").toLowerCase()) return toast("E-mail diferente", "O parceiro precisa de utilizar outra conta.");
  if (ownedPartnerLink?.status === "accepted") return toast("Parceiro já ligado", "Remova a ligação atual antes de criar outra.");
  const inviteCode = crypto.randomUUID().replace(/-/g, "").toUpperCase();
  const { error } = await supabase.from("lifelock_partner_links").insert({
    owner_user_id: user.id,
    partner_email: email,
    invite_code: inviteCode,
    status: "pending"
  });
  if (error) return toast("Não foi possível criar o convite", error.message);
  await loadPartnerData();
  render();
  toast("Convite criado", "Partilhe pessoalmente ou por um canal de confiança o código " + inviteCode + " com a pessoa convidada.");
}

async function acceptPartnerInvite(codeValue) {
  if (demoMode) return toast("Conta de demonstração", "Crie uma conta para aceitar convites.");
  const code = String(codeValue || "").trim().toUpperCase();
  if (!/^[A-F0-9]{12,32}$/.test(code)) return toast("Código inválido", "Introduza o código recebido diretamente da pessoa de confiança.");
  const { data: accepted, error } = await supabase.rpc("lifelock_accept_partner_invite", { p_code: code });
  if (error || !accepted) return toast("Convite não aceite", error?.message || "Confirme o código partilhado e o endereço da conta.");
  await loadPartnerData();
  render();
  toast("Parceiro ligado", "A ligação de responsabilidade está ativa.");
}

async function requestPartnerApproval() {
  if (demoMode) return toast("Conta de demonstração", "Crie uma conta para utilizar esta função.");
  if (!ownedPartnerLink || ownedPartnerLink.status !== "accepted" || !ownedPartnerLink.partner_user_id) {
    return toast("Sem parceiro ativo", "Adicione primeiro um parceiro de responsabilidade.");
  }
  const { error } = await supabase.from("lifelock_unlock_requests").insert({
    link_id: ownedPartnerLink.id,
    owner_user_id: user.id,
    partner_user_id: ownedPartnerLink.partner_user_id,
    reason: "Pedido de alteração das regras de proteção"
  });
  if (error) return toast("Não foi possível enviar o pedido", error.message);
  await loadPartnerData();
  render();
  toast("Pedido enviado", "O seu parceiro precisa de aprovar a alteração.");
}

async function respondToPartnerRequest(requestId, status) {
  if (demoMode) return toast("Conta de demonstração", "Crie uma conta para utilizar esta função.");
  const { error } = await supabase.from("lifelock_unlock_requests")
    .update({ status, resolved_at: new Date().toISOString() })
    .eq("id", requestId)
    .eq("status", "pending");
  if (error) return toast("Não foi possível responder", error.message);
  await loadPartnerData();
  render();
  toast(status === "approved" ? "Pedido aprovado" : "Pedido recusado", "A resposta foi sincronizada.");
}

function partnerSection() {
  if (demoMode) return '<section class="panel"><p class="eyebrow">RESPONSABILIDADE PARTILHADA</p><h3>Disponível após criar uma conta.</h3><p class="muted">O modo demonstração guarda os dados apenas neste dispositivo e não liga parceiros.</p></section>';
  const ownerLink = ownedPartnerLink;
  const activeApproval = ownerUnlockRequests.find(request =>
    request.status === "approved" && request.resolved_at &&
    Date.now() - new Date(request.resolved_at).getTime() < 10 * 60 * 1000
  );
  const latestOwnerRequest = ownerUnlockRequests[0];
  return '<section class="panel partner-panel"><p class="eyebrow">RESPONSABILIDADE PARTILHADA</p><h3>Um parceiro para ajudar a manter o compromisso.</h3><p class="muted">Convide alguém de confiança. Essa pessoa poderá aprovar ou recusar pedidos de alteração das regras durante o modo rigoroso.</p>' +
    (partnerDataError ? '<div class="notice" role="status">' + esc(partnerDataError) + '</div>' : '') +
    (ownerLink ? '<div class="partner-link-card"><div><b>' + esc(ownerLink.partner_email) + '</b><small>' + (ownerLink.status === "accepted" ? "Parceiro ligado" : "Convite pendente") + '</small></div>' +
      (ownerLink.status === "pending" ? '<div class="partner-code"><span>' + esc(ownerLink.invite_code) + '</span><button class="btn secondary" id="copy-partner-code">Copiar código</button></div>' : '<span class="status-pill on">LIGADO</span>') +
      '<button class="text-button" id="remove-partner-link">Remover ligação</button></div>' :
      '<form id="partner-invite-form" class="stack-form"><label>E-mail do parceiro<input name="partnerEmail" type="email" placeholder="pessoa@email.com" required></label><button class="btn primary">Criar convite</button></form>') +
    (acceptedPartnerLinks.length ? '<div class="partner-subsection"><b>É parceiro de responsabilidade de outra conta</b><div class="partner-link-card"><span>Ligação ativa</span><span class="status-pill on">LIGADO</span></div></div>' : '') +
    (partnerInvites.length ? '<div class="partner-subsection"><b>Convites recebidos</b>' + partnerInvites.map(invite => '<div class="partner-link-card"><div><b>Convite de responsabilidade</b><small>Enviado por ' + esc(invite.partner_email) + '</small></div><button class="btn secondary" data-accept-invite="' + esc(invite.invite_code) + '">Aceitar</button></div>').join("") + '</div>' : '') +
    '<div class="partner-subsection"><b>Tem um código de convite?</b><form id="partner-claim-form" class="inline-form"><input name="inviteCode" placeholder="Código de convite" maxlength="32" required><button class="btn secondary">Ligar conta</button></form></div>' +
    (partnerPendingRequests.length ? '<div class="partner-subsection"><b>Pedidos à sua espera</b>' + partnerPendingRequests.map(request => '<div class="partner-request"><span><b>Pedido de alteração</b><small>' + new Date(request.created_at).toLocaleString("pt-PT") + '</small></span><div><button class="btn success" data-partner-approve="' + request.id + '">Aprovar</button><button class="btn danger" data-partner-deny="' + request.id + '">Recusar</button></div></div>').join("") + '</div>' : '') +
    (latestOwnerRequest ? '<div class="partner-subsection"><b>Último pedido enviado</b><div class="partner-link-card"><span>' + esc(latestOwnerRequest.reason) + '</span><span class="status-pill ' + (latestOwnerRequest.status === "approved" ? "on" : "") + '">' + (latestOwnerRequest.status === "pending" ? "PENDENTE" : latestOwnerRequest.status === "approved" ? "APROVADO" : "RECUSADO") + '</span></div>' : '') +
    (activeApproval ? '<div class="notice">O parceiro aprovou uma alteração. O modo rigoroso está temporariamente desbloqueado durante 10 minutos.</div>' : '') +
    '<p class="tiny muted">A aprovação é sincronizada online. A ligação não impede que alguém desligue permissões diretamente nas definições do Android ou desinstale a aplicação.</p></section>';
}

async function requestReminderPermission() {
  if (isAndroid) {
    const permission = await LocalNotifications.requestPermissions();
    return permission.display === "granted";
  }
  if ("Notification" in window) return (await Notification.requestPermission()) === "granted";
  return false;
}

async function scheduleTaskReminder(task) {
  if (!task.remind || !task.time || task.date !== today() || task.done) return;
  const [hours, minutes] = task.time.split(":").map(Number);
  const at = new Date();
  at.setHours(hours, minutes, 0, 0);
  if (at <= new Date()) return;
  if (isAndroid) {
    const permission = await LocalNotifications.checkPermissions();
    if (permission.display !== "granted") return;
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.some(n => n.extra?.taskId === task.id)) return;
    await LocalNotifications.schedule({ notifications: [{
      title: "Está na hora: " + task.title,
      body: "Reservou este tempo para si. Comece agora.",
      id: Math.floor(Date.now() % 2147483647),
      schedule: { at },
      extra: { taskId: task.id }
    }] });
  } else if ("Notification" in window && Notification.permission === "granted") {
    setTimeout(() => new Notification("Está na hora: " + task.title, {
      body: "Reservou este tempo para si. Comece agora.",
      icon: "/icon.svg"
    }), at.getTime() - Date.now());
  }
}

async function restoreTaskReminders() {
  for (const task of data.tasks) await scheduleTaskReminder(task);
}

function auth() {
  const signup = authMode === "signup";
  app.innerHTML = '<main class="auth-shell">' +
    '<section class="auth-story"><div class="brand"><span class="brand-mark">L</span><span>LIFELOCK</span></div>' +
    '<div class="story-center">' + mascot("hero") +
    '<p class="eyebrow">RECUPERE O CONTROLO</p><h1>O seu tempo.<br><em>As suas escolhas.</em></h1>' +
    '<p>Menos distração. Mais presença. Um plano simples para proteger o que realmente importa.</p>' +
    '<div class="story-pills"><span>Proteção</span><span>Foco</span><span>Hábitos</span></div></div>' +
    '<p class="fine-print">Gratuito. Privado. Um dia de cada vez.</p></section>' +
    '<section class="auth-panel"><div class="auth-card"><div class="auth-mascot-mobile">' + mascot("medium") + '</div><p class="eyebrow">' + (signup ? "COMECE A SUA MUDANÇA" : "BEM-VINDO DE VOLTA") + '</p>' +
    '<h2>' + (signup ? "Crie a sua conta" : "Entre na sua conta") + '</h2>' +
    '<p class="muted">' + (signup ? "Leva menos de um minuto para começar." : "Continue o seu plano e proteja o seu progresso.") + '</p>' +
    (authMessage ? '<div class="notice">' + esc(authMessage) + '</div>' : '') +
    '<form id="auth-form">' +
    (signup ? '<label>Como devemos chamar-lhe?<input name="name" maxlength="50" placeholder="O seu nome" required></label>' : '') +
    '<label>E-mail<input name="email" type="email" placeholder="voce@email.com" autocomplete="email" required></label>' +
    '<label>Palavra-passe<input name="password" type="password" minlength="8" placeholder="Mínimo de 8 caracteres" autocomplete="' + (signup ? "new-password" : "current-password") + '" required></label>' +
    '<button class="btn primary full" type="submit">' + (signup ? "Criar conta gratuita" : "Entrar") + '</button></form>' +
    '<button class="text-button full-text" id="auth-toggle">' + (signup ? "Já tem uma conta? Entrar" : "Ainda não tem conta? Criar conta") + '</button>' +
    '<button class="text-button full-text muted-link" id="forgot">Esqueci-me da palavra-passe</button>' +
    '<button class="btn secondary full" id="demo-login">Testar o LIFELOCK sem criar conta</button>' +
    '<p class="tiny muted">A demonstração guarda os dados apenas neste dispositivo e não sincroniza com a sua conta.</p>' +
    '<p class="tiny muted">O LIFELOCK não bloqueia chamadas de emergência. As permissões são sempre explicadas e autorizadas por si.</p></div></section></main>';

  document.querySelector("#auth-toggle").addEventListener("click", () => {
    authMode = signup ? "login" : "signup";
    authMessage = "";
    auth();
  });
  document.querySelector("#auth-form").addEventListener("submit", async event => {
    event.preventDefault();
    const authForm = event.currentTarget;
    const form = new FormData(authForm);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    const button = event.currentTarget.querySelector("button[type=submit]");
    button.disabled = true;
    button.textContent = "Aguarde…";
    try {
      const authResult = await passwordAuth(supabase, {
        signup,
        email: email.trim().toLowerCase(),
        password,
        name: String(form.get("name") || "").trim()
      });
      if (authResult.needsEmailConfirmation) {
        authMessage = "A conta foi criada. Confirme o endereço pelo e-mail recebido e depois entre; o LIFELOCK não inicia uma sessão sem a confirmação exigida pelo projeto.";
        auth();
        return;
      }
      demoMode = false;
      localStorage.removeItem("lifelock-demo-mode");
      user = authResult.user;
      await load();
      authMessage = "";
      await refreshNativeStatus();
      await loadPartnerData();
      render();
    } catch (error) {
      const messages = {
        email_not_confirmed: "O acesso desta conta ainda está pendente no Supabase. A configuração Confirm email precisa de ser corrigida no projeto.",
        invalid_credentials: "E-mail ou palavra-passe incorretos.",
        user_already_exists: "Já existe uma conta com este e-mail. Entre na sua conta ou utilize outro endereço.",
        email_exists: "Já existe uma conta com este e-mail. Entre na sua conta ou utilize outro endereço.",
        over_email_send_rate_limit: "Demasiadas tentativas. Tente novamente mais tarde."
      };
      authMessage = messages[error.code] || error.message || "Não foi possível autenticar.";
      const existingNotice = document.querySelector(".auth-card .notice");
      if (existingNotice) existingNotice.textContent = authMessage;
      else {
        const notice = document.createElement("div");
        notice.className = "notice";
        notice.setAttribute("role", "alert");
        notice.textContent = authMessage;
        if (authForm.isConnected) authForm.before(notice);
      }
      const currentButton = document.querySelector('#auth-form button[type="submit"]');
      if (currentButton) {
        currentButton.disabled = false;
        currentButton.textContent = signup ? "Criar conta gratuita" : "Entrar";
      }
    }
  });
  document.querySelector("#demo-login").addEventListener("click", async () => {
    demoMode = true;
    localStorage.setItem("lifelock-demo-mode", "1");
    user = { id: "demo-local", email: "demo@lifelock.local", user_metadata: { full_name: "Demonstração" } };
    await load();
    await refreshNativeStatus();
    await loadPartnerData();
    render();
  });
  document.querySelector("#forgot").addEventListener("click", async () => {
    const email = document.querySelector('[name="email"]')?.value.trim();
    if (!email) return toast("Indique o seu e-mail", "Precisamos do endereço para enviar a recuperação.");
    const result = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
    toast(result.error ? "Não foi possível enviar" : "Pedido enviado", result.error?.message || "Se a conta existir, receberá um link de recuperação.");
  });
}

function renderOnboarding() {
  const stepNames = ["Objetivos", "Rotina", "Permissões"];
  const progress = ((onboardingStep + 1) / 3) * 100;
  let body = "";
  if (onboardingStep === 0) {
    body = '<div class="onboard-visual">' + mascot("medium") + '<div><p class="eyebrow">PASSO 1 DE 3</p><h1>O que quer<br><em>mudar primeiro?</em></h1><p class="muted">Escolha os objetivos que fazem sentido para a sua vida. Pode alterar tudo depois.</p></div></div>' +
      '<div class="goal-grid">' + goals.map((goal, index) => '<label class="goal-option"><input type="checkbox" name="goal" value="' + esc(goal) + '" ' + ((data.goals.length ? data.goals.includes(goal) : index < 3) ? "checked" : "") + '><span class="goal-check">✓</span><span>' + esc(goal) + '</span></label>').join("") + '</div>';
  } else if (onboardingStep === 1) {
    body = '<div class="onboard-visual">' + mascot("medium", "focused") + '<div><p class="eyebrow">PASSO 2 DE 3</p><h1>Vamos proteger<br><em>o seu dia.</em></h1><p class="muted">Defina os horários em que deseja reduzir distrações. O bloqueio pode funcionar durante a noite, estudo ou trabalho.</p></div></div>' +
      '<div class="field-grid">' +
      '<label>Hora de acordar<input name="wake" type="time" value="' + esc(data.settings.wake) + '"></label>' +
      '<label>Hora de dormir<input name="sleep" type="time" value="' + esc(data.settings.sleep) + '"></label>' +
      '<label>Início do período de foco<input name="start" type="time" value="' + esc(data.protection.schedule.start) + '"></label>' +
      '<label>Fim do período de foco<input name="end" type="time" value="' + esc(data.protection.schedule.end) + '"></label></div>' +
      '<div class="days-picker">' + weekdays.map(day => '<label><input type="checkbox" name="day" value="' + day.id + '" ' + (data.protection.schedule.days.includes(day.id) ? "checked" : "") + '><span>' + day.label + '</span></label>').join("") + '</div>' +
      '<label class="switch-row"><span><b>Modo rigoroso</b><small>Evita alterações às regras durante o período definido</small></span><input type="checkbox" name="strict" ' + (data.protection.strictMode ? "checked" : "") + '><i></i></label>' +
      '<label class="switch-row"><span><b>Check-in no primeiro desbloqueio</b><small>Depois da hora de acordar, confirme que já se levantou.</small></span><input type="checkbox" name="wakeCheckin" ' + (data.protection.wakeCheckinEnabled ? "checked" : "") + '><i></i></label>' +
      '<label class="switch-row"><span><b>Exigir fotografia</b><small>Peça uma fotografia de comprovação em vez de confirmação manual.</small></span><input type="checkbox" name="wakePhotoRequired" ' + (data.protection.wakePhotoRequired ? "checked" : "") + '><i></i></label>';
  } else {
    body = '<div class="onboard-visual">' + mascot("medium") + '<div><p class="eyebrow">PASSO 3 DE 3</p><h1>Ative a proteção<br><em>no dispositivo.</em></h1><p class="muted">' + (isAndroid ? "O Android pede autorização explícita para filtrar DNS e identificar aplicações bloqueadas." : isWindows ? "O Windows pedirá autorização de administrador para alterar o DNS e manterá o bloqueador de processos na área de notificação." : isIOS ? "O suporte iOS nativo com Screen Time ainda não está integrado nesta versão." : "Instale a aplicação no dispositivo para ativar as proteções nativas.") + ' Ative apenas o que deseja utilizar.</p></div></div>' +
      (isAndroid ? '<div class="permission-list">' +
        permissionRow("DNS Privado familiar", "Usa o filtro de domínios adultos do Android sem perfil VPN. Ative manualmente family.cloudflare-dns.com.", "DNS", nativeStatus.privateDnsActive) +
        permissionRow("Bloqueio de aplicações", "Serviço de acessibilidade para detetar a aplicação aberta.", "ACCESS", nativeStatus.accessibilityEnabled) +
        permissionRow("Lembretes", "Notificações para os horários das suas atividades.", "NOTIFY", false) +
      '</div>' : isWindows ? '<div class="permission-list">' +
        permissionRow("Filtro DNS familiar", "Altera o DNS da rede para Cloudflare Family; o Windows pedirá autorização de administrador.", "VPN", nativeStatus.vpnRunning) +
        permissionRow("Bloqueio de aplicações", "Monitoriza e encerra processos selecionados durante o horário.", "APP", nativeStatus.accessibilityEnabled) +
        permissionRow("Lembretes", "Notificações para os horários das suas atividades.", "NOTIFY", false) +
      '</div>' : '<div class="notice">' + (isIOS ? "Esta versão iOS não inclui bloqueio nativo. Os controlos Screen Time ainda precisam de uma implementação LIFELOCK e da autorização/entitlement da Apple." : "Está a utilizar a versão web. Para bloqueio nativo, instale o APK Android ou a aplicação LIFELOCK para Windows. O LIFELOCK ainda não tem uma aplicação iOS; os controlos Screen Time exigem uma app nativa aprovada pela Apple.") + '</div>');
  }

  app.innerHTML = '<main class="onboard-shell"><header class="onboard-top"><div class="brand"><span class="brand-mark">L</span><span>LIFELOCK</span></div><span class="step-label">' + stepNames[onboardingStep] + ' · ' + (onboardingStep + 1) + '/3</span></header>' +
    '<section class="onboard-card"><div class="progress-track"><span style="width:' + progress + '%"></span></div>' + body +
    '<div class="onboard-actions">' + (onboardingStep > 0 ? '<button class="btn secondary" id="onboard-back">Voltar</button>' : '<span></span>') +
    '<button class="btn primary" id="onboard-next">' + (onboardingStep === 2 ? "Concluir configuração" : "Continuar") + '</button></div></section>' +
    '<p class="onboard-foot">Pode rever as suas escolhas e permissões a qualquer momento nas definições.</p></main>';

  document.querySelector("#onboard-back")?.addEventListener("click", () => { onboardingStep = Math.max(0, onboardingStep - 1); renderOnboarding(); });
  document.querySelector("#onboard-next").addEventListener("click", async () => {
    if (onboardingStep === 0) {
      data.goals = [...document.querySelectorAll('[name="goal"]:checked')].map(input => input.value);
      if (!data.goals.length) return toast("Escolha pelo menos um objetivo", "Assim podemos preparar um plano inicial.");
      onboardingStep = 1;
      renderOnboarding();
      return;
    }
    if (onboardingStep === 1) {
      data.settings.wake = document.querySelector('[name="wake"]').value || "06:30";
      data.settings.sleep = document.querySelector('[name="sleep"]').value || "22:30";
      data.protection.schedule.start = document.querySelector('[name="start"]').value || "22:00";
      data.protection.schedule.end = document.querySelector('[name="end"]').value || "06:30";
      data.protection.schedule.days = [...document.querySelectorAll('[name="day"]:checked')].map(input => Number(input.value));
      data.protection.strictMode = document.querySelector('[name="strict"]').checked;
      data.protection.wakeCheckinEnabled = document.querySelector('[name="wakeCheckin"]').checked;
      data.protection.wakePhotoRequired = document.querySelector('[name="wakePhotoRequired"]').checked;
      onboardingStep = 2;
      await save();
      await refreshNativeStatus();
      renderOnboarding();
      return;
    }
    data.onboarding = { completed: true, name: user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Utilizador", completedAt: new Date().toISOString() };
    if (!data.tasks.length) {
      const entries = [
        ["Começar o dia com intenção", data.settings.wake, "Rotina"],
        ["Trabalho ou estudo focado", "09:00", "Produtividade"],
        ["Movimentar o corpo", "17:30", "Saúde"],
        ["Leitura ou projeto pessoal", "20:00", "Desenvolvimento"],
        ["Preparar para descansar", data.settings.sleep, "Descanso"]
      ];
      data.tasks = entries.map(item => ({ id: crypto.randomUUID(), title: item[0], time: item[1], category: item[2], date: today(), done: false, remind: true }));
    }
    if (!data.habits.length) data.habits = data.goals.slice(0, 5).map(title => ({ id: crypto.randomUUID(), title, doneDates: [] }));
    await syncNativeRules();
    await save();
    if (isAndroid) { const notificationPermission = await LocalNotifications.checkPermissions(); if (notificationPermission.display === "granted") await restoreTaskReminders(); }
    else if (isWindows && "Notification" in window && Notification.permission === "granted") await restoreTaskReminders();
    await refreshNativeStatus();
    tab = "home";
    render();
    toast("Plano criado", "Agora vamos configurar as proteções do dispositivo.");
  });

  if (onboardingStep === 2 && isAndroid) {
    document.querySelector("#grant-vpn")?.addEventListener("click", requestVpnAndStart);
    document.querySelector("#grant-accessibility")?.addEventListener("click", () => openAndroidSetting("openAccessibilitySettings"));
    document.querySelector("#grant-notifications")?.addEventListener("click", async () => { const granted = await requestReminderPermission(); toast(granted ? "Lembretes ativados" : "Permissão não concedida", granted ? "Os lembretes podem ser programados." : "Ative as notificações nas definições do dispositivo."); });
  } else if (onboardingStep === 2 && isWindows) {
    document.querySelector("#grant-vpn")?.addEventListener("click", requestVpnAndStart);
    document.querySelector("#grant-apps")?.addEventListener("click", enableWindowsAppBlocking);
    document.querySelector("#grant-notifications")?.addEventListener("click", async () => { const granted = await requestReminderPermission(); toast(granted ? "Lembretes ativados" : "Permissão não concedida", granted ? "Os lembretes podem ser programados." : "Ative as notificações do Windows."); });
  }
}

function permissionRow(title, description, kind, granted) {
  const id = (kind === "VPN" || kind === "DNS") ? "grant-vpn" : kind === "ACCESS" ? "grant-accessibility" : kind === "APP" ? "grant-apps" : kind === "USAGE" ? "grant-usage" : "grant-notifications";
  return '<div class="permission-row"><div class="permission-icon">' + (granted ? "✓" : "•") + '</div><div class="permission-copy"><b>' + title + '</b><small>' + description + '</small></div><button class="btn ' + (granted ? "success" : "secondary") + '" id="' + id + '">' + (granted ? "Ativo" : "Configurar") + '</button></div>';
}

function navItem(key, label, symbol) {
  return '<button class="nav-item ' + (tab === key ? "active" : "") + '" data-tab="' + key + '"><span class="nav-symbol">' + symbol + '</span><span>' + label + '</span></button>';
}

function layout(content) {
  const name = profileName();
  if (demoMode) content = '<div class="notice">Modo demonstração: os dados ficam guardados apenas neste dispositivo e não são sincronizados com o Supabase.</div>' + content;
  app.innerHTML = '<div class="app-shell"><aside class="sidebar"><div class="brand"><span class="brand-mark">L</span><span>LIFELOCK</span></div>' +
    '<nav>' + navItem("home", "Início", "⌂") + navItem("protection", "Proteção", "⬡") + navItem("routine", "Rotina", "▦") + navItem("focus", "Foco", "◎") + navItem("progress", "Progresso", "↗") + navItem("settings", "Definições", "⚙") + '</nav>' +
    '<div class="sidebar-bottom"><div class="user-chip">' + mascot("avatar") + '<div><b>' + esc(name) + '</b><small>' + (demoMode ? "Demonstração local" : "Conta gratuita") + '</small></div></div><button class="text-button" id="logout">' + (demoMode ? "Sair da demonstração" : "Terminar sessão") + '</button></div></aside>' +
    '<main class="main-area"><header class="topbar"><div><span class="eyebrow">O SEU DIA, COM INTENÇÃO</span><h2>Olá, ' + esc(name) + '.</h2></div><div class="topbar-right"><span class="date-label">' + new Intl.DateTimeFormat("pt-PT", { weekday: "long", day: "numeric", month: "long" }).format(new Date()) + '</span><span class="online-dot"></span></div></header>' +
    content + '<footer class="app-footer">LIFELOCK · Gratuito · Os seus dados pertencem-lhe</footer></main>' +
    '<nav class="mobile-nav">' + navItem("home", "Início", "⌂") + navItem("protection", "Proteção", "⬡") + navItem("routine", "Rotina", "▦") + navItem("focus", "Foco", "◎") + navItem("settings", "Perfil", "⚙") + '</nav></div>';

  document.querySelectorAll("[data-tab]").forEach(button => button.addEventListener("click", async () => {
    tab = button.dataset.tab;
    if (tab === "settings" || tab === "protection") await loadPartnerData();
    render();
  }));
  document.querySelector("#logout").addEventListener("click", async () => {
    if (demoMode) {
      demoMode = false;
      localStorage.removeItem("lifelock-demo-mode");
      user = null;
      data = fresh();
      authMode = "signup";
      auth();
      return;
    }
    await supabase.auth.signOut();
    user = null;
    data = fresh();
    authMode = "login";
    auth();
  });
}

function tasksToday() {
  return data.tasks.filter(task => task.date === today()).sort((a, b) => (a.time || "").localeCompare(b.time || ""));
}

function habitRow(habit) {
  const done = (habit.doneDates || []).includes(today());
  return '<div class="habit-row"><button class="check ' + (done ? "checked" : "") + '" data-habit="' + habit.id + '">' + (done ? "✓" : "") + '</button><span class="' + (done ? "done-text" : "") + '">' + esc(habit.title) + '</span><small>' + (done ? "Concluído" : "Pendente") + '</small></div>';
}

function home() {
  const tasks = tasksToday();
  const done = tasks.filter(task => task.done).length;
  const habitsDone = data.habits.filter(h => (h.doneDates || []).includes(today())).length;
  const next = tasks.find(task => !task.done);
  const adultActive = isAndroid ? !!nativeStatus.privateDnsActive : !!nativeStatus.vpnRunning;
  const appActive = !!nativeStatus.accessibilityEnabled;
  const statusText = !isNative ? "Na web, o bloqueio entre aplicações não está disponível. Instale o LIFELOCK Android ou Windows; no iOS, os controlos Screen Time ainda não estão integrados nesta versão." : isWindows ? "Versão Windows: o filtro DNS e o bloqueio de processos são controlados pela aplicação de ambiente de trabalho." :
    (adultActive || appActive ? "Proteções nativas detetadas neste dispositivo." : "Conclua as permissões para ativar a proteção.");
  return '<section class="hero-card"><div class="hero-copy"><p class="eyebrow">UM DIA DE CADA VEZ</p><h1>Você não precisa<br><em>voltar aos velhos hábitos.</em></h1><p>O seu progresso começa na próxima escolha. O LIFELOCK ajuda a proteger o seu tempo e manter o foco.</p><button class="btn light" data-tab="protection">Configurar proteção <span>→</span></button></div><div class="hero-mascot">' + mascot("hero") + '<span class="mascot-caption">Estou consigo.</span></div></section>' +
    '<section class="status-strip"><div class="status-indicator ' + ((adultActive || appActive) ? "is-on" : "") + '"></div><div><b>' + ((adultActive || appActive) ? "Proteção em funcionamento" : "Proteção por configurar") + '</b><small>' + esc(statusText) + '</small></div><button class="text-button" data-tab="protection">Ver detalhes →</button></section>' +
    '<section class="stat-grid"><article class="stat-card"><span class="stat-label">TAREFAS DE HOJE</span><b>' + done + '/' + tasks.length + '</b><small>Passos concluídos</small></article><article class="stat-card"><span class="stat-label">HÁBITOS DE HOJE</span><b>' + habitsDone + '/' + data.habits.length + '</b><small>Consistência diária</small></article><article class="stat-card"><span class="stat-label">FOCO ACUMULADO</span><b>' + minutesLabel(data.focusMinutes) + '</b><small>Tempo em sessões concluídas</small></article></section>' +
    '<div class="content-grid"><section class="panel"><div class="panel-head"><div><p class="eyebrow">PRÓXIMO PASSO</p><h3>' + (next ? esc(next.title) : "Escolha uma tarefa importante") + '</h3></div><span class="time-chip">' + (next ? esc(next.time || "Hoje") : "Hoje") + '</span></div><p class="muted">Um compromisso de cada vez. Comece pelo próximo.</p><button class="btn primary" data-tab="routine">Abrir a minha rotina</button></section>' +
    '<section class="panel focus-teaser"><div class="mini-mascot">' + mascot("small", "focused") + '</div><p class="eyebrow">MODO FOCO</p><h3>O que importa merece espaço.</h3><p class="muted">Reserve 25 minutos para uma tarefa sem distrações.</p><button class="btn secondary" data-tab="focus">Iniciar foco</button></section></div>' +
    '<section class="panel habit-panel"><div class="panel-head"><div><p class="eyebrow">PEQUENAS AÇÕES, TODOS OS DIAS</p><h3>Hábitos de hoje</h3></div><button class="text-button" data-tab="routine">Gerir hábitos →</button></div>' +
    (data.habits.length ? data.habits.slice(0, 5).map(habitRow).join("") : '<p class="muted">Adicione hábitos à sua rotina.</p>') + '</section>';
}

function protectionPage() {
  const p = data.protection;
  const days = p.schedule.days || [];
  const partnerApproved = ownerUnlockRequests.some(request => request.status === "approved" && request.resolved_at && Date.now() - new Date(request.resolved_at).getTime() < 10 * 60 * 1000);
  const strictLocked = !!p.strictMode && isScheduleActiveNow(p.schedule) && !partnerApproved;
  const nativeReady = isNative;
  const adultReady = isAndroid ? !!nativeStatus.privateDnsActive : !!nativeStatus.vpnRunning;
  const accessReady = !!nativeStatus.accessibilityEnabled;
  return '<section class="page-intro"><p class="eyebrow">CENTRAL DE SEGURANÇA</p><h1>Proteja o seu ambiente.</h1><p>Ative os filtros, escolha as aplicações e defina os horários em que deseja manter as distrações afastadas.</p></section>' +
    '<section class="protection-overview"><div class="protection-shield">⬡</div><div><b>' + ((adultReady || accessReady) ? "Proteção parcialmente ativa" : "As proteções ainda não estão completas") + '</b><small>O LIFELOCK mostra separadamente o estado de cada permissão.</small></div><span class="status-pill ' + ((adultReady || accessReady) ? "on" : "") + '">' + ((adultReady || accessReady) ? "ATIVO" : "CONFIGURAR") + '</span></section>' +
    '<div class="content-grid protection-grid">' +
    '<section class="panel"><div class="panel-head"><div><p class="eyebrow">CONTEÚDO ADULTO</p><h3>Filtro de sites adultos</h3></div><span class="status-dot ' + (adultReady ? "on" : "") + '"></span></div>' +
    '<p class="muted">' + (isWindows ? "Configura o DNS da rede para Cloudflare Family para bloquear domínios adultos conhecidos. O Windows pedirá autorização de administrador." : isAndroid ? "Usa o DNS Privado familiar do Android, sem perfil VPN do LIFELOCK. Bloqueia domínios adultos conhecidos; não analisa imagens, vídeos ou mensagens." : "A versão web não bloqueia conteúdo fora do navegador.") + '</p>' +
    '<div class="permission-row compact"><div class="permission-copy"><b>' + (adultReady ? (isAndroid ? "DNS Privado familiar ativo" : "Filtro DNS em execução") : (isAndroid ? "DNS Privado não confirmado" : "Filtro DNS desligado")) + '</b><small>' + (adultReady ? (isAndroid ? "Configurado nas definições do Android." : "DNS familiar configurado no Windows.") : (isAndroid ? "Configure family.cloudflare-dns.com nas definições do Android." : "É necessária autorização de administrador do Windows.")) + '</small></div><button class="btn ' + (adultReady ? "secondary" : "primary") + '" id="toggle-adult" ' + (strictLocked ? "disabled" : "") + '>' + (isAndroid ? "Configurar DNS sem VPN" : (adultReady ? "Desativar" : "Ativar filtro")) + '</button></div>' +
    '<p class="tiny muted">Limitação: o DNS Privado filtra domínios adultos conhecidos, não palavras, imagens, vídeos nem mensagens. O utilizador ainda pode alterar as definições de DNS. VPNs, proxies e DoH próprios podem contornar filtros DNS.</p></section>' +
    '<section class="panel"><div class="panel-head"><div><p class="eyebrow">APLICAÇÕES</p><h3>Bloqueio por horário</h3></div><span class="status-dot ' + (accessReady ? "on" : "") + '"></span></div>' +
    '<p class="muted">' + (isWindows ? "Escolha aplicações em execução. Durante o horário definido, o LIFELOCK fecha os processos selecionados periodicamente." : "Escolha as aplicações que deseja bloquear. O serviço de acessibilidade identifica quando uma delas é aberta durante o período definido.") + '</p>' +
    '<label class="switch-row"><span><b>Ativar bloqueio de aplicações</b><small>' + (isWindows ? (accessReady ? "Monitorização de processos ativa." : "Ative o bloqueio e escolha aplicações.") : (accessReady ? "Serviço de acessibilidade ativo." : "Ative o serviço de acessibilidade do LIFELOCK.")) + '</small></span><input id="app-blocking-toggle" type="checkbox" ' + (p.appBlockingEnabled ? "checked" : "") + (strictLocked ? " disabled" : "") + '><i></i></label>' +
    '<div class="button-row"><button class="btn secondary" id="load-apps">Escolher aplicações</button><button class="btn secondary" id="setup-accessibility">' + (isWindows ? (accessReady ? "Ver estado" : "Ativar bloqueio") : (accessReady ? "Ver permissão" : "Ativar acessibilidade")) + '</button></div>' +
    '<div id="installed-apps" class="installed-apps">' + (installedApps.length ? renderInstalledApps() : '<p class="tiny muted">' + (isWindows ? "Abra primeiro as aplicações que deseja selecionar; o Windows apresenta aqui os processos com janela aberta." : "Carregue a lista para selecionar Instagram, TikTok, jogos e outras aplicações.") + '</p>') + '</div></section></div>' +
    (isAndroid ? '<section class="panel"><p class="eyebrow">BARREIRA DE REMOÇÃO</p><h3>Proteção contra desinstalação</h3><p class="muted">Opcional. O Android pedirá ativação explícita do administrador do dispositivo. Com ele ativo, é preciso desativá-lo nas Definições antes de remover o LIFELOCK. Esta barreira não bloqueia as Definições, modo de segurança ou reposição do telefone.</p><label class="switch-row"><span><b>Ativar barreira no Android</b><small>' + (nativeStatus.uninstallProtection ? "Administrador do dispositivo ativo." : "Desativado até autorizar no aviso do Android.") + '</small></span><input id="uninstall-protection-toggle" type="checkbox" ' + (nativeStatus.uninstallProtection ? "checked" : "") + (strictLocked ? " disabled" : "") + '><i></i></label></section>' : '') +
    '<section class="panel"><p class="eyebrow">DESPERTAR COM INTENÇÃO</p><h3>Check-in ao acordar</h3><p class="muted">No primeiro desbloqueio depois da hora de acordar, o LIFELOCK pode pedir uma confirmação ou uma fotografia antes de permitir continuar.</p><label class="switch-row"><span><b>Ativar check-in de despertar</b><small>Usa o serviço de acessibilidade e a hora de acordar definida.</small></span><input id="wake-checkin-toggle" type="checkbox" ' + (p.wakeCheckinEnabled ? "checked" : "") + (strictLocked ? " disabled" : "") + '><i></i></label><label class="switch-row"><span><b>Exigir fotografia</b><small>Abre a câmara do dispositivo; o LIFELOCK não analisa nem valida a imagem.</small></span><input id="wake-photo-toggle" type="checkbox" ' + (p.wakePhotoRequired ? "checked" : "") + (strictLocked ? " disabled" : "") + '><i></i></label></section>' +
    '<section class="panel"><div class="panel-head"><div><p class="eyebrow">HORÁRIOS E DISCIPLINA</p><h3>Quando bloquear?</h3></div><span class="time-chip">' + esc(p.schedule.start) + ' – ' + esc(p.schedule.end) + '</span></div>' +
    '<label class="switch-row"><span><b>Ativar horário de bloqueio</b><small>Quando desligado, o bloqueador de aplicações fica inativo.</small></span><input id="schedule-enabled" type="checkbox" ' + (p.schedule.enabled ? "checked" : "") + (strictLocked ? " disabled" : "") + '><i></i></label>' +
    '<div class="field-grid"><label>Início do bloqueio<input id="schedule-start" type="time" ' + (strictLocked ? "disabled" : "") + ' value="' + esc(p.schedule.start) + '"></label><label>Fim do bloqueio<input id="schedule-end" type="time" ' + (strictLocked ? "disabled" : "") + ' value="' + esc(p.schedule.end) + '"></label></div>' +
    '<div class="days-picker">' + weekdays.map(day => '<label><input type="checkbox" class="schedule-day" ' + (strictLocked ? "disabled" : "") + ' value="' + day.id + '" ' + (days.includes(day.id) ? "checked" : "") + '><span>' + day.label + '</span></label>').join("") + '</div>' +
    '<label class="switch-row"><span><b>Modo rigoroso</b><small>Durante o horário, impede alterações às regras dentro do LIFELOCK.</small></span><input id="strict-toggle" type="checkbox" ' + (p.strictMode ? "checked" : "") + (strictLocked ? " disabled" : "") + '><i></i></label>' +
    '<div class="button-row"><button class="btn primary" id="save-protection" ' + (strictLocked ? "disabled" : "") + '>Guardar regras</button>' + '<button class="btn secondary" id="setup-battery">Otimizar funcionamento</button></div></section>' +
    '<section class="panel"><p class="eyebrow">EXCEÇÕES E LISTA PERSONALIZADA</p><h3>Sites que deseja bloquear</h3><form id="domain-form" class="inline-form"><input name="domain" placeholder="Ex.: exemplo.com" required ' + (strictLocked ? "disabled" : "") + '><button class="btn secondary" ' + (strictLocked ? "disabled" : "") + '>Adicionar</button></form>' +
    '<div class="domain-list">' + (p.customDomains.length ? p.customDomains.map(domain => '<span class="domain-chip">' + esc(domain) + '<button data-remove-domain="' + esc(domain) + '" aria-label="Remover" ' + (strictLocked ? "disabled" : "") + '>×</button></span>').join("") : '<small class="muted">Ainda não adicionou domínios personalizados.</small>') + '</div>' +
    (isAndroid ? '<div class="emergency-note"><b>Exceções essenciais protegidas</b><small>Chamadas telefónicas, SMS, aplicações de emergência e relógio permanecem permitidos pelo bloqueador de aplicações.</small></div>' : isWindows ? '<div class="emergency-note"><b>Windows</b><small>O LIFELOCK fecha os processos selecionados durante o horário definido. Guarde o trabalho antes de ativar o bloqueio.</small></div>' : '<div class="emergency-note"><b>Limites da versão web</b><small>Esta página não bloqueia aplicações nem controla o DNS do dispositivo.</small></div>') + '</section>' +
    (!nativeReady ? '<section class="panel"><p class="eyebrow">CHROME E EDGE</p><h3>Proteção no navegador</h3><p class="muted">A extensão LIFELOCK bloqueia domínios, Shorts, Reels e páginas de pesquisa. O site sozinho não consegue bloquear outros programas.</p><a class="btn primary" href="https://github.com/josimardelima195/lifelock/tree/main/extension" target="_blank" rel="noopener">Instalar extensão LIFELOCK</a><p class="tiny muted">As regras da extensão são configuradas localmente no navegador.</p></section>' : isWindows ? '<div class="notice">No Windows, o filtro DNS altera as definições de rede com autorização de administrador. O bloqueio de aplicações fecha processos selecionados enquanto o LIFELOCK permanece em execução na área de notificação.</div>' : '') +
    (strictLocked ? '<div class="notice">Modo rigoroso ativo: as regras não podem ser alteradas dentro do LIFELOCK até terminar este horário.</div>' + (ownedPartnerLink?.status === "accepted" ? '<button class="btn secondary" id="request-partner-approval">Pedir aprovação ao parceiro</button>' : '') : '') +
    '<div class="notice subtle-notice">' + (isWindows ? "No Windows, o utilizador ou um administrador ainda pode fechar a aplicação ou alterar o DNS nas definições do sistema." : "O LIFELOCK não consegue impedir absolutamente a desinstalação num Android pessoal comum. Para bloqueio administrativo resistente à remoção é necessário configurar o dispositivo como dispositivo gerido, com autorização própria.") + '</div>';
}

function renderInstalledApps() {
  if (!installedApps.length) return '<p class="tiny muted">Nenhuma aplicação disponível.</p>';
  const strictLocked = !!data.protection.strictMode && isScheduleActiveNow(data.protection.schedule);
  return '<div class="app-list">' + installedApps.map(item => '<label class="app-option"><input type="checkbox" data-app-package="' + esc(item.packageName) + '" ' + (data.protection.blockedPackages.includes(item.packageName) ? "checked" : "") + (strictLocked ? " disabled" : "") + '><span class="app-letter">' + esc(item.label.charAt(0).toUpperCase()) + '</span><span>' + esc(item.label) + '<small>' + esc(item.packageName) + '</small></span></label>').join("") + '</div>';
}

function routine() {
  const tasks = tasksToday();
  return '<section class="page-intro"><p class="eyebrow">PLANEAMENTO PESSOAL</p><h1>A sua rotina.</h1><p>Trabalho, estudo, leitura, corrida, descanso e tudo o que é importante.</p></section>' +
    '<div class="content-grid"><section class="panel"><div class="panel-head"><div><p class="eyebrow">AGENDA DE HOJE</p><h3>Atividades</h3></div><span class="time-chip">' + tasks.filter(t => t.done).length + '/' + tasks.length + '</span></div>' +
    (tasks.length ? tasks.map(task => '<div class="task-row"><span class="task-time">' + esc(task.time || "—") + '</span><button class="check ' + (task.done ? "checked" : "") + '" data-task="' + task.id + '">' + (task.done ? "✓" : "") + '</button><div class="task-info"><b class="' + (task.done ? "done-text" : "") + '">' + esc(task.title) + '</b><small>' + esc(task.category || "Pessoal") + '</small></div><button class="icon-button" data-delete="' + task.id + '">×</button></div>').join("") : '<p class="muted">Sem atividades para hoje.</p>') + '</section>' +
    '<section class="panel"><p class="eyebrow">ADICIONAR À ROTINA</p><h3>Nova atividade</h3><form id="task-form" class="stack-form"><label>O que vai fazer?<input name="title" placeholder="Ex.: Estudar inglês" required maxlength="80"></label><div class="field-grid"><label>Horário<input name="time" type="time" value="19:00"></label><label>Categoria<select name="category"><option>Produtividade</option><option>Estudo</option><option>Saúde</option><option>Leitura</option><option>Trabalho</option><option>Descanso</option><option>Espiritualidade</option><option>Pessoal</option></select></label></div><label class="check-line"><input type="checkbox" name="remind" checked> Lembrar-me desta atividade</label><button class="btn primary full">Adicionar atividade</button></form></section></div>' +
    '<section class="panel habit-panel"><div class="panel-head"><div><p class="eyebrow">CONSISTÊNCIA</p><h3>Os seus hábitos</h3></div></div>' +
    data.habits.map(habitRow).join("") +
    '<form id="habit-form" class="inline-form"><input name="title" placeholder="Adicionar um novo hábito…" required maxlength="70"><button class="btn secondary">Adicionar</button></form></section>';
}

function focusPage() {
  return '<section class="page-intro"><p class="eyebrow">CONCENTRAÇÃO SEM PRESSA</p><h1>Proteja o seu foco.</h1><p>Reserve um período para uma tarefa importante.</p></section>' +
    '<section class="focus-card"><div class="focus-mascot">' + mascot("medium", "focused") + '</div><p class="eyebrow">SESSÃO DE CONCENTRAÇÃO</p><div class="focus-clock" id="clock">' + clock(seconds) + '</div><p class="muted" id="focus-status">' + (focusTimer ? "Sessão em andamento" : "Um período de cada vez.") + '</p>' +
    '<div class="focus-presets"><button data-min="15">15 min</button><button class="selected" data-min="25">25 min</button><button data-min="45">45 min</button><button data-min="60">60 min</button></div>' +
    '<div class="focus-actions"><button class="btn primary" id="start-focus">' + (focusTimer ? "Pausar" : "Começar sessão") + '</button><button class="btn secondary" id="reset-focus">Reiniciar</button></div>' +
    '<p class="tiny muted">No Android, as aplicações selecionadas também ficam bloqueadas durante esta sessão quando o bloqueio de aplicações e a acessibilidade estão ativados. Chamadas, SMS e funções essenciais permanecem disponíveis.</p></section>';
}

function progress() {
  const completed = data.habits.filter(h => (h.doneDates || []).includes(today())).length;
  const recovered = estimateRecoveredHours(Number(data.onboarding?.screenHours || 0), 30);
  return '<section class="page-intro"><p class="eyebrow">EVOLUÇÃO, NÃO PERFEIÇÃO</p><h1>O seu progresso.</h1><p>Observe a sua consistência e ajuste o plano quando necessário.</p></section>' +
    '<section class="stat-grid"><article class="stat-card"><span class="stat-label">FOCO ACUMULADO</span><b>' + minutesLabel(data.focusMinutes) + '</b><small>' + data.focusSessions.length + ' sessões concluídas</small></article><article class="stat-card"><span class="stat-label">HÁBITOS DE HOJE</span><b>' + completed + '/' + data.habits.length + '</b><small>Concluídos</small></article><article class="stat-card"><span class="stat-label">TEMPO POTENCIAL / MÊS</span><b>' + recovered + 'h</b><small>Estimativa das respostas iniciais</small></article></section>' +
    '<section class="panel"><p class="eyebrow">COMPROMISSO PESSOAL</p><h3>Um dia de cada vez</h3><p class="muted">Escolha um compromisso realista para a sua rotina.</p><div class="button-row"><button class="btn secondary" data-commit="7">7 dias</button><button class="btn secondary" data-commit="30">30 dias</button><button class="btn secondary" data-commit="90">90 dias</button></div><p class="tiny muted">Compromisso atual: ' + (data.settings.commitment || "Não definido") + ' dias.</p></section>' +
    '<section class="panel"><p class="eyebrow">SESSÕES RECENTES</p><h3>Histórico de foco</h3>' +
    (data.focusSessions.slice(-6).reverse().map(s => '<div class="habit-row"><span>' + new Date(s.date).toLocaleDateString("pt-PT") + '</span><small>' + s.minutes + ' minutos</small></div>').join("") || '<p class="muted">As sessões concluídas aparecerão aqui.</p>') + '</section>';
}

function settingsPage() {
  return '<section class="page-intro"><p class="eyebrow">A SUA CONTA E AS SUAS REGRAS</p><h1>Definições.</h1><p>Altere a sua rotina, notificações e dados da conta.</p></section>' +
    '<section class="panel mascot-preference"><div class="mascot-profile">' + lionMascot("medium") +
      '<div><p class="eyebrow">O SEU COMPANHEIRO</p><h3>O leão LIFELOCK</h3><p class="muted">Um companheiro animado para lembrar o seu compromisso com foco, disciplina e hábitos melhores.</p><span class="mascot-status"><i></i> Sempre ao seu lado</span></div></div></section>' +
    '<section class="panel"><p class="eyebrow">ROTINA BASE</p><div class="field-grid"><label>Hora de acordar<input id="wake-time" type="time" value="' + esc(data.settings.wake) + '"></label><label>Hora de dormir<input id="sleep-time" type="time" value="' + esc(data.settings.sleep) + '"></label></div><button class="btn primary" id="save-settings">Guardar horários</button></section>' +
    '<section class="panel"><p class="eyebrow">LEMBRETES</p><h3>Notificações de atividades</h3><p class="muted">Receba avisos nos horários que definiu para as suas tarefas.</p><button class="btn secondary" id="enable-notifications">Ativar notificações</button></section>' + partnerSection() +
    '<section class="panel"><p class="eyebrow">PRIVACIDADE</p><h3>Os seus dados</h3><p class="muted">' + (demoMode ? "No modo demonstração, os dados ficam apenas neste dispositivo." : "A sua conta sincroniza os seus hábitos e definições com o Supabase. Não guardamos palavras-passe no LIFELOCK.") + '</p><button class="btn secondary" id="export-data">Exportar os meus dados</button></section>' +
    '<section class="panel"><p class="eyebrow">SOBRE A PROTEÇÃO</p><h3>Limites importantes</h3><p class="muted">O filtro DNS bloqueia domínios adultos conhecidos, mas não classifica todos os vídeos ou imagens dentro de redes sociais. No Android, o bloqueio de aplicações depende da acessibilidade; no Windows, fecha os processos selecionados enquanto o LIFELOCK permanece na área de notificação. O utilizador ainda pode desligar permissões, fechar a aplicação ou desinstalá-la.</p></section>';
}
function render() {
  if (!user) return auth();
  if (!data.onboarding?.completed) return renderOnboarding();
  const pages = {
    home,
    protection: protectionPage,
    routine,
    focus: focusPage,
    progress,
    settings: settingsPage
  };
  layout((pages[tab] || home)());
  bind();
}

function bind() {
  document.querySelectorAll("[data-habit]").forEach(button => button.addEventListener("click", async () => {
    const habit = data.habits.find(item => item.id === button.dataset.habit);
    if (!habit) return;
    habit.doneDates = habit.doneDates || [];
    habit.doneDates = habit.doneDates.includes(today()) ? habit.doneDates.filter(day => day !== today()) : habit.doneDates.concat(today());
    await save();
    render();
  }));
  document.querySelectorAll("[data-task]").forEach(button => button.addEventListener("click", async () => {
    const task = data.tasks.find(item => item.id === button.dataset.task);
    if (!task) return;
    task.done = !task.done;
    await save();
    render();
  }));
  document.querySelectorAll("[data-delete]").forEach(button => button.addEventListener("click", async () => {
    data.tasks = data.tasks.filter(task => task.id !== button.dataset.delete);
    await save();
    render();
  }));

  document.querySelector("#task-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const task = {
      id: crypto.randomUUID(),
      title: String(form.get("title")).trim(),
      time: String(form.get("time") || ""),
      category: String(form.get("category") || "Pessoal"),
      date: today(),
      done: false,
      remind: form.has("remind")
    };
    data.tasks.push(task);
    await save();
    if (task.remind) {
      const granted = await requestReminderPermission();
      if (granted) await scheduleTaskReminder(task);
    }
    render();
  });

  document.querySelector("#habit-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const title = String(new FormData(event.currentTarget).get("title")).trim();
    if (!title) return;
    data.habits.push({ id: crypto.randomUUID(), title, doneDates: [] });
    await save();
    render();
  });

  document.querySelectorAll("[data-min]").forEach(button => button.addEventListener("click", () => {
    seconds = Number(button.dataset.min) * 60;
    focusSessionTotalSeconds = seconds;
    if (focusTimer) setNativeFocusMode(true, seconds);
    document.querySelector("#clock").textContent = clock(seconds);
    document.querySelectorAll("[data-min]").forEach(item => item.classList.toggle("selected", item === button));
  }));
  document.querySelector("#start-focus")?.addEventListener("click", async () => {
    if (focusTimer) {
      clearInterval(focusTimer);
      focusTimer = null;
      await setNativeFocusMode(false);
      document.querySelector("#focus-status").textContent = "Sessão pausada";
      document.querySelector("#start-focus").textContent = "Continuar";
      return;
    }
    focusSessionTotalSeconds = seconds;
    await setNativeFocusMode(true, focusSessionTotalSeconds);
    document.querySelector("#start-focus").textContent = "Pausar";
    document.querySelector("#focus-status").textContent = "Concentre-se numa tarefa de cada vez.";
    focusTimer = setInterval(async () => {
      seconds -= 1;
      const clockElement = document.querySelector("#clock");
      if (clockElement) clockElement.textContent = clock(seconds);
      if (seconds <= 0) {
        clearInterval(focusTimer);
        focusTimer = null;
        await setNativeFocusMode(false);
        const selected = Math.max(1, Math.round(focusSessionTotalSeconds / 60));
        data.focusMinutes += selected;
        data.focusSessions.push({ date: new Date().toISOString(), minutes: selected });
        seconds = 1500;
        await save();
        toast("Sessão concluída", "Bom trabalho. Faça uma pausa.");
        render();
      }
    }, 1000);
  });
  document.querySelector("#reset-focus")?.addEventListener("click", async () => {
    clearInterval(focusTimer);
    focusTimer = null;
    await setNativeFocusMode(false);
    seconds = 1500;
    focusSessionTotalSeconds = 1500;
    document.querySelector("#clock").textContent = "25:00";
    document.querySelector("#start-focus").textContent = "Começar sessão";
  });

  document.querySelectorAll("[data-commit]").forEach(button => button.addEventListener("click", async () => {
    data.settings.commitment = Number(button.dataset.commit);
    await save();
    render();
  }));

  document.querySelector("#save-settings")?.addEventListener("click", async () => {
    data.settings.wake = document.querySelector("#wake-time").value;
    data.settings.sleep = document.querySelector("#sleep-time").value;
    await syncNativeRules();
    await save();
    toast("Horários guardados", "A sua rotina base foi atualizada.");
  });

  document.querySelector("#partner-invite-form")?.addEventListener("submit", async event => { event.preventDefault(); await createPartnerInvite(new FormData(event.currentTarget).get("partnerEmail")); });
  document.querySelector("#partner-claim-form")?.addEventListener("submit", async event => { event.preventDefault(); await acceptPartnerInvite(new FormData(event.currentTarget).get("inviteCode")); });
  document.querySelector("#copy-partner-code")?.addEventListener("click", () => { if (ownedPartnerLink?.invite_code) navigator.clipboard?.writeText(ownedPartnerLink.invite_code).then(() => toast("Código copiado", "Envie-o ao seu parceiro.")); });
  document.querySelector("#remove-partner-link")?.addEventListener("click", async () => { if (!ownedPartnerLink) return; const { error } = await supabase.from("lifelock_partner_links").delete().eq("id", ownedPartnerLink.id); if (error) return toast("Não foi possível remover", error.message); await loadPartnerData(); render(); });
  document.querySelectorAll("[data-accept-invite]").forEach(button => button.addEventListener("click", () => acceptPartnerInvite(button.dataset.acceptInvite)));
  document.querySelectorAll("[data-partner-approve]").forEach(button => button.addEventListener("click", () => respondToPartnerRequest(button.dataset.partnerApprove, "approved")));
  document.querySelectorAll("[data-partner-deny]").forEach(button => button.addEventListener("click", () => respondToPartnerRequest(button.dataset.partnerDeny, "denied")));
  document.querySelector("#request-partner-approval")?.addEventListener("click", requestPartnerApproval);

  document.querySelector("#enable-notifications")?.addEventListener("click", async () => {
    try {
      const granted = await requestReminderPermission();
      if (granted) {
        await restoreTaskReminders();
        toast("Notificações ativadas", "Os lembretes pendentes foram programados.");
      } else toast("Permissão não concedida", "Ative as notificações nas definições do dispositivo.");
    } catch (error) { toast("Erro nas notificações", error.message); }
  });

  document.querySelector("#export-data")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "lifelock-dados.json";
    link.click();
    URL.revokeObjectURL(link.href);
  });

  document.querySelector("#toggle-adult")?.addEventListener("click", async () => {
    if (isAndroid) return requestVpnAndStart();
    if (nativeStatus.vpnRunning) return stopAdultFilter();
    await requestVpnAndStart();
  });

  document.querySelector("#app-blocking-toggle")?.addEventListener("change", async event => {
    data.protection.appBlockingEnabled = event.target.checked;
    await syncNativeRules();
    await save();
    if (event.target.checked && !nativeStatus.accessibilityEnabled) {
      toast("Falta uma permissão", "Ative o serviço de acessibilidade para bloquear aplicações.");
    }
    render();
  });

  document.querySelector("#setup-accessibility")?.addEventListener("click", () => isWindows ? enableWindowsAppBlocking() : openAndroidSetting("openAccessibilitySettings"));
  document.querySelector("#uninstall-protection-toggle")?.addEventListener("change", async event => {
    try {
      const result = await NativeProtection.setUninstallProtection({ enabled: event.target.checked });
      await refreshNativeStatus();
      toast(result?.active ? "Barreira ativada" : "Barreira desligada", result?.active ? "Desative o administrador do Android nas Definições antes de remover a aplicação." : "A desinstalação volta a estar disponível.");
    } catch (error) {
      toast("Não foi possível alterar a barreira", error.message || "Tente novamente.");
    }
    render();
  });
  document.querySelector("#setup-battery")?.addEventListener("click", () => openAndroidSetting("openBatterySettings"));

  document.querySelector("#load-apps")?.addEventListener("click", async () => {
    if (!isNative) return toast("Disponível no dispositivo", "A lista de aplicações só pode ser consultada na aplicação instalada.");
    try {
      const result = await NativeProtection.getInstalledApps();
      installedApps = result.apps || [];
      const target = document.querySelector("#installed-apps");
      if (target) target.innerHTML = renderInstalledApps();
    } catch (error) { toast("Não foi possível carregar as aplicações", error.message); }
  });

  document.querySelector("#save-protection")?.addEventListener("click", async () => {
    data.protection.schedule.enabled = document.querySelector("#schedule-enabled").checked;
    data.protection.schedule.start = document.querySelector("#schedule-start").value || "22:00";
    data.protection.schedule.end = document.querySelector("#schedule-end").value || "06:30";
    data.protection.schedule.days = [...document.querySelectorAll(".schedule-day:checked")].map(input => Number(input.value));
    data.protection.strictMode = document.querySelector("#strict-toggle").checked;
    data.protection.wakeCheckinEnabled = document.querySelector("#wake-checkin-toggle").checked;
    data.protection.wakePhotoRequired = document.querySelector("#wake-photo-toggle").checked;
    data.protection.blockedPackages = [...document.querySelectorAll("[data-app-package]:checked")].map(input => input.dataset.appPackage);
    data.protection.allowedPackages = [
      "com.android.phone", "com.android.server.telecom", "com.android.dialer",
      "com.google.android.dialer", "com.android.contacts", "com.android.mms",
      "com.google.android.apps.messaging", "com.android.emergency"
    ];
    await syncNativeRules();
    await save();
    await refreshNativeStatus();
    toast("Regras guardadas", "O bloqueador utilizará os horários e aplicações selecionados.");
    render();
  });

  document.querySelector("#domain-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const domain = normalizeDomain(form.get("domain"));
    if (!domain || !domain.includes(".")) return toast("Domínio inválido", "Introduza um domínio como exemplo.com.");
    if (!data.protection.customDomains.includes(domain)) data.protection.customDomains.push(domain);
    await syncNativeRules();
    await save();
    render();
  });
  document.querySelectorAll("[data-remove-domain]").forEach(button => button.addEventListener("click", async () => {
    data.protection.customDomains = data.protection.customDomains.filter(domain => domain !== button.dataset.removeDomain);
    await syncNativeRules();
    await save();
    render();
  }));
}

async function enterDemoMode() {
  demoMode = true;
  localStorage.setItem("lifelock-demo-mode", "1");
  user = { id: "demo-local", email: "demo@lifelock.local", user_metadata: { full_name: "Demonstração" } };
  await load();
  await refreshNativeStatus();
  await loadPartnerData();
  render();
}

async function initializeApp() {
  let timeoutId;
  try {
    const result = await Promise.race([
      supabase.auth.getSession(),
      new Promise((_, reject) => { timeoutId = setTimeout(() => reject(new Error("A ligação ao serviço de contas está lenta.")), 8000); })
    ]);
    if (result.error) throw result.error;
    user = result.data.session?.user || null;
    if (user) {
      demoMode = false;
      localStorage.removeItem("lifelock-demo-mode");
    } else if (demoMode) {
      user = { id: "demo-local", email: "demo@lifelock.local", user_metadata: { full_name: "Demonstração" } };
    } else {
      auth();
      return;
    }
    await load();
    await refreshNativeStatus();
    try { await loadPartnerData(); }
    catch (error) { console.warn("LIFELOCK partner data:", error.message); }
    render();
  } catch (error) {
    if (demoMode) {
      try { await enterDemoMode(); return; }
      catch (demoError) { console.warn("LIFELOCK demo startup:", demoError); }
    }
    authMode = "login";
    authMessage = "Não foi possível ligar à conta agora. Pode tentar novamente ou experimentar o modo demonstração.";
    auth();
  } finally {
    clearTimeout(timeoutId);
  }
}

initializeApp();
supabase.auth.onAuthStateChange((event, session) => {
  // Do not await Supabase operations inside its auth callback.
  setTimeout(async () => {
  if (event === "SIGNED_IN" && session?.user && (!user || user.id !== session.user.id)) {
    demoMode = false;
    localStorage.removeItem("lifelock-demo-mode");
    user = session.user;
    await load();
    await refreshNativeStatus();
    await loadPartnerData();
    render();
  }
  if (event === "SIGNED_OUT") {
    demoMode = false;
    localStorage.removeItem("lifelock-demo-mode");
    user = null;
    data = fresh();
    authMode = "login";
    auth();
  }
  }, 0);
});
if (isWindows && window.lifelockWindows?.onWakeCheckin) window.lifelockWindows.onWakeCheckin(showWindowsWakeCheckin);

window.addEventListener("focus", async () => {
  if (user && isNative) await refreshNativeStatus();
  if (user && (tab === "protection" || tab === "settings")) await loadPartnerData();
  if (user && (tab === "protection" || tab === "settings")) render();
});
if (!isNative && "serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
