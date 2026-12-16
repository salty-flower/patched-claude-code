// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{XSn,hn}from"./chunk-2g5mx34m.js";import{Tm,nu}from"./chunk-kd1t12ra.js";import{ep,$T,B2,_j,w7e,AA,t_}from"./chunk-jaxrbt15.js";var U$n="next";function Gse(t,n,o){let s=!1,r;return n.update(t,(e)=>{if(r=e,e.notified)return e;if(s=!0,o?.skipStampIfRunning&&e.status==="running")return e;return{...e,notified:!0}}),{claimed:s,task:r}}var Lhe=new RegExp(`^<${ep}>\\n<${$T}>([^<]+)</${$T}>`+[B2,_j,w7e].map((t)=>`(?:\\n<${t}>[^<]*</${t}>)?`).join("")+`\\n<${AA}>`),g="It is being resumed automatically from its saved transcript, which may lack its last steps. It reports back to you in a notification when it is done, so do not start its task again unless the user asks for that.";function eMd(t){let n=t.indexOf(`</${t_}>`);return n>=0&&t.slice(0,n).endsWith(g)}function na({taskId:t,toolUseId:n,taskType:o,outputFile:s,status:r,summary:e,summaryLead:l,body:u,trailing:f}){let m=[[$T,t],[B2,n],[_j,o],[w7e,s],[AA,r],[t_,e]],a=`<${ep}>`;for(let[i,T]of m)if(T)a+=`
${i===t_?l??"":""}<${i}>${T}</${i}>`;let c=(f??"").replaceAll(new RegExp(`<(?=${XSn(ep,!0)}\\b)`,"gi"),"&lt;"),d=`${a}${u??""}`,p=nu(Tm.filter((i)=>d.includes(hn(i))),d).trimEnd();return`${a}${p&&`
${p}`}${u??""}
</${ep}>${c}`}
export{U$n,Gse,Lhe,eMd,na};
