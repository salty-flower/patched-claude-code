// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{pl,$e}from"./chunk-e7v5b1rc.js";import{yr}from"./chunk-7b5y0mpm.js";import{randomUUID as a}from"crypto";var oJi="repl-error-";function IZn(e,{clientsDrawCalls:t,shownOnCall:s,stoppedBy:o,withheldScriptToolUseId:r}){let n=`${oJi}${a()}`,i=t&&{visibleToRemoteClients:!0};return[{...pl({content:[{type:"tool_use",id:n,name:yr,input:{}}],isVirtual:!0}),...i,...s&&{scriptErrorCopy:!0}},{...$e({content:[{type:"tool_result",tool_use_id:n,content:e,is_error:!0}],toolUseResult:{error:e,...o!==void 0&&{stoppedBy:o},...s&&{shownOnCall:!0}},isVirtual:!0}),turnCompanion:!0,...i,...t&&{remoteToolResult:{kind:"stored",text:e}},...r!==void 0&&{withheldScriptToolUseId:r}}]}
export{oJi,IZn};
