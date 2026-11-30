// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{cee}from"./chunk-cgcqb15k.js";import{Se,I,Nt,W}from"./chunk-xmqx6azt.js";W();var Dbt=()=>c,c=()=>{},d=()=>{return};function He(n,i){let t=Se(cee),u=I(null);if(u.current===null)u.current=new r(i,t);let e=u.current;if(e.select=i,e.source!==n||e.notifier!==t)e.notifier=t,e.subscribe=n?t?.paced(n.subscribe)??n.subscribe:Dbt;if(e.source!==n)e.source=n,e.lastSelect=void 0,e.lastSnapshot=void 0,e.lastSelected=void 0,e.get=n?()=>{let s=n.getSnapshot(),o=e.select;if(!o)return s;if(e.lastSelect===o&&e.lastSnapshot===s)return e.lastSelected;let l=o(s);return e.lastSelect=o,e.lastSnapshot=s,e.lastSelected=l,l}:d;return Nt(e.subscribe,e.get,e.get)}class r{select;notifier;lastSelect=void 0;lastSnapshot=void 0;lastSelected=void 0;source=null;get=d;subscribe=Dbt;constructor(n,i){this.select=n;this.notifier=i}}
export{Dbt,He};
