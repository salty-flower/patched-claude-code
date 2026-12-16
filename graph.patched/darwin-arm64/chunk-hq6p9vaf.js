// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Age}from"./chunk-68zhbaj2.js";import{w7a}from"./chunk-6aksfq0q.js";var S=Age("ADDRESS ARTICLE ASIDE AUDIO BLOCKQUOTE BODY CANVAS CENTER DD DIR DIV DL DT FIELDSET FIGCAPTION FIGURE FOOTER FORM FRAMESET H1 H2 H3 H4 H5 H6 HEADER HGROUP HR HTML ISINDEX LI MAIN MENU NAV NOFRAMES NOSCRIPT OL OUTPUT P PRE SECTION TABLE TBODY TD TFOOT TH THEAD TR UL"),I="AREA BASE BR COL COMMAND EMBED HR IMG INPUT KEYGEN LINK META PARAM SOURCE TRACK WBR",P=Age(I),U=Age(`${I} A AUDIO IFRAME SCRIPT TABLE TBODY TD TFOOT TH THEAD VIDEO`),u=`
`.repeat(256),k=200000000,D=1e4;function _(t,n,o){let e=w7a(t),s=new w(o);s.walk(e),s.endLine();let r=[];return C(e,0,r),new L(n,o,r.join(""),s.unread).contentOf(e,!1,!1).replace(/^[\t\r\n]+/,"").trimEnd()}class w{removed;#t;#e=!1;unread=new Set;constructor(t){this.removed=t}walk(t){let n=t.childNodes,o=(t.nodeName==="SCRIPT"||t.nodeName==="STYLE")&&this.removed.includes(t.nodeName.toLowerCase()),e=0;for(let s of n)if(s.namespace){if(n[e++]=s,this.#n(s),s.childNodes.length>0&&s.nodeName!=="PRE")this.walk(s),this.#n(s)}else if(s.nodeName==="#text"){let r=s.data;if(o){this.unread.add(t);let l=r.trimEnd().length,a=l-r.slice(0,l).trimStart().length;r=E(r.slice(0,a))+r.slice(a,l)+E(r.slice(l))}else r=E(r);if(r[0]===" "&&!this.#e&&(this.#t?.data.endsWith(" ")??!0))r=r.slice(1);if(r)s.data=r,n[e++]=this.#t=s}n.length=e}#n({nodeName:t}){if(S.has(t)||t==="BR")this.endLine();else if(P.has(t))this.#t=void 0,this.#e=!0;else if(this.#t)this.#e=!1}endLine(){if(this.#t?.data.endsWith(" "))this.#t.data=this.#t.data.slice(0,-1);this.#t=void 0,this.#e=!1}}function E(t){return t.replace(/[ \t\r\n]{2,}|[\t\r\n]/g," ")}function C(t,n,o){if(t.start=t.end=n,!t.namespace){let{data:e}=t;if(o.push(e),t.end+=e.length,!T(e.charCodeAt(0))){t.spaceAtStart=e.length-e.trimStart().length;while(O(e.charCodeAt(t.plainAtStart)))t.plainAtStart++}if(!T(e.charCodeAt(e.length-1))){t.spaceAtEnd=e.length-e.trimEnd().length;while(O(e.charCodeAt(e.length-t.plainAtEnd-1)))t.plainAtEnd++}return}t.hasSubstance=U.has(t.nodeName);for(let e of t.childNodes){C(e,t.end,o);let s=t.end-n,r=e.end-e.start;if(t.hasSubstance||=e.hasSubstance,t.spaceAtStart===s)t.spaceAtStart+=e.spaceAtStart;if(t.plainAtStart===s)t.plainAtStart+=e.plainAtStart;if(t.spaceAtEnd=e.spaceAtEnd+(e.spaceAtEnd===r?t.spaceAtEnd:0),t.plainAtEnd=e.plainAtEnd+(e.plainAtEnd===r?t.plainAtEnd:0),t.end=e.end,e.namespace)t.lastElement=e}}function T(t){return t>32&&t<127}function O(t){return t===32||t===10||t===9||t===13}class L{rules;removed;text;unread;#t=performance.now()+D;#e=process.cpuUsage();constructor(t,n,o,e){this.rules=t;this.removed=n;this.text=o;this.unread=e}contentOf(t,n,o){let e="",s=0,r=0;for(let l=0;l<t.childNodes.length;l++){let a=t.childNodes[l],i=a.namespace?this.#n(a,l,r++,n,o):n?a.data:x(a.data);if(a.namespace&&performance.now()>this.#t){let{user:h,system:p}=process.cpuUsage(this.#e);if(h+p>D*1000)throw RangeError("The Markdown takes too long to write")}let c=0,d=i.length;while(i.charCodeAt(c+u.length-1)===10&&i.startsWith(u,c))c+=u.length;while(d-c>=u.length&&i.charCodeAt(d-u.length)===10&&i.endsWith(u,d))d-=u.length;while(c<d&&i.charCodeAt(c)===10)c++;while(c<d&&i.charCodeAt(d-1)===10)d--;if(s=Math.min(2,Math.max(s,c)),d>c){if(s>0)e+=s===1?`
`:`

