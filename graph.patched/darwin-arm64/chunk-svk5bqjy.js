// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function a7t(t,e,i){Object.defineProperty(t,e,{value:i,enumerable:!0,writable:!0,configurable:!0})}function HYe(t){if(typeof t!=="object"||t===null)return!1;let e=new Set([t]),i=[t];for(let o=i.pop();o!==void 0;o=i.pop()){if(Object.hasOwn(o,"__proto__"))return!0;for(let r of Array.isArray(o)?o:Object.values(o))if(typeof r==="object"&&r!==null&&!e.has(r))e.add(r),i.push(r)}return!1}function xYe(t){if(!HYe(t))return{stripped:t,count:0};let e=0,i=new Map,o=[],r=(n)=>{if(typeof n!=="object"||n===null)return n;let s=i.get(n);if(s===void 0)s=Array.isArray(n)?[]:{},i.set(n,s),o.push([n,s]);return s},u=r(t);for(let n=o.pop();n!==void 0;n=o.pop()){let[s,f]=n;if(Array.isArray(s)&&Array.isArray(f)){for(let c of s)f.push(r(c));continue}for(let[c,p]of Object.entries(s))if(c==="__proto__")e++;else Reflect.set(f,c,r(p))}return{stripped:u,count:e}}function Nr(t,e){return Object.hasOwn(t,e)?t[e]:void 0}
export{a7t,HYe,xYe,Nr};
