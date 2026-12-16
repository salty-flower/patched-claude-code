// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{S}from"./chunk-v1kyay09.js";import{pt}from"./chunk-j9mjsar2.js";import{Aoe}from"./chunk-qzxj00db.js";function OBe(){return S("tengu_toasty_phoenix",!1)}function ida(){return Aoe("remoteMessageReceipts").find(({source:e,value:t})=>e!=="flagSettings"||t==="off")}function JGo(){return ida()?.value??"on"}function ooo(){return!pt()&&JGo()!=="off"}function QGo(){return OBe()&&ooo()}
export{OBe,ida,JGo,ooo,QGo};
