// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function Pre(t){if(!t.startsWith("cse_"))return t;return"session_"+t.slice(4)}var n=/^(?:session|cse)_[A-Za-z0-9_]+$/;function fbe(t){if(n.test(t))return t;if(t.includes("/")&&!/\s/.test(t)){for(let s of t.split(/[/?#]/))if(n.test(s))return s}return null}
export{Pre,fbe};
