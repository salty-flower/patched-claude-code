// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{JO}from"./chunk-t2dc0fpd.js";import{Qe,DR}from"./chunk-rtrpjy8e.js";function o(n){return DR(Qe(n,".")," ")}function uZi(n){return/^con(in|out)\$$/i.test(o(n))}var r=/[<>"|?*\\\x00-\x1f]/;function mjl(n){return n.split("/").some((t)=>r.test(t))}function HSn(n){return n.split("/").some((t)=>t.includes(":")||t.endsWith(".")||t.endsWith(" ")||JO(o(t))||uZi(t))}var e=/^[^.]{1,6}~\d+(\.[^.]{1,3})?$/;function SNs(n){return DR(Qe(n,":"),". ")}var i=/:|[. ](?:\/|$)/;function hjl(n){return i.test(n)?[n.split("/").map(SNs).filter((t)=>t!=="").join("/")]:[]}function RLo(n){return n.split("/").some((t)=>e.test(SNs(t)))}
export{uZi,mjl,HSn,SNs,hjl,RLo};
