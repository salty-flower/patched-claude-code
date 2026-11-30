// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ot,kl,Fn}from"./chunk-kpsx6rkm.js";import{ms}from"./chunk-wkjwe08f.js";import{It,bn,dr,oR,Yt}from"./chunk-6bm6jz2w.js";import{JR,HC}from"./chunk-bqhgd24a.js";import{vto}from"./chunk-w5mr0pse.js";import{randomUUID as o}from"crypto";var t="You can continue now. Continue the task you were working on when the usage limit was reached; do not repeat work that is already complete.";function k4a(e){return e===t}function phe(){return It()&&bn()?.billingType!=="usage_based"&&ms()&&kl()&&!Fn()&&!Yt()}function EBt(e){return phe()&&JR(e)&&e.rateLimitType==="five_hour"}var i=["five_hour","seven_day","seven_day_overage_included","seven_day_opus","seven_day_sonnet"];function Lur(e){return phe()&&JR(e)&&e.rateLimitType!==void 0&&i.includes(e.rateLimitType)}function A8e(){return vto(dr(),oR())}function C8e(){HC({agentId:ot(),mode:"prompt",priority:"later",value:t,uuid:o(),origin:{kind:"auto-continuation"},isMeta:!0,skipSlashCommands:!0})}
export{k4a,phe,EBt,Lur,A8e,C8e};
