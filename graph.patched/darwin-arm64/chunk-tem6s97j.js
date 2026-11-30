// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{vLe}from"./chunk-bhankhfx.js";import{n3s,dje}from"./chunk-zap51za2.js";import{Mgt}from"./chunk-0sar3p2s.js";import{Pfn}from"./chunk-0fhbv2p6.js";function Bii(e){if(!e?.length)return;let o=Object.create(null);for(let r of e){if(!r?.org_max_permission||r.org_max_permission==="allow")continue;let s=dje().safeParse(r.org_max_permission);o[r.name]=s.success?s.data:"blocked"}return Object.keys(o).length>0?o:void 0}function lon(e,o){let r=vLe({readFrom:o??e.readFrom}),s=r===void 0?{scope:"dynamic"}:{scope:"project",readFrom:r},n;if(e.type==="http"||e.type==="sse"){let{tools:t,...c}=e,a=n3s(c),i=Bii(t);n={...a,...i&&{toolPermissions:i},...s}}else n={...e,...s};if(p(e))delete n.displayName;return Pfn(e,Mgt(e,n))}function dGa(e,o){let r=lon(e,o);if(!p(e))return r;let{scope:s,displayName:n}=e,t=r;if(t.scope=s,typeof n==="string")t.displayName=n;return t}function p(e){let o="scope"in e?e.scope:void 0;return o!==void 0&&o!=="dynamic"&&o!=="claudeai"}
export{Bii,lon,dGa};
