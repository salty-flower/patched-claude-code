// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function sP(e){return e.replace(/^.*[\\/]/,"").replace(/\.exe$/i,"")}function Wsr(e){for(let n of[sP(e),e]){if(n.includes("zsh"))return"zsh";if(n.includes("bash"))return"bash"}return}
export{sP,Wsr};
