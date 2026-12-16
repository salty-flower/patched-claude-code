// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function P1r(e){let n=e.indexOf(`
`),t=(n===-1?e:e.slice(0,n)).trim();if(!t.startsWith("#")||t.startsWith("#!"))return;if(n!==-1&&i(e.slice(n+1)))return;let r=t.replace(/^#+\s*/,"");if(!r||s(r))return;return r}function i(e){for(let n of e.split(`
`)){let t=n.trim();if(t==="")continue;if(t.startsWith("#"))continue;return!0}return!1}function s(e){for(let n=0;n<e.length;n++){let t=e.charCodeAt(n);if(t<32||t>=127&&t<=159)return!0}return!1}
export{P1r};
