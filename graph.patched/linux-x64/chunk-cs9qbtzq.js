// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ge}from"./chunk-kpsx6rkm.js";import{Dqo}from"./chunk-ndqtqahj.js";import{Y_,Zv,v0e,Jwe}from"./chunk-yf1f31ht.js";import{Xf}from"./chunk-h1d9cca0.js";import{s}from"./chunk-xc5r471z.js";import{dme}from"./chunk-5dk2svsa.js";function o(e){return e==="--cloud"||e==="--remote"||e.startsWith("--cloud=")||e.startsWith("--remote=")}function twe(){return Y_(Dqo)!==void 0||Jwe(o)!==-1&&v0e()&&!Zv("-p")&&!Zv("--print")}function SQl(e){return e!=="globalConfig"&&Xf.has(e)&&twe()}var Q_a="--ignore-persisted-trust";function WVs(){return dme(()=>s.CLAUDE_CODE_IGNORE_PERSISTED_TRUST)||process.argv.includes(Q_a)}function yR(){return ge()&&WVs()}function p5e(e){return e!=="globalConfig"&&Xf.has(e)&&(twe()||yR())}function RZ(e){return e!==void 0&&Xf.has(e)&&yR()}
export{twe,SQl,Q_a,WVs,yR,p5e,RZ};
