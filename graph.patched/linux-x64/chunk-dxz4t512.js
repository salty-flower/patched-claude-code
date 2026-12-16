// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Obr}from"./chunk-9sean2jj.js";import{G}from"./chunk-8fptgj7w.js";class n{logged=!1;claim(){if(this.logged)return!1;return this.logged=!0,!0}}var j=new G(()=>new n);var o=/\.purge\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.tmp$/,t=/^\.[0-9a-f]{16}\.tmp$/,i=/^\.[0-9a-f]{16}\.tmp~$/,s=new RegExp(`(${t.source})|(${i.source})|(\\.tmp\\.[0-9a-f]{8}$)|(${o.source})`);var a=/(^\..*\.tmp~?$)|(\.tmp[.~][0-9a-f]{8}$)|(\.lock$)|(\.purge\..*\.tmp$)|(^apply\.marker$)/;function die(e){return t.test(e)}function Q0d(e,r){return Obr(e)||(r?s.test(e):a.test(e))}var Z0d=60000;
export{die,Q0d,Z0d};
