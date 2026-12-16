// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{K}from"./chunk-81dhvhjc.js";import{gzipSync as r}from"zlib";var i="bot_protected_tengu_sparkling_pike",s=/^[\x20\x22\x23\x25-\x5b\x5d-\x7e]*$/,o=/^\/(?:.*\/)?(?:bash|zsh)$/;function Aya(t){return o.test(t)}function ssd(t,e){let n=`cd ${t} && env ${e}`;return C3r(n)?`cd ${t} && exec env ${e}`:n}function isd(t,e=t,n){if(!C3r(e))return[t];return[n!==void 0&&Aya(n)?n:"/bin/sh","-c",t]}function asd(t){if(!C3r(t))return t;return`/bin/sh -c 'eval "\`printf %s ${r(t).toString("base64")} | /usr/bin/base64 --decode| /usr/bin/gunzip\`"'`}function C3r(t){return!s.test(t)&&K(i,{safe:!0})}
export{Aya,ssd,isd,asd,C3r};
