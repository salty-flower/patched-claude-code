// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{KL}from"./chunk-gjwxd6ta.js";import{Be,Hf}from"./chunk-9vf5ftvd.js";function o(n){return Hf(Be(n,".")," ")}function BYa(n){return/^con(in|out)\$$/i.test(o(n))}var r=/[<>"|?*\\\x00-\x1f]/;function A4d(n){return n.split("/").some((t)=>r.test(t))}function pPt(n){return n.split("/").some((t)=>t.includes(":")||t.endsWith(".")||t.endsWith(" ")||KL(o(t))||BYa(t))}var e=/^[^.]{1,6}~\d+(\.[^.]{1,3})?$/;function uCi(n){return Hf(Be(n,":"),". ")}var i=/:|[. ](?:\/|$)/;function E4d(n){return i.test(n)?[n.split("/").map(uCi).filter((t)=>t!=="").join("/")]:[]}function Glr(n){return n.split("/").some((t)=>e.test(uCi(t)))}
export{BYa,A4d,pPt,uCi,E4d,Glr};
