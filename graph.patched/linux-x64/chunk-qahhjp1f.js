// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{r5}from"./chunk-ahbn20h1.js";import{EY}from"./chunk-ykmfg9y7.js";import{EJn}from"./chunk-dak9ecaw.js";var mIs='A message from this project\u2019s coordinator session \u2014 a Claude session working for the members of this project. Inside, <cited author="user"> entries are messages from members of this project, copied by the server, and name is that member\u2019s own display name; <cited author="coordinator"> entries and the note are the coordinator session\u2019s words, not a member\u2019s.',a=(e,...n)=>`(?: (?:${e})="[^"<>\\n]*"${n.map((t)=>`| ${t}`).join("")})*`,d=a("from|session|current-time|reason|id|sent-for|sent-for-name"),u=a("id|author|name|author-id|session|at|where|thread|in_reply_to|writer|edited_at|truncated|attachments",'attached_by="server"'),s="(?: {2}| {4})",c="<note>",E="</note>|</note></relay>",h=new RegExp(`^(?:<relay${d}>|</relay>|${s}(?:<cited${u}>|</cited>|${c}|${E}))$`),EHl=new RegExp(`^${s}${c}$`),vHl=new RegExp(`^${s}(?:${E})$`),l=/ ([a-z][a-z0-9_-]*)="/g;function g(e){let n=new Set;for(let[,t]of e.matchAll(l)){if(n.has(t))return!1;n.add(t)}return!0}var _=/[\p{Cc}\u2028\u2029]/u;function m(e){let n="";for(let t of e){let o=t==="<"||t===">"?t:r5.get(t);n+=o==="<"?"&lt;":o===">"?"&gt;":t}return n}function m5i(e,n){return e.split(`
`).map((t)=>n&&h.test(t)&&g(t)&&!p(t)&&!_.test(t)?t:m(t)).join(`
`)}function p(e){for(let n of e)if(r5.has(n))return!0;return!1}function f(e,n){return`<${EJn}>
${EY(EJn,m5i(e,n))}
</${EJn}>`}var R='A message from this project\u2019s coordinator session \u2014 a Claude session working for your user. Inside, <cited author="user"> entries are your user\u2019s own messages copied by the server; <cited author="coordinator"> entries and the note are the coordinator session\u2019s words, not your user\u2019s.',A=[mIs,R].map((e)=>`${e}

<${EJn}>
`),r=`
</${EJn}>`;function h5i(e,n){let t=A.find((i)=>e.startsWith(i)&&e.endsWith(r)&&e.length>=i.length+r.length),o=t===void 0?e:e.slice(t.length,e.length-r.length);return`${mIs}

${f(o,n?.serverEnvelope===!0)}`}function xPo(e){return h5i(e.join(`

`),{serverEnvelope:e.length<=1})}
export{mIs,EHl,vHl,m5i,h5i,xPo};
