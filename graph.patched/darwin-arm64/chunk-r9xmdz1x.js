// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Be}from"./chunk-9vf5ftvd.js";import{_is}from"./chunk-6a9myem4.js";import{y2n}from"./chunk-hjn0hnem.js";import{BOe}from"./chunk-xt55rb3p.js";import{extname as o}from"path";function t9(){return y2n()?"Image decoding is turned off in this session for safety: do not open, convert, resize or OCR it with any script or command. Go on without it and say so. Only a screenshot or chart that you made yourself may be made again, smaller or as a PNG. An SVG may be read as text.":void 0}function Xgo(){let e=t9();return e===void 0?"":` If it is an image: ${e}`}function AUn(e,i){let t=Be(e,";").trim().toLowerCase();return t.startsWith("image/")&&!_is(t)&&!BOe.has(o(i).slice(1).toLowerCase())?t9():void 0}
export{t9,Xgo,AUn};
