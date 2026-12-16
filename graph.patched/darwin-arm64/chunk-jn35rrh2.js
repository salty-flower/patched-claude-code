// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{aae}from"./chunk-e9ddgeja.js";var LWo=`(async () => {'use strict';
`,Era=`
})()`;function Y$r(r){return`${LWo}${r}${Era}`}function MWo(r){t(),Function(`async function _check() {'use strict';
${r}
}`)}function X$r(r,e){t();let{parse:n}=((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-1mbc3a3h.js");return n(r,{sourceType:"script",...e})}function t(){if(aae())throw Error("Claude Code tried to parse a workflow script in a session where scripts must not be parsed. This is a bug in Claude Code, not a fault in the script.")}
export{LWo,Era,Y$r,MWo,X$r};
