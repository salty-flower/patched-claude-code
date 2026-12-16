// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function dDe(n){if(typeof n!=="object"||n===null)return!1;if(Object.prototype.toString.call(n)==="[object DOMException]")return!1;if(n instanceof Error&&(n.name==="AbortError"||n.name==="TimeoutError"||n.message.startsWith("SSE error: ")||n.message.startsWith("Streamable HTTP error: ")))return!1;return"code"in n&&typeof n.code==="number"&&"message"in n&&typeof n.message==="string"}function x2o(n){if(Ifa(n))return!1;return n===-32603||n===-32700||n>=-32099&&n<=-32000}function Ifa(n){return n===-32021||n===-32003}
export{dDe,x2o,Ifa};
