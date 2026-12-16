// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var t=/^[a-zA-Z0-9_-]+$/;function AH(s){return s!==""&&t.test(s)}function yu(s){if(!s.startsWith("session_"))return s;return"cse_"+s.slice(8)}function Nn(s){return s.replace(/^(?:session|cse)_/,"")}function Joe(s){return(s.startsWith("session_")||s.startsWith("cse_"))&&AH(s)&&Nn(s)!==""}
export{AH,yu,Nn,Joe};
