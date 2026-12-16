// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{E}from"./chunk-xm3ptvhe.js";import{Ke}from"./chunk-bfncczs5.js";import{e}from"./chunk-md9kes28.js";function hk(d){let r=E(5),{title:t,subtitle:o,children:l,onClose:c}=d,i;if(r[0]!==l||r[1]!==c||r[2]!==o||r[3]!==t)i=e(Ke,{title:t,subtitle:o,onCancel:c,escapeAction:"close",children:l}),r[0]=l,r[1]=c,r[2]=o,r[3]=t,r[4]=i;else i=r[4];return i}
export{hk};
