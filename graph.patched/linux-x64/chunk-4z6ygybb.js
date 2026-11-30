// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Pg}from"./chunk-kpsx6rkm.js";import{oe,PN}from"./chunk-c2vd9y8r.js";import{gs}from"./chunk-v334rs6j.js";var n="Error POSTing to endpoint: MCP server not allowed";function u1l(t){if(!(t instanceof Error))return!1;let e=t.message.trimEnd();if(e===`Streamable HTTP error: ${n}`)return"code"in t&&t.code===403;if(e!==n)return!1;return"status"in t?t.status===403:("telemetryMessage"in t)&&typeof t.telemetryMessage==="string"&&t.telemetryMessage.startsWith("SdkHttpError ")}function oet(){return(Pg()??[]).find((t)=>t.name===gs)}function OJi(){return PN()?oe().mcpEntryRowNotServed:null}function ZUe(t){return OJi()===t}
export{u1l,oet,OJi,ZUe};
