// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function RUt(t,r){switch(r){case"bash":return`!${t}`;default:return t}}function WA(t){if(t.startsWith("!"))return"bash";return"prompt"}function Jj(t){if(WA(t)==="prompt")return t;return t.slice(1)}function fZn(t){return t==="!"}function MWl({nextValue:t,value:r,cursorOffset:n,mode:o}){let e=WA(t);if(n!==0||e==="prompt"||e===o)return!1;return t.length===r.length+1||r.length===0}
export{RUt,WA,Jj,fZn,MWl};
