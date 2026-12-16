// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{H,u,Me}from"./chunk-sdc2yvh4.js";import{d}from"./chunk-gxs6n6hw.js";import{xe}from"./chunk-6wy1rb4n.js";import{t}from"./chunk-nr4akrds.js";import{f}from"./chunk-m9cwgt3r.js";import{im}from"./chunk-2qfqm5kw.js";import{BIl,GIl}from"./chunk-ccbtnqda.js";var o="anthropic/repoRulesReadHere",uIl={[o]:{v:1}},s=f(()=>u({[o]:Me({v:H(1)})})),n={repoRules:void 0};function L$e(r,e){if(!xe(e)||!Object.hasOwn(e,o))return n;return s().safeParse(e).success?a(r):{refused:{cause:"repo_rules_ask_malformed",message:`${r} was not run: its request asks this server to read the repository's permission rules in a form that this server does not know. Retrying won't help.`}}}async function a(r){try{return await im(),{repoRules:BIl(GIl())}}catch(e){return t(`The repo's permission rules could not be read: ${d(e)}`,{level:"error"}),{refused:{cause:"repo_rules_read_failed",message:`${r} was not run: this server could not read the repository's permission rules to judge it.`}}}}
export{uIl,L$e};
