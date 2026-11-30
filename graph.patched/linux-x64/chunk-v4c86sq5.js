// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function wwn(e){let n=e.indexOf(":");if(n<=0)return;let i=e.slice(n+1);return i.endsWith("/SKILL.md")&&/^[A-Za-z][A-Za-z0-9+.-]*:./.test(i)?{server:e.slice(0,n),uri:i}:void 0}function gHr(e){return(e.denyMatchNames??[]).filter((n)=>n.includes(":"))}function GGl(e,n){let i;return e.map((r)=>{if(r.loadedFrom!=="mcp")return r;let a=gHr(r);if(a.length===0)return r;i??=new Set([...n.map((t)=>t.name),...e.map((t)=>t.name)]);let s=a.filter((t)=>t!==r.name&&i.has(t)),l=r.reservedLabels??[];if(s.length===l.length&&s.every((t,o)=>t===l[o]))return r;return{...r,reservedLabels:s.length===0?void 0:s}})}var Nn="Skill",A$="skill__",A3n=["Base directory for this skill: ",'This skill is served by MCP server "'],eFs=`${A3n[0]}none given on this line

`;function _Hr(e){return typeof e==="string"&&e.startsWith(eFs)?e.slice(eFs.length):e}function Tmt(e){return A$+e.replaceAll(":","__").replace(/[^a-zA-Z0-9_-]/g,"_")}function zGl(e){let n=[...e.aliases??[],...e.shedAliases??[],...e.unqualifiedName!=null?[e.unqualifiedName]:[],...gHr(e),...e.directoryListingName!==void 0?[e.directoryListingName]:[]];return n.length?n.map(Tmt):void 0}
export{wwn,gHr,GGl,Nn,A$,A3n,eFs,_Hr,Tmt,zGl};
