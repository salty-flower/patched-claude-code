// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{S}from"./chunk-zcwbv349.js";import{pt}from"./chunk-9yd6jbks.js";import{Ooe}from"./chunk-whq6dad7.js";function GUe(){return S("tengu_toasty_phoenix",!1)}function Ica(){return Ooe("remoteMessageReceipts").find(({source:e,value:t})=>e!=="flagSettings"||t==="off")}function jGo(){return Ica()?.value??"on"}function Foo(){return!pt()&&jGo()!=="off"}function GGo(){return GUe()&&Foo()}
export{GUe,Ica,jGo,Foo,GGo};
