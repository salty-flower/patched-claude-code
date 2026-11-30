// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{wo}from"./chunk-7jrfkzfw.js";import{Ba,Ne}from"./chunk-bqhgd24a.js";import{randomUUID as a}from"crypto";var vii="repl-error-";function iDn(e,{clientsDrawCalls:t,shownOnCall:s,stoppedBy:o,withheldScriptToolUseId:r}){let n=`${vii}${a()}`,i=t&&{visibleToRemoteClients:!0};return[{...Ba({content:[{type:"tool_use",id:n,name:wo,input:{}}],isVirtual:!0}),...i,...s&&{scriptErrorCopy:!0}},{...Ne({content:[{type:"tool_result",tool_use_id:n,content:e,is_error:!0}],toolUseResult:{error:e,...o!==void 0&&{stoppedBy:o},...s&&{shownOnCall:!0}},isVirtual:!0}),turnCompanion:!0,...i,...t&&{remoteToolResult:{kind:"stored",text:e}},...r!==void 0&&{withheldScriptToolUseId:r}}]}
export{vii,iDn};
