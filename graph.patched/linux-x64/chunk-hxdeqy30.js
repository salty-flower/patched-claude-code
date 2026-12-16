// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{E}from"./chunk-xm3ptvhe.js";import{Ke}from"./chunk-bfncczs5.js";import{Ut}from"./chunk-ph24bx5r.js";import{e}from"./chunk-md9kes28.js";function f(){}function Ug(C){let a=E(18),n,t,i,o,r,l;if(a[0]!==C)({message:i,detail:n,onCancel:o,escapeAction:r,exitOnCtrlCD:t,...l}=C),a[0]=C,a[1]=n,a[2]=t,a[3]=i,a[4]=o,a[5]=r,a[6]=l;else n=a[1],t=a[2],i=a[3],o=a[4],r=a[5],l=a[6];let p=r===void 0?"cancel":r,m;if(a[7]!==p||a[8]!==t||a[9]!==o)m=o?{onCancel:o,escapeAction:p,exitOnCtrlCD:t}:t?{onCancel:f,escapeAction:"",exitOnCtrlCD:t}:{onCancel:null},a[7]=p,a[8]=t,a[9]=o,a[10]=m;else m=a[10];let g=m,c;if(a[11]!==n||a[12]!==i)c=e(Ut,{message:i,subtitle:n}),a[11]=n,a[12]=i,a[13]=c;else c=a[13];let d;if(a[14]!==g||a[15]!==c||a[16]!==l)d=e(Ke,{...l,...g,children:c}),a[14]=g,a[15]=c,a[16]=l,a[17]=d;else d=a[17];return d}
export{Ug};
