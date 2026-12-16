// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d,k}from"./chunk-gxs6n6hw.js";import{t}from"./chunk-nr4akrds.js";function c(){return ((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-sqbp9pap.js")}async function Lc(e,i){let o=await c().lock(e,i);return Object.assign(o,{[Symbol.asyncDispose]:o})}function avs(e,i){let o=c().lockSync(e,i);return Object.assign(o,{[Symbol.dispose]:o})}function lvs(e,i){return c().check(e,i)}async function mm(e,i){if(!e)return;try{await e()}catch(o){let n;try{let r=k(o);n=r==="ERELEASED"||r==="ENOTACQUIRED"?`lock was no longer held at release (${r}); the locked section may have run without exclusivity`:`lock directory could not be removed and is left to go stale: ${d(o)}`}catch{n="lock release rejected with a value that cannot be described"}t(`${i}: ${n}`,{level:"warn"})}}
export{Lc,avs,lvs,mm};
