// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{P,B,u}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";import{zs}from"./chunk-c0s9zzba.js";var wRn=zs({kind:"chrome_install_upsell",payload:f(()=>u({})),result:f(()=>B(["install","not_now","dont_ask_again","cancelled"])),default:"cancelled"});var bRn=zs({kind:"chrome_install_setup",payload:f(()=>u({phase:B(["waiting_install","connecting","stalled","connected","failed"]),installPageOpened:P(),policyDenied:P().optional()})),result:f(()=>B(["continue","keep_waiting","skip","cancelled"])),default:"cancelled",hideWhile:[]});
export{wRn,bRn};
