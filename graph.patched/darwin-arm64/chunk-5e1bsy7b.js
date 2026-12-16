// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{t}from"./chunk-nr4akrds.js";import{KB}from"./chunk-ycv0bcaz.js";function Lm(e,o,u={},d="debug"){let n=KB(),i=e===void 0||n?"[remote-tools]":`[remote-tools call=${e}]`,r=Object.entries(u).flatMap(([l,g])=>g===void 0||n&&/_(call|id)$/.test(l)?[]:[`${l}=${g}`]).join(" ");t(r===""?`${i} ${o}`:`${i} ${o} ${r}`,{level:d})}function yGo(e){return e==="outcome_of"?"verbose":"debug"}
export{Lm,yGo};
