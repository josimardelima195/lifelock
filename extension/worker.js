import {defaults,buildRules} from "./core.js";
let queue=Promise.resolve();
function refresh(){queue=queue.catch(()=>{}).then(async()=>{const s={...defaults,...(await chrome.storage.local.get("settings")).settings};const old=await chrome.declarativeNetRequest.getDynamicRules();await chrome.declarativeNetRequest.updateDynamicRules({removeRuleIds:old.map(r=>r.id),addRules:buildRules(s)});await chrome.action.setBadgeText({text:"ON"});await chrome.storage.local.set({lastError:""});}).catch(async e=>{await chrome.action.setBadgeText({text:"ERR"});await chrome.storage.local.set({lastError:String(e.message||e)});});return queue;}
chrome.runtime.onInstalled.addListener(()=>{chrome.alarms.create("refresh",{periodInMinutes:1});refresh();});
chrome.runtime.onStartup.addListener(()=>{chrome.alarms.create("refresh",{periodInMinutes:1});refresh();});
chrome.alarms.onAlarm.addListener(a=>{if(a.name==="refresh")refresh();});
chrome.storage.onChanged.addListener((c,a)=>{if(a==="local"&&c.settings)refresh();});
chrome.runtime.onMessage.addListener((m,s,r)=>{if(m?.type==="refresh"){refresh().then(()=>r({ok:true}));return true;}});
