// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{deflateSync as u}from"zlib";var i=1e4,l=(()=>{let f=new Uint32Array(256);for(let n=0;n<256;n++){let r=n;for(let e=0;e<8;e++)r=r&1?3988292384^r>>>1:r>>>1;f[n]=r>>>0}return f})();function B(f){let n=4294967295;for(let r of f)n=l[(n^r)&255]^n>>>8;return(n^4294967295)>>>0}function s(f,n){let r=Buffer.alloc(8);r.writeUInt32BE(n.length,0),r.write(f,4,"ascii");let e=Buffer.concat([r.subarray(4),n]),o=Buffer.alloc(4);return o.writeUInt32BE(B(e),0),Buffer.concat([r.subarray(0,4),e,o])}var b=Buffer.from([137,80,78,71,13,10,26,10]);function aQt(f,n,r){let e=Buffer.from(f,"base64"),o=n*4;if(![n,r].every((t)=>Number.isInteger(t)&&t>=1&&t<=i)||e.length!==o*r)throw TypeError("PNG: RGBA bytes do not match the size");let a=Buffer.alloc((o+1)*r);for(let t=0;t<r;t++)e.copy(a,t*(o+1)+1,t*o,(t+1)*o);let c=Buffer.alloc(13);return c.writeUInt32BE(n,0),c.writeUInt32BE(r,4),c[8]=8,c[9]=6,Buffer.concat([b,s("IHDR",c),s("IDAT",u(a)),s("IEND",new Uint8Array(0))]).toString("base64")}
export{aQt};
