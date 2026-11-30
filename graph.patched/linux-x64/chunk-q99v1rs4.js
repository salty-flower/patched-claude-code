// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{r,O,u}from"./chunk-j7rrrdnv.js";import{p}from"./chunk-qrtx2q6a.js";import{Jf}from"./chunk-rkap53dk.js";import{w}from"./chunk-6bm6jz2w.js";import{In,$a}from"./chunk-14sqc5qa.js";var o=p(()=>O(u({marketplace:r(),plugin:r()})));function Dls(){let e=w("tengu_harbor_ledger",[]),n=o().safeParse(e);return n.success?n.data:[]}function eJ(){return!0}function VEt(){if(!w("tengu_harbor",!1))return!0;let e=$a("allow_channels");return e!==null&&e!=="cache_miss"&&e!=="route_missing"}function Xhr(e){if(!e)return!1;let{name:n,marketplace:t}=Jf(e);if(!t)return!1;return Dls().some((l)=>l.plugin===n&&l.marketplace===t)}
export{Dls,eJ,VEt,Xhr};
