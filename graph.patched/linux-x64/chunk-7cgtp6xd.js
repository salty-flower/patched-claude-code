// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var t=/^[a-zA-Z0-9_-]+$/;function wx(s){return s!==""&&t.test(s)}function gu(s){if(!s.startsWith("session_"))return s;return"cse_"+s.slice(8)}function Nn(s){return s.replace(/^(?:session|cse)_/,"")}function Goe(s){return(s.startsWith("session_")||s.startsWith("cse_"))&&wx(s)&&Nn(s)!==""}
export{wx,gu,Nn,Goe};
