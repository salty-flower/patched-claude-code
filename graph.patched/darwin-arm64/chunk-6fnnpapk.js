// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function Q$t(t,r){switch(r){case"bash":return`!${t}`;default:return t}}function zT(t){if(t.startsWith("!"))return"bash";return"prompt"}function nj(t){if(zT(t)==="prompt")return t;return t.slice(1)}function aeo(t){return t==="!"}function A6l({nextValue:t,value:r,cursorOffset:n,mode:o}){let e=zT(t);if(n!==0||e==="prompt"||e===o)return!1;return t.length===r.length+1||r.length===0}
export{Q$t,zT,nj,aeo,A6l};
