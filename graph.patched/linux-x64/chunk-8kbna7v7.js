// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{he}from"./chunk-gfea5xef.js";import{gzipSync as r}from"zlib";var i="bot_protected_tengu_sparkling_pike",s=/^[\x20\x22\x23\x25-\x5b\x5d-\x7e]*$/,o=/^\/(?:.*\/)?(?:bash|zsh)$/;function qEi(t){return o.test(t)}function qel(t,e){let n=`cd ${t} && env ${e}`;return $do(n)?`cd ${t} && exec env ${e}`:n}function Yel(t,e=t,n){if(!$do(e))return[t];return[n!==void 0&&qEi(n)?n:"/bin/sh","-c",t]}function Xel(t){if(!$do(t))return t;return`/bin/sh -c 'eval "\`printf %s ${r(t).toString("base64")} | /usr/bin/base64 --decode| /usr/bin/gunzip\`"'`}function $do(t){return!s.test(t)&&he(i,{safe:!0})}
export{qEi,qel,Yel,Xel,$do};
