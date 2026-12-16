// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Hf,E8n}from"./chunk-9vf5ftvd.js";import{D}from"./chunk-pr6csj8w.js";import{sep as c}from"path";var dkl=new Set([".git","hooks",".husky",".githooks","node_modules",".vscode",".idea","head","config","objects","refs",".claude","skills","commands","agents",".cargo",".devcontainer",".yarn",".mvn",".claude-science"]),Ikr=/[\u200c-\u200f\u202a-\u202e\u206a-\u206f\ufeff]/,e$e=new RegExp(Ikr,"g");function Ki(e){return a(e,!0)}function nbt(e){return a(e,!1)}function a(e,r){let t=e.toLowerCase().replace(/\u0131/g,"i").replace(/\u017f/g,"s"),n=t.replace(e$e,""),s=r?E8n(n):n;return Hf(s,". ")||t}function Pkr(e){return!1}function kNt(e,r,t){let n=e.slice(r.length).split(c),s=n.length-1;for(let o=0;o<n.length;o++){let i=Ki(D(n,o));if(dkl.has(i)||Pkr(i))return!0;if(o===s&&t?.has(i))return!0}return!1}
export{dkl,Ikr,e$e,Ki,nbt,Pkr,kNt};
