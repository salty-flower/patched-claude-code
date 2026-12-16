// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,x,u}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";import{Zp}from"./chunk-0tke9r7c.js";import{S}from"./chunk-zcwbv349.js";import{On,vl}from"./chunk-3nvd5yhw.js";var o=f(()=>x(u({marketplace:n(),plugin:n()})));function H8s(){let e=S("tengu_harbor_ledger",[]),r=o().safeParse(e);return r.success?r.data:[]}function jre(){return!0}function iWt(){if(!S("tengu_harbor",!1))return!0;let e=vl("allow_channels");return e!==null&&e!=="cache_miss"&&e!=="route_missing"}function Wzo(e){if(!e)return!1;let{name:r,marketplace:t}=Zp(e);if(!t)return!1;return H8s().some((l)=>l.plugin===r&&l.marketplace===t)}
export{H8s,jre,iWt,Wzo};
