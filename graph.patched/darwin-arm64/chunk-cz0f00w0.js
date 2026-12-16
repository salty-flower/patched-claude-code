// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ml,$e}from"./chunk-872997pb.js";import{yr}from"./chunk-6d9md7at.js";import{randomUUID as a}from"crypto";var DQi="repl-error-";function yeo(e,{clientsDrawCalls:t,shownOnCall:s,stoppedBy:o,withheldScriptToolUseId:r}){let n=`${DQi}${a()}`,i=t&&{visibleToRemoteClients:!0};return[{...ml({content:[{type:"tool_use",id:n,name:yr,input:{}}],isVirtual:!0}),...i,...s&&{scriptErrorCopy:!0}},{...$e({content:[{type:"tool_result",tool_use_id:n,content:e,is_error:!0}],toolUseResult:{error:e,...o!==void 0&&{stoppedBy:o},...s&&{shownOnCall:!0}},isVirtual:!0}),turnCompanion:!0,...i,...t&&{remoteToolResult:{kind:"stored",text:e}},...r!==void 0&&{withheldScriptToolUseId:r}}]}
export{DQi,yeo};
