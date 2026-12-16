// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ee}from"./chunk-fq96j556.js";import{Qn}from"./chunk-d69ae81m.js";import{Pne,I4t,Ege}from"./chunk-74vkzgeg.js";function E5l(e,r,o){Qn().bundledWorkflows.push({source:"built-in",...r,script:e,...o})}function QWo(){if(Pne())return[];let e=Qn().bundledWorkflows,r=Ee()?e.filter((o)=>o.offeredToTenants):e;if(I4t())return r.filter((o)=>!Ege(o.name));return r}
export{E5l,QWo};
