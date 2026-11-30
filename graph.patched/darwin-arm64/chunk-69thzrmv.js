// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{d,b}from"./chunk-kn4g4q73.js";import{t}from"./chunk-7f9wwz2z.js";function c(){return ((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-yr2b0cfz.js")}async function tc(e,i){let o=await c().lock(e,i);return Object.assign(o,{[Symbol.asyncDispose]:o})}function A6r(e,i){let o=c().lockSync(e,i);return Object.assign(o,{[Symbol.dispose]:o})}function rtd(e,i){return c().check(e,i)}async function mh(e,i){if(!e)return;try{await e()}catch(o){let n;try{let r=b(o);n=r==="ERELEASED"||r==="ENOTACQUIRED"?`lock was no longer held at release (${r}); the locked section may have run without exclusivity`:`lock directory could not be removed and is left to go stale: ${d(o)}`}catch{n="lock release rejected with a value that cannot be described"}t(`${i}: ${n}`,{level:"warn"})}}
export{tc,A6r,rtd,mh};
