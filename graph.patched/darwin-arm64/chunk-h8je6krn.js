// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{vwn,mn}from"./chunk-3r469671.js";import{Rm,ou}from"./chunk-mt4e5ppy.js";import{np,BC,K6,kW,IYe,RT,o_}from"./chunk-4crffn9k.js";var M$n="next";function Yse(t,n,o){let s=!1,r;return n.update(t,(e)=>{if(r=e,e.notified)return e;if(s=!0,o?.skipStampIfRunning&&e.status==="running")return e;return{...e,notified:!0}}),{claimed:s,task:r}}var zhe=new RegExp(`^<${np}>\\n<${BC}>([^<]+)</${BC}>`+[K6,kW,IYe].map((t)=>`(?:\\n<${t}>[^<]*</${t}>)?`).join("")+`\\n<${RT}>`),g="It is being resumed automatically from its saved transcript, which may lack its last steps. It reports back to you in a notification when it is done, so do not start its task again unless the user asks for that.";function zMd(t){let n=t.indexOf(`</${o_}>`);return n>=0&&t.slice(0,n).endsWith(g)}function oa({taskId:t,toolUseId:n,taskType:o,outputFile:s,status:r,summary:e,summaryLead:l,body:u,trailing:f}){let m=[[BC,t],[K6,n],[kW,o],[IYe,s],[RT,r],[o_,e]],a=`<${np}>`;for(let[i,T]of m)if(T)a+=`
${i===o_?l??"":""}<${i}>${T}</${i}>`;let c=(f??"").replaceAll(new RegExp(`<(?=${vwn(np,!0)}\\b)`,"gi"),"&lt;"),d=`${a}${u??""}`,p=ou(Rm.filter((i)=>d.includes(mn(i))),d).trimEnd();return`${a}${p&&`
${p}`}${u??""}
</${np}>${c}`}
export{M$n,Yse,zhe,zMd,oa};
