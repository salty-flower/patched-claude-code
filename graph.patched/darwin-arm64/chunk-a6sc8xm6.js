// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Gkr}from"./chunk-f7mq22yc.js";import{j}from"./chunk-q3r3pmdc.js";class n{logged=!1;claim(){if(this.logged)return!1;return this.logged=!0,!0}}var V=new j(()=>new n);var o=/\.purge\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.tmp$/,t=/^\.[0-9a-f]{16}\.tmp$/,i=/^\.[0-9a-f]{16}\.tmp~$/,s=new RegExp(`(${t.source})|(${i.source})|(\\.tmp\\.[0-9a-f]{8}$)|(${o.source})`);var a=/(^\..*\.tmp~?$)|(\.tmp[.~][0-9a-f]{8}$)|(\.lock$)|(\.purge\..*\.tmp$)|(^apply\.marker$)/;function yie(e){return t.test(e)}function a1d(e,r){return Gkr(e)||(r?s.test(e):a.test(e))}var l1d=60000;
export{yie,a1d,l1d};
