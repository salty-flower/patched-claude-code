// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{w}from"./chunk-6bm6jz2w.js";import{yt}from"./chunk-tf0snzjn.js";import{Fre}from"./chunk-xygbzv11.js";function Cjt(){return w("tengu_toasty_phoenix",!1)}function zEi(){return Fre("remoteMessageReceipts").find(({source:e,value:t})=>e!=="flagSettings"||t==="off")}function Hgr(){return zEi()?.value??"on"}function Ngr(){return!yt()&&Hgr()!=="off"}function Fgr(){return Cjt()&&Ngr()}
export{Cjt,zEi,Hgr,Ngr,Fgr};
