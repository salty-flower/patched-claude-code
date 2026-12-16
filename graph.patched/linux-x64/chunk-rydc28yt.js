// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Yie}from"./chunk-g0dnqzs4.js";var I1o=`(async () => {'use strict';
`,Nna=`
})()`;function L$r(r){return`${I1o}${r}${Nna}`}function M1o(r){t(),Function(`async function _check() {'use strict';
${r}
}`)}function H$r(r,e){t();let{parse:n}=((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-1mbc3a3h.js");return n(r,{sourceType:"script",...e})}function t(){if(Yie())throw Error("Claude Code tried to parse a workflow script in a session where scripts must not be parsed. This is a bug in Claude Code, not a fault in the script.")}
export{I1o,Nna,L$r,M1o,H$r};
