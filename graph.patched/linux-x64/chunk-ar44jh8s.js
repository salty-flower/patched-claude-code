// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function yPn(e){let r=e.match(/^https?:\/\/[^/]+\/[^/]+\/[^/]+\/pull\/(\d+)\/?(?:[?#].*)?$/i);if(r?.[1])return{number:parseInt(r[1],10),forge:"github"};let t=e.match(/^https?:\/\/[^/]+\/[^?#]+\/-\/merge_requests\/(\d+)\/?(?:[?#].*)?$/i);if(t?.[1])return{number:parseInt(t[1],10),forge:"gitlab"};let n=e.match(/^#(\d+)$/);if(n?.[1])return{number:parseInt(n[1],10),forge:null};return null}
export{yPn};
