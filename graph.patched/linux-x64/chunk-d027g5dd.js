// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{YP}from"./chunk-1pzcrk77.js";import{Qe,OR}from"./chunk-ep78artf.js";function o(n){return OR(Qe(n,".")," ")}function _Qi(n){return/^con(in|out)\$$/i.test(o(n))}var r=/[<>"|?*\\\x00-\x1f]/;function kjl(n){return n.split("/").some((t)=>r.test(t))}function bSn(n){return n.split("/").some((t)=>t.includes(":")||t.endsWith(".")||t.endsWith(" ")||YP(o(t))||_Qi(t))}var e=/^[^.]{1,6}~\d+(\.[^.]{1,3})?$/;function RHs(n){return OR(Qe(n,":"),". ")}var i=/:|[. ](?:\/|$)/;function Ejl(n){return i.test(n)?[n.split("/").map(RHs).filter((t)=>t!=="").join("/")]:[]}function a0r(n){return n.split("/").some((t)=>e.test(RHs(t)))}
export{_Qi,kjl,bSn,RHs,Ejl,a0r};
