// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{d}from"./chunk-kn4g4q73.js";import{t}from"./chunk-7f9wwz2z.js";import{ap,Vs,Tc,mT}from"./chunk-asy4ynqg.js";import{iG}from"./chunk-6abw7xbz.js";async function Huo(r,o){if(!iG())return;try{let e=await Vs(r,o);if(!e||!Tc(e)||e.state==="stopped"||mT(e))return;await ap(r,{...e,state:"stopped",updatedAt:new Date().toISOString()},o)}catch(e){t(`stop not recorded on the job's row: ${d(e)}`,{level:"error"})}}
export{Huo};
