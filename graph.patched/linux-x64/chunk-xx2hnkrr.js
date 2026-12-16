// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function n2n(e){let t=e.indexOf(":");if(t<=0)return;let d=e.slice(t+1);return d.endsWith("/SKILL.md")&&/^[A-Za-z][A-Za-z0-9+.-]*:./.test(d)?{server:e.slice(0,t),uri:d}:void 0}function Jko(e){return(e.denyMatchNames??[]).filter((t)=>t.includes(":"))}function P6d(e,t){let d;return e.map((n)=>{if(n.loadedFrom!=="mcp")return n;let i=Jko(n);if(i.length===0)return n;d??=new Set([...t.map((r)=>r.name),...e.map((r)=>r.name)]);let a=i.filter((r)=>r!==n.name&&d.has(r)),s=n.reservedLabels??[];if(a.length===s.length&&a.every((r,o)=>r===s[o]))return n;return{...n,reservedLabels:a.length===0?void 0:a}})}
export{n2n,Jko,P6d};
