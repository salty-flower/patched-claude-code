// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Rf,H3n}from"./chunk-s91452mx.js";import{H}from"./chunk-z0nc8eya.js";import{sep as c}from"path";var NSl=new Set([".git","hooks",".husky",".githooks","node_modules",".vscode",".idea","head","config","objects","refs",".claude","skills","commands","agents",".cargo",".devcontainer",".yarn",".mvn",".claude-science"]),Sbr=/[\u200c-\u200f\u202a-\u202e\u206a-\u206f\ufeff]/,$$e=new RegExp(Sbr,"g");function Ki(e){return a(e,!0)}function Lwt(e){return a(e,!1)}function a(e,r){let t=e.toLowerCase().replace(/\u0131/g,"i").replace(/\u017f/g,"s"),n=t.replace($$e,""),s=r?H3n(n):n;return Rf(s,". ")||t}function wbr(e){return!1}function XHt(e,r,t){let n=e.slice(r.length).split(c),s=n.length-1;for(let o=0;o<n.length;o++){let i=Ki(H(n,o));if(NSl.has(i)||wbr(i))return!0;if(o===s&&t?.has(i))return!0}return!1}
export{NSl,Sbr,$$e,Ki,Lwt,wbr,XHt};
