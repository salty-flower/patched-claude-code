// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ge}from"./chunk-bhankhfx.js";import{jqr}from"./chunk-yx5fsaa9.js";import{J_,Zv,DLe,ube}from"./chunk-f3zd3dk2.js";import{Jf}from"./chunk-0m2ek6rp.js";import{s}from"./chunk-e49737k9.js";import{Cme}from"./chunk-cv8wwj4e.js";function o(e){return e==="--cloud"||e==="--remote"||e.startsWith("--cloud=")||e.startsWith("--remote=")}function hwe(){return J_(jqr)!==void 0||ube(o)!==-1&&DLe()&&!Zv("-p")&&!Zv("--print")}function xed(e){return e!=="globalConfig"&&Jf.has(e)&&hwe()}var GSa="--ignore-persisted-trust";function pqs(){return Cme(()=>s.CLAUDE_CODE_IGNORE_PERSISTED_TRUST)||process.argv.includes(GSa)}function kR(){return ge()&&pqs()}function C3e(e){return e!=="globalConfig"&&Jf.has(e)&&(hwe()||kR())}function UZ(e){return e!==void 0&&Jf.has(e)&&kR()}
export{hwe,xed,GSa,pqs,kR,C3e,UZ};
