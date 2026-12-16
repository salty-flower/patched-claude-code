// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Sd,zl}from"./chunk-ssj82m44.js";import{J}from"./chunk-09r5vyfa.js";import{Ph}from"./chunk-9fdfdass.js";import{X2e,fit,nxo,bve}from"./chunk-36kt7d82.js";import{QFe}from"./chunk-644hw00f.js";function zmo(o,e,t,r){let n=typeof t.tool==="string"?{...t,tool:Ph(t.tool)}:t,i=Sd(o)?X2e:fit,l=(s,m,a)=>m instanceof nxo?[s].flat(1/0).some((d)=>bve(d,m.fields,a,i)):i(s,m,a);return[o.matcherFor(e)].flat(1/0).some((s)=>bve(s,n,r,l))}function Ai(o,e,t){let r=e&&QFe(o);return(t??J().loadedModules).some((n)=>n.hooks(o)&&zl(n)&&(e===void 0||zmo(n,o,e,r)))}
export{zmo,Ai};
