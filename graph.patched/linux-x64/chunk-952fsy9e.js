// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function Sn(r){let n=r/1024;if(n<1)return`${r} bytes`;if(Number(n.toFixed(1))<1024)return`${n.toFixed(1).replace(/\.0$/,"")}KB`;let e=n/1024;if(Number(e.toFixed(1))<1024)return`${e.toFixed(1).replace(/\.0$/,"")}MB`;return`${(e/1024).toFixed(1).replace(/\.0$/,"")}GB`}function hPo(r,n){let e=Sn(n);if(r>=n)return`${e} of ${e}`;if(n<1024)return`${Sn(r)} of ${e}`;let t=e.endsWith("GB")?1073741824:e.endsWith("MB")?1048576:1024;return`${Math.min(Math.floor(r/t*10)/10,parseFloat(e)-0.1).toFixed(1)}${e.slice(-2)} of ${e}`}function Vlc(r){if(r<1000)return`${r} B`;if(r<999500)return`${Math.round(r/1000)} kB`;return`${(r/1e6).toFixed(1).replace(/\.0$/,"")} MB`}
export{Sn,hPo,Vlc};
