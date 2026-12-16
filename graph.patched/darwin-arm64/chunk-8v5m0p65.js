// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{J8}from"./chunk-9vf5ftvd.js";import{cb}from"./chunk-9kekh9m1.js";import{_Te}from"./chunk-5qjezaxv.js";import{Q$t,zT}from"./chunk-6fnnpapk.js";import{K}from"./chunk-81dhvhjc.js";var p="bot_protected_tengu_merry_rainbow";function mZt(){return K(p,{safe:!0})}function jJi(t,r){let e=Q$t(t,r);return r==="prompt"&&zT(e)==="bash"&&mZt()?` ${e}`:e}function K$o(t){return!_Te(cb(t).text,null)||!mZt()}function b6l(t){return K$o(t)?t:` ${t}`}function J$t(t){let r=o(t);return/^\s/.test(r)&&r.trimStart().startsWith("/")&&mZt()}function o(t){return cb(t.replace(J8,"")).text}function n(t){return o(t).trim().toLowerCase()}function k6l(t,r){let e=n(r);return t?.find((i)=>n(i.label)===e)}
export{mZt,jJi,K$o,b6l,J$t,k6l};
