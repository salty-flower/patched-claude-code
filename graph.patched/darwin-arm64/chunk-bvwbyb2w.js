// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function Tkt(t,r){switch(r){case"bash":return`!${t}`;default:return t}}function ME(t){if(t.startsWith("!"))return"bash";return"prompt"}function NF(t){if(ME(t)==="prompt")return t;return t.slice(1)}function bHn(t){return t==="!"}function lGa({nextValue:t,value:r,cursorOffset:n,mode:o}){let e=ME(t);if(n!==0||e==="prompt"||e===o)return!1;return t.length===r.length+1||r.length===0}
export{Tkt,ME,NF,bHn,lGa};
