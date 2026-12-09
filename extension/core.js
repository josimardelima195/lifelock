export const defaults={adult:true,shorts:true,reels:true,instagramSearch:false,imageSearch:false,channels:false,domains:"",focusSites:"instagram.com\ntiktok.com\nfacebook.com\nyoutube.com",scheduled:false,start:"22:00",end:"06:30",focusUntil:0,message:"Este momento é para o que realmente importa."};
export function normalizeDomains(value){return [...new Set(String(value||"").split(/[\s,;]+/).map(v=>{try{return new URL(v.includes("://")?v:"https://"+v).hostname.toLowerCase().replace(/\.$/,"");}catch{return "";}}).filter(d=>/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/.test(d)&&d!=="lifelock-a37c.vercel.app"))].slice(0,500);}
export function scheduleActive(s,now=new Date()){if(!s.scheduled)return false;const m=x=>{const [h,v]=String(x).split(":").map(Number);return h*60+v;};const a=m(s.start),b=m(s.end),n=now.getHours()*60+now.getMinutes();return a===b||(a<b?n>=a&&n<b:n>=a||n<b);}
export function buildRules(s,now=new Date()){const r=[];const add=c=>r.push({id:r.length+1,priority:1,action:{type:"redirect",redirect:{extensionPath:"/blocked.html"}},condition:{...c,resourceTypes:["main_frame"]}});const domain=d=>add({urlFilter:"||"+d+"^"});const regex=regexFilter=>add({regexFilter});
if(s.adult)["pornhub.com","xvideos.com","xnxx.com","xhamster.com","redtube.com","youporn.com","rule34.xxx","nhentai.net"].forEach(domain);
normalizeDomains(s.domains).forEach(domain);if(scheduleActive(s,now)||Number(s.focusUntil)>now.getTime())normalizeDomains(s.focusSites).forEach(domain);
if(s.shorts)regex("^https?://([a-z0-9-]+\\.)?youtube\\.com/shorts([/?#]|$)");
if(s.reels){regex("^https?://([a-z0-9-]+\\.)?instagram\\.com/reels?([/?#]|$)");regex("^https?://([a-z0-9-]+\\.)?facebook\\.com/reels?([/?#]|$)");}
if(s.instagramSearch)regex("^https?://([a-z0-9-]+\\.)?instagram\\.com/explore([/?#]|$)");
if(s.channels)regex("^https?://web\\.whatsapp\\.com/channels?([/?#]|$)");
if(s.imageSearch){regex("^https?://([a-z0-9-]+\\.)?google\\.com/(search|images)[^#]*[?&](tbm=isch|tbm=vid|udm=2|udm=7)(&|$)");regex("^https?://([a-z0-9-]+\\.)?bing\\.com/(images|videos)([/?#]|$)");}return r;}
