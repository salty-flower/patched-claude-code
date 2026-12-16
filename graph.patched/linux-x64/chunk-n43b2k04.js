// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{i}from"./chunk-j9mjsar2.js";import{yO}from"./chunk-rj7j1d01.js";import{hd,TC,tp,QL,E5,ND}from"./chunk-e87mrgwm.js";import{I2e}from"./chunk-qzxj00db.js";import{Fh}from"./chunk-p8x1typf.js";import{_Ye}from"./chunk-7p96149m.js";function Jmi(){try{return yO()}catch(e){return i(e),!1}}var n=(e)=>e?.state==="ok"&&(!e.hasSettings||hd()||ND()!==void 0);function _is(){let e=tp(),t=n(e),o=e===void 0&&(QL()||!E5()),s=e?.state==="failed"||e?.state==="stale_cache"||o,r=TC()===!1||Jmi()||t;return I2e()||!(r||s)?"pending":r?"answered":"failed"}function PBn(){try{let e=_is(),t=!Fh(),o=e!=="pending"&&_Ye();return t?e:o?"failed":"pending"}catch(e){return i(e),"pending"}}export{Jmi,_is,PBn};
