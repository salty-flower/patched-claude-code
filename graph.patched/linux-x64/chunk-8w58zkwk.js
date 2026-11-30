// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{d}from"./chunk-8wjf2a0h.js";import{t}from"./chunk-625sh1p3.js";import{sp,zs,Ec,pT}from"./chunk-nqjwzxrr.js";import{JG}from"./chunk-c4hsswx7.js";async function Xcr(r,o){if(!JG())return;try{let e=await zs(r,o);if(!e||!Ec(e)||e.state==="stopped"||pT(e))return;await sp(r,{...e,state:"stopped",updatedAt:new Date().toISOString()},o)}catch(e){t(`stop not recorded on the job's row: ${d(e)}`,{level:"error"})}}
export{Xcr};
