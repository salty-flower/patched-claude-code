// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{w}from"./chunk-0sar3p2s.js";import{yt}from"./chunk-8k72f2yb.js";import{Yoe}from"./chunk-bvxf13mq.js";function njt(){return w("tengu_toasty_phoenix",!1)}function VTi(){return Yoe("remoteMessageReceipts").find(({source:e,value:t})=>e!=="flagSettings"||t==="off")}function C_o(){return VTi()?.value??"on"}function A_o(){return!yt()&&C_o()!=="off"}function R_o(){return njt()&&A_o()}
export{njt,VTi,C_o,A_o,R_o};
