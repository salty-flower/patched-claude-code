// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{c3}from"./chunk-b1veg6gh.js";import{I9}from"./chunk-9zjcfq69.js";import{dQn}from"./chunk-vmea3pdz.js";var DMs='A message from this project\u2019s coordinator session \u2014 a Claude session working for the members of this project. Inside, <cited author="user"> entries are messages from members of this project, copied by the server, and name is that member\u2019s own display name; <cited author="coordinator"> entries and the note are the coordinator session\u2019s words, not a member\u2019s.',a=(e,...n)=>`(?: (?:${e})="[^"<>\\n]*"${n.map((t)=>`| ${t}`).join("")})*`,d=a("from|session|current-time|reason|id|sent-for|sent-for-name"),u=a("id|author|name|author-id|session|at|where|thread|in_reply_to|writer|edited_at|truncated|attachments",'attached_by="server"'),s="(?: {2}| {4})",c="<note>",E="</note>|</note></relay>",h=new RegExp(`^(?:<relay${d}>|</relay>|${s}(?:<cited${u}>|</cited>|${c}|${E}))$`),LFl=new RegExp(`^${s}${c}$`),NFl=new RegExp(`^${s}(?:${E})$`),l=/ ([a-z][a-z0-9_-]*)="/g;function g(e){let n=new Set;for(let[,t]of e.matchAll(l)){if(n.has(t))return!1;n.add(t)}return!0}var _=/[\p{Cc}\u2028\u2029]/u;function m(e){let n="";for(let t of e){let o=t==="<"||t===">"?t:c3.get(t);n+=o==="<"?"&lt;":o===">"?"&gt;":t}return n}function o9i(e,n){return e.split(`
`).map((t)=>n&&h.test(t)&&g(t)&&!p(t)&&!_.test(t)?t:m(t)).join(`
`)}function p(e){for(let n of e)if(c3.has(n))return!0;return!1}function f(e,n){return`<${dQn}>
${I9(dQn,o9i(e,n))}
</${dQn}>`}var R='A message from this project\u2019s coordinator session \u2014 a Claude session working for your user. Inside, <cited author="user"> entries are your user\u2019s own messages copied by the server; <cited author="coordinator"> entries and the note are the coordinator session\u2019s words, not your user\u2019s.',A=[DMs,R].map((e)=>`${e}

<${dQn}>
`),r=`
</${dQn}>`;function r9i(e,n){let t=A.find((i)=>e.startsWith(i)&&e.endsWith(r)&&e.length>=i.length+r.length),o=t===void 0?e:e.slice(t.length,e.length-r.length);return`${DMs}

${f(o,n?.serverEnvelope===!0)}`}function LPr(e){return r9i(e.join(`

`),{serverEnvelope:e.length<=1})}
export{DMs,LFl,NFl,o9i,r9i,LPr};
