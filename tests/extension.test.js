import test from "node:test";
import assert from "node:assert/strict";
import {defaults,normalizeDomains,scheduleActive,buildRules,blockedSearchTerm} from "../extension/core.js";

test("normalização",()=>assert.deepEqual(normalizeDomains("https://example.com/path EXAMPLE.com lifelock-a37c.vercel.app"),["example.com"]));
test("horário noturno",()=>{const s={...defaults,scheduled:true};assert.ok(scheduleActive(s,new Date(2026,11,9,2,0)));assert.equal(scheduleActive(s,new Date(2026,11,9,12,0)),false);});
test("foco expira",()=>{const n=new Date(2026,11,9,12);const s={...defaults,adult:false,shorts:false,reels:false,focusSites:"example.org",focusUntil:n.getTime()+60000};assert.equal(buildRules(s,n)[0].condition.urlFilter,"||example.org^");assert.equal(buildRules(s,new Date(n.getTime()+120000)).length,0);});
test("regex e IDs",()=>{const r=buildRules({...defaults,imageSearch:true,instagramSearch:true,channels:true});assert.equal(new Set(r.map(x=>x.id)).size,r.length);for(const x of r)if(x.condition.regexFilter)new RegExp(x.condition.regexFilter);});
test("pausa pesquisas adultas com termos configuráveis e acentos",()=>{assert.equal(blockedSearchTerm("https://www.google.com/search?q=conte%C3%BAdo+adulto",defaults.adultKeywords),"conteúdo adulto");assert.equal(blockedSearchTerm("https://www.bing.com/search?q=GOSTOSA",defaults.adultKeywords),"gostosa");});
test("não filtra termos fora de uma busca suportada",()=>{assert.equal(blockedSearchTerm("https://example.org/?q=porn",defaults.adultKeywords),"");assert.equal(blockedSearchTerm("https://www.google.com/search?q=biologia",defaults.adultKeywords),"");});
test("não confunde domínios parecidos com motores de pesquisa",()=>assert.equal(blockedSearchTerm("https://google.com.attacker.example/search?q=porn",defaults.adultKeywords),""));
