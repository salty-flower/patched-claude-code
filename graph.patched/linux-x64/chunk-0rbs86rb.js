// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Pbs}from"./chunk-v1kyay09.js";import{d}from"./chunk-dw4qt6hy.js";import{t}from"./chunk-6h7haswc.js";import{am,Ii,Nu,JA}from"./chunk-y32mf5k1.js";import{qY}from"./chunk-hrv5j06z.js";async function BZt(r,o){if(!qY()&&!await Pbs(r))return;try{let e=await Ii(r,o);if(!e||!Nu(e)||e.state==="stopped"||JA(e))return;await am(r,{...e,state:"stopped",updatedAt:new Date().toISOString()},o)}catch(e){t(`stop not recorded on the job's row: ${d(e)}`,{level:"error"})}}
export{BZt};
