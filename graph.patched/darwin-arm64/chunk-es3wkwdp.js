// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{XNi}from"./chunk-9frc3h1r.js";var MGo=2,i={width:43,height:33},o=1024;function DGo(d,t){if(d!=="kitty"||t===void 0)return;let e=MGo*t.height,n=Math.ceil(i.width*Math.floor(e/i.height)/t.width),h=n*t.width;return e>=i.height&&Math.max(h,e)<=o&&n<=XNi?{columns:n,width:h,height:e}:void 0}
export{MGo,DGo};
