// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
var $yt=String.raw`\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-[^}]*)?\}`;function ble(e){return new RegExp($yt).test(e)}function oHt(e){let n=[],r=0;for(let t of e.matchAll(new RegExp($yt,"g")))n.push(e.slice(r,t.index)),r=t.index+t[0].length;return n.push(e.slice(r)),n}function $Zn(e){return e.replace(new RegExp($yt,"g"),(n)=>"x".repeat(n.length))}function Uyt(e){return e.replace(new RegExp($yt,"g"),(n,r)=>`\${${r}}`)}
export{$yt,ble,oHt,$Zn,Uyt};
