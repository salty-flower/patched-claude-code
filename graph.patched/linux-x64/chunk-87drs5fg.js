// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{M,B,u}from"./chunk-pkcz3wzh.js";import{f}from"./chunk-m2j3hc35.js";import{Ks}from"./chunk-e6vhpy9b.js";var GCn=Ks({kind:"chrome_install_upsell",payload:f(()=>u({})),result:f(()=>B(["install","not_now","dont_ask_again","cancelled"])),default:"cancelled"});var zCn=Ks({kind:"chrome_install_setup",payload:f(()=>u({phase:B(["waiting_install","connecting","stalled","connected","failed"]),installPageOpened:M(),policyDenied:M().optional()})),result:f(()=>B(["continue","keep_waiting","skip","cancelled"])),default:"cancelled",hideWhile:[]});
export{GCn,zCn};
