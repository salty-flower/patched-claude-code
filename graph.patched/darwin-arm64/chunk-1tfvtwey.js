// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Hu,pR,W7,O9,O_t,EC,x_}from"./chunk-vmea3pdz.js";import{Og,nf}from"./chunk-f28efyd1.js";import{dn}from"./chunk-9zjcfq69.js";var Jhn="next";function Gte(t,n,o){let s=!1,r;return n.update(t,(e)=>{if(r=e,e.notified)return e;if(s=!0,o?.skipStampIfRunning&&e.status==="running")return e;return{...e,notified:!0}}),{claimed:s,task:r}}var Kue=new RegExp(`^<${Hu}>\\n<${pR}>([^<]+)</${pR}>`+[W7,O9,O_t].map((t)=>`(?:\\n<${t}>[^<]*</${t}>)?`).join("")+`\\n<${EC}>`),nxr=new RegExp(`${Kue.source}killed</`),g="It is being resumed automatically from its saved transcript, which may lack its last steps. It reports back to you in a notification when it is done, so do not start its task again unless the user asks for that.";function PIl(t){let n=t.indexOf(`</${x_}>`);return n>=0&&t.slice(0,n).endsWith(g)}function ta({taskId:t,toolUseId:n,taskType:o,outputFile:s,status:r,summary:e,summaryLead:T,body:u,trailing:f}){let m=[[pR,t],[W7,n],[O9,o],[O_t,s],[EC,r],[x_,e]],a=`<${Hu}>`;for(let[i,l]of m)if(l)a+=`
${i===x_?T??"":""}<${i}>${l}</${i}>`;let c=(f??"").replaceAll(new RegExp(`<(?=\\s*/\\s*${Hu}\\b)`,"gi"),"&lt;"),d=`${a}${u??""}`,p=nf(Og.filter((i)=>d.includes(dn(i))),d).trimEnd();return`${a}${p&&`
${p}`}${u??""}
</${Hu}>${c}`}
export{Jhn,Gte,Kue,nxr,PIl,ta};
