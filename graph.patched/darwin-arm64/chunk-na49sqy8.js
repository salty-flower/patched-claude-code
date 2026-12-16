// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{i}from"./chunk-9yd6jbks.js";import{kO}from"./chunk-p6c67wxy.js";import{gd,Hv,op,eD,Iq,BL}from"./chunk-0tke9r7c.js";import{B6e}from"./chunk-whq6dad7.js";import{Uh}from"./chunk-15kvpkq5.js";import{v5e}from"./chunk-rpx12bx3.js";function Igi(){try{return kO()}catch(e){return i(e),!1}}var n=(e)=>e?.state==="ok"&&(!e.hasSettings||gd()||BL()!==void 0);function xas(){let e=op(),t=n(e),o=e===void 0&&(eD()||!Iq()),s=e?.state==="failed"||e?.state==="stale_cache"||o,r=Hv()===!1||Igi()||t;return B6e()||!(r||s)?"pending":r?"answered":"failed"}function hBn(){try{let e=xas(),t=!Uh(),o=e!=="pending"&&v5e();return t?e:o?"failed":"pending"}catch(e){return i(e),"pending"}}export{Igi,xas,hBn};
