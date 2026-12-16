// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{wd,Vl}from"./chunk-tagf28nt.js";import{J}from"./chunk-84rxvz0x.js";import{Ph}from"./chunk-n1nfzdb5.js";import{dze,vit,sxo,MEe}from"./chunk-9frc3h1r.js";import{p1e}from"./chunk-5k0bdsyv.js";function qho(o,e,t,r){let n=typeof t.tool==="string"?{...t,tool:Ph(t.tool)}:t,i=wd(o)?dze:vit,l=(s,m,a)=>m instanceof sxo?[s].flat(1/0).some((d)=>MEe(d,m.fields,a,i)):i(s,m,a);return[o.matcherFor(e)].flat(1/0).some((s)=>MEe(s,n,r,l))}function Ri(o,e,t){let r=e&&p1e(o);return(t??J().loadedModules).some((n)=>n.hooks(o)&&Vl(n)&&(e===void 0||qho(n,o,e,r)))}
export{qho,Ri};
