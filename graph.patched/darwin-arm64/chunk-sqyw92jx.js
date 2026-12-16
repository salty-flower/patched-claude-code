// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{rAs}from"./chunk-zcwbv349.js";import{d}from"./chunk-gxs6n6hw.js";import{t}from"./chunk-nr4akrds.js";import{lm,Li,$u,tv}from"./chunk-106fc3jm.js";import{s9}from"./chunk-m31z57xb.js";async function Sen(r,o){if(!s9()&&!await rAs(r))return;try{let e=await Li(r,o);if(!e||!$u(e)||e.state==="stopped"||tv(e))return;await lm(r,{...e,state:"stopped",updatedAt:new Date().toISOString()},o)}catch(e){t(`stop not recorded on the job's row: ${d(e)}`,{level:"error"})}}
export{Sen};
