// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{GD}from"./chunk-a47n0g33.js";import{Be,Rf}from"./chunk-s91452mx.js";function o(n){return Rf(Be(n,".")," ")}function m8a(n){return/^con(in|out)\$$/i.test(o(n))}var r=/[<>"|?*\\\x00-\x1f]/;function yKd(n){return n.split("/").some((t)=>r.test(t))}function jIt(n){return n.split("/").some((t)=>t.includes(":")||t.endsWith(".")||t.endsWith(" ")||GD(o(t))||m8a(t))}var e=/^[^.]{1,6}~\d+(\.[^.]{1,3})?$/;function hEi(n){return Rf(Be(n,":"),". ")}var i=/:|[. ](?:\/|$)/;function SKd(n){return i.test(n)?[n.split("/").map(hEi).filter((t)=>t!=="").join("/")]:[]}function Mar(n){return n.split("/").some((t)=>e.test(hEi(t)))}
export{m8a,yKd,jIt,hEi,SKd,Mar};