`;if(e+=i.slice(c,d),s=i.length-d,e.length>k)throw RangeError("The Markdown is too long")}}return s>0?e+`
`.repeat(s):e}#n(t,n,o,e,s){let r=S.has(t.nodeName),l=t.isAllSpace&&!(t.hasSubstance&&t.namespace==="html"),a=l?void 0:this.rules.find((A)=>A.filter(t)),i=t.childNodes[0],c=!a&&t.nodeName==="PRE"&&i?.nodeName==="CODE",d=i!==void 0&&this.unread.has(t);if(a&&d)i.data=E(i.data);let h=!a&&d?"":this.contentOf(t,e||t.nodeName==="CODE",s||c);if(c&&!l)return s?"":`

    ${this.text.slice(i.start,i.end).replaceAll(`
`,`
    `)}

`;let p="",f="";if(!r){let A=t.parentNode.childNodes,{start:g,end:N}=t,y=R(A[n-1]),B=R(A[n+1]);if(p=this.text.slice(y?.plainAtEnd&&this.text[g-1]===" "?g+t.plainAtStart:g,g+t.spaceAtStart),f=this.text.slice(N-t.spaceAtEnd,B?.plainAtStart&&this.text[N]===" "?N-t.plainAtEnd:N),t.isAllSpace)f=""}if(l)return r?`

`:p;if(p||f)h=h.trim();let M=a?a.replacement(h,t):H(h,t,n,o)??(this.removed.includes(t.nodeName.toLowerCase())?"":r?`

${h}

`:h);return p+M+f}}function R(t){return t&&!S.has(t.nodeName)?t:void 0}function H(t,n,o,e){let s=n.parentNode,r=n.nodeName.toLowerCase();switch(r){case"p":return`

${t}

`;case"br":return`  
`;case"hr":return`

* * *

`;case"h1":case"h2":return`

${t}
${(r==="h1"?"=":"-").repeat(t.length)}

`;case"h3":case"h4":case"h5":case"h6":return`

${"#".repeat(Number(r[1]))} ${t}

`;case"blockquote":return`

${b(t).replace(/^/gm,"> ")}

`;case"ul":case"ol":return s.nodeName==="LI"&&s.lastElement===n?`
${t}`:`

${t}

`;case"li":{let a="*   ";if(s.nodeName==="OL")a=`${Number(s.getAttribute("start")||1)+e}.  `;let i=b(t),c=(i&&t.endsWith(`
`)?`${i}
`:i).replaceAll(`
`,`
    `);return`${a}${c}${o+1<s.childNodes.length?`
`:""}`}case"em":case"i":return/\S/.test(t)?`_${t}_`:"";case"strong":case"b":return/\S/.test(t)?`**${t}**`:"";case"img":{let a=n.getAttribute("src"),i=m(n,"title");return a?`![${m(n,"alt")}](${a}${i&&` "${i}"`})`:""}}if(n.nodeName==="CODE"&&(s.nodeName!=="PRE"||s.childNodes.length>1))return v(t);let l=n.nodeName==="A"&&n.getAttribute("href");if(l){let a=m(n,"title").replaceAll('"',"\\\"");return`[${t}](${l.replace(/[()]/g,"\\$&")}${a&&` "${a}"`})`}return}function v(t){let n=t.replace(/\r\n?|\n/g," ");if(!n)return"";let o=new Set(n.match(/`+/g)),e="`";while(o.has(e))e+="`";return n.startsWith("`")||n.endsWith("`")||n.startsWith(" ")&&n.endsWith(" ")&&/[^ ]/.test(n)&&!/[\u2028\u2029][^]*[\u2028\u2029]/.test(n)?`${e} ${n} ${e}`:e+n+e}function x(t){return t.replace(/[\\*`[\]_]/g,"\\$&").replace(/^(?:[-=>]|\+ |#{1,6} |~~~)/,"\\$&").replace(/^(\d+)\. /,"$1\\. ")}function m(t,n){return t.getAttribute(n)?.replace(/\n\s*/g,`
`)??""}function b(t){let n=t.length;while(t[n-1]===`
`)n--;return t.slice(0,n).replace(/^\n+/,"")}export{_ as turndown};
