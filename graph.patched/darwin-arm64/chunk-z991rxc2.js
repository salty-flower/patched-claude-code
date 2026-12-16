// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function ek(t){if(typeof t==="string")return t;let r=t.at(-1);return r?.type==="text"?r.text:null}function xC(t){let r=t.startsWith("/")?t.slice(1):t,n=r.search(/\s/);if(n===-1)return{name:r,args:""};return{name:r.slice(0,n),args:r.slice(n+1).trim()}}function Mg(t){if(typeof t==="string")return t.trim().startsWith("/");if(!Array.isArray(t))return!1;let r=t.at(-1);return r?.type==="text"&&typeof r.text==="string"&&r.text.trim().startsWith("/")}function m8e(t){return/^[a-zA-Z0-9_][a-zA-Z0-9:_-]*$/.test(t)}function BKt(t){let r=Mg(t)?ek(t):null;return r!==null&&(!r.startsWith("/")||!m8e(xC(r).name))}
export{ek,xC,Mg,m8e,BKt};
