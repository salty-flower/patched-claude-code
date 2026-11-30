// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Mu,cR,I7,bY,u_t,EA,C_}from"./chunk-dak9ecaw.js";import{Cg,ef}from"./chunk-wc713pn5.js";import{dn}from"./chunk-ykmfg9y7.js";var mhn="next";function Ite(t,n,o){let s=!1,r;return n.update(t,(e)=>{if(r=e,e.notified)return e;if(s=!0,o?.skipStampIfRunning&&e.status==="running")return e;return{...e,notified:!0}}),{claimed:s,task:r}}var Pue=new RegExp(`^<${Mu}>\\n<${cR}>([^<]+)</${cR}>`+[I7,bY,u_t].map((t)=>`(?:\\n<${t}>[^<]*</${t}>)?`).join("")+`\\n<${EA}>`),FCo=new RegExp(`${Pue.source}killed</`),g="It is being resumed automatically from its saved transcript, which may lack its last steps. It reports back to you in a notification when it is done, so do not start its task again unless the user asks for that.";function rPl(t){let n=t.indexOf(`</${C_}>`);return n>=0&&t.slice(0,n).endsWith(g)}function ta({taskId:t,toolUseId:n,taskType:o,outputFile:s,status:r,summary:e,summaryLead:T,body:u,trailing:f}){let m=[[cR,t],[I7,n],[bY,o],[u_t,s],[EA,r],[C_,e]],a=`<${Mu}>`;for(let[i,l]of m)if(l)a+=`
${i===C_?T??"":""}<${i}>${l}</${i}>`;let c=(f??"").replaceAll(new RegExp(`<(?=\\s*/\\s*${Mu}\\b)`,"gi"),"&lt;"),d=`${a}${u??""}`,p=ef(Cg.filter((i)=>d.includes(dn(i))),d).trimEnd();return`${a}${p&&`
${p}`}${u??""}
</${Mu}>${c}`}
export{mhn,Ite,Pue,FCo,rPl,ta};
