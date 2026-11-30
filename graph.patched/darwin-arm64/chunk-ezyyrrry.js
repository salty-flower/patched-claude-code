// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ygt,r7l}from"./chunk-2zpkqm46.js";import{re}from"./chunk-j80pkvtw.js";import{jIe}from"./chunk-qncxj2f3.js";import{Qt,wye}from"./chunk-4zkk7tk7.js";import{me}from"./chunk-qqdsv32d.js";import{E}from"./chunk-vp0h7dqq.js";var t="tengu_glowing_nygaard";function kP(){if(re().readOthersWriting=!0,Ygt()!==void 0&&me(t,{safe:!0}))r7l()}function OUe(e){let r=Qt(e);return r?.mode==="owner"&&!r.isSharedLive&&!wye(r)}function _Mo(e,r,n){return jIe(n,e,r)&&re().readOthersWriting!==!0}function yMo(e,r,n){if(!OUe(e)&&!_Mo(e,r,n))kP()}function A$l(e){return E(e)&&Object.values(e).some((r)=>E(r)&&(r.foreign===!0||Array.isArray(r.pulled)&&r.pulled.length>0))}
export{kP,OUe,_Mo,yMo,A$l};
