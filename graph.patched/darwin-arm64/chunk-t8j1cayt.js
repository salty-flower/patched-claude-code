// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{me}from"./chunk-qqdsv32d.js";import{gzipSync as r}from"zlib";var i="bot_protected_tengu_sparkling_pike",s=/^[\x20\x22\x23\x25-\x5b\x5d-\x7e]*$/,o=/^\/(?:.*\/)?(?:bash|zsh)$/;function YTi(t){return o.test(t)}function aol(t,e){let n=`cd ${t} && env ${e}`;return Ycr(n)?`cd ${t} && exec env ${e}`:n}function lol(t,e=t,n){if(!Ycr(e))return[t];return[n!==void 0&&YTi(n)?n:"/bin/sh","-c",t]}function dol(t){if(!Ycr(t))return t;return`/bin/sh -c 'eval "\`printf %s ${r(t).toString("base64")} | /usr/bin/base64 --decode| /usr/bin/gunzip\`"'`}function Ycr(t){return!s.test(t)&&me(i,{safe:!0})}
export{YTi,aol,lol,dol,Ycr};
