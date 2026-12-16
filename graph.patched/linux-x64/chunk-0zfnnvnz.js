// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Be}from"./chunk-s91452mx.js";import{Hrs}from"./chunk-4qyn1rvr.js";import{PWn}from"./chunk-sxgn11rr.js";import{xOe}from"./chunk-dp8yg2m6.js";import{extname as o}from"path";function KY(){return PWn()?"Image decoding is turned off in this session for safety: do not open, convert, resize or OCR it with any script or command. Go on without it and say so. Only a screenshot or chart that you made yourself may be made again, smaller or as a PNG. An SVG may be read as text.":void 0}function Vho(){let e=KY();return e===void 0?"":` If it is an image: ${e}`}function AUn(e,i){let t=Be(e,";").trim().toLowerCase();return t.startsWith("image/")&&!Hrs(t)&&!xOe.has(o(i).slice(1).toLowerCase())?KY():void 0}
export{KY,Vho,AUn};
