let s={shorts:true,reels:true,adult:true,adultKeywords:""},last="";
chrome.storage.local.get("settings").then(x=>{s={...s,...x.settings};check();});
chrome.storage.onChanged.addListener((c,a)=>{if(a==="local"&&c.settings){s={shorts:true,reels:true,adult:true,adultKeywords:"",...c.settings.newValue};last="";check();}});
function check(){if(location.href===last)return;last=location.href;const h=location.hostname,p=location.pathname,q=new URLSearchParams(location.search),is=d=>h===d||h.endsWith("."+d);
const query=q.get("q")||q.get("query")||q.get("text")||q.get("p")||"";
const normalize=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase();
const searchHost=/(^|\.)(google|bing)\.[a-z]{2,3}(?:\.[a-z]{2})?$/.test(h)||is("duckduckgo.com")||is("search.yahoo.com");
const blockedTerm=s.adult&&searchHost&&String(s.adultKeywords||"").split(/[\n,;]+/).map(x=>x.trim()).filter(Boolean).find(term=>normalize(query).includes(normalize(term)));
if(blockedTerm||(s.shorts&&is("youtube.com")&&/^\/shorts(?:\/|$)/.test(p))||(s.reels&&(is("instagram.com")||is("facebook.com"))&&/^\/reels?(?:\/|$)/.test(p))||(s.instagramSearch&&is("instagram.com")&&/^\/explore(?:\/|$)/.test(p))||(s.channels&&h==="web.whatsapp.com"&&/^\/channels?(?:\/|$)/.test(p))||(s.imageSearch&&((is("google.com")&&(["isch","vid"].includes(q.get("tbm"))||["2","7"].includes(q.get("udm"))))||(is("bing.com")&&/^\/(images|videos)(?:\/|$)/.test(p)))))location.replace(chrome.runtime.getURL("blocked.html"));}
setInterval(check,500);window.addEventListener("popstate",check);
