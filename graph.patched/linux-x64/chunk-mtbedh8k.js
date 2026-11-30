// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function skt(t,r){switch(r){case"bash":return`!${t}`;default:return t}}function IE(t){if(t.startsWith("!"))return"bash";return"prompt"}function MF(t){if(IE(t)==="prompt")return t;return t.slice(1)}function KMn(t){return t==="!"}function hWa({nextValue:t,value:r,cursorOffset:n,mode:o}){let e=IE(t);if(n!==0||e==="prompt"||e===o)return!1;return t.length===r.length+1||r.length===0}
export{skt,IE,MF,KMn,hWa};
