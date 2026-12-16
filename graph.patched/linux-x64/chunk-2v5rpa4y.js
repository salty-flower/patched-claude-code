// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{V}from"./chunk-81xagee8.js";import{gzipSync as r}from"zlib";var i="bot_protected_tengu_sparkling_pike",s=/^[\x20\x22\x23\x25-\x5b\x5d-\x7e]*$/,o=/^\/(?:.*\/)?(?:bash|zsh)$/;function qha(t){return o.test(t)}function nnd(t,e){let n=`cd ${t} && env ${e}`;return VKr(n)?`cd ${t} && exec env ${e}`:n}function ond(t,e=t,n){if(!VKr(e))return[t];return[n!==void 0&&qha(n)?n:"/bin/sh","-c",t]}function rnd(t){if(!VKr(t))return t;return`/bin/sh -c 'eval "\`printf %s ${r(t).toString("base64")} | /usr/bin/base64 --decode| /usr/bin/gunzip\`"'`}function VKr(t){return!s.test(t)&&V(i,{safe:!0})}
export{qha,nnd,ond,rnd,VKr};
