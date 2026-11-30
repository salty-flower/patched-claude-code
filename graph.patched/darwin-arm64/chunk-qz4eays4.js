// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function qwn(e){let n=e.indexOf(":");if(n<=0)return;let i=e.slice(n+1);return i.endsWith("/SKILL.md")&&/^[A-Za-z][A-Za-z0-9+.-]*:./.test(i)?{server:e.slice(0,n),uri:i}:void 0}function dNo(e){return(e.denyMatchNames??[]).filter((n)=>n.includes(":"))}function r6l(e,n){let i;return e.map((r)=>{if(r.loadedFrom!=="mcp")return r;let a=dNo(r);if(a.length===0)return r;i??=new Set([...n.map((t)=>t.name),...e.map((t)=>t.name)]);let s=a.filter((t)=>t!==r.name&&i.has(t)),l=r.reservedLabels??[];if(s.length===l.length&&s.every((t,o)=>t===l[o]))return r;return{...r,reservedLabels:s.length===0?void 0:s}})}var Nn="Skill",x$="skill__",p9n=["Base directory for this skill: ",'This skill is served by MCP server "'],E$s=`${p9n[0]}none given on this line

`;function cNo(e){return typeof e==="string"&&e.startsWith(E$s)?e.slice(E$s.length):e}function Gmt(e){return x$+e.replaceAll(":","__").replace(/[^a-zA-Z0-9_-]/g,"_")}function s6l(e){let n=[...e.aliases??[],...e.shedAliases??[],...e.unqualifiedName!=null?[e.unqualifiedName]:[],...dNo(e),...e.directoryListingName!==void 0?[e.directoryListingName]:[]];return n.length?n.map(Gmt):void 0}
export{qwn,dNo,r6l,Nn,x$,p9n,E$s,cNo,Gmt,s6l};
