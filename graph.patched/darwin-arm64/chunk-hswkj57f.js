// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function Txt(f){let t=Math.min(f.length,-f.byteOffset&3),o=new Int32Array(f.buffer,f.length-t<4?0:f.byteOffset+t,f.length-t>>2),r=0;for(let n=0;n<o.length;){let l=Math.min(o.length,n+127),e=0;for(;n<l;n++){let a=o[n]^168430090,x=(a&2139062143)+2139062143|0|a;e+=~x>>>7&16843009}r+=(e&255)+(e>>8&255)+(e>>16&255)+(e>>24)}for(let n=0;n<t;n++)r+=f[n]===10?1:0;for(let n=t+o.length*4;n<f.length;n++)r+=f[n]===10?1:0;return r}
export{Txt};
