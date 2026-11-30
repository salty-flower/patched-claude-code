// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{o6}from"./chunk-qrtcdw7p.js";import{zg,hh}from"./chunk-y86dghq8.js";import{_t}from"./chunk-5wansapc.js";import*as t from"vm";var u=`(() => {
  'use strict'
  Object.defineProperty(globalThis, 'pinned', { value: 0 })
  const isOwn = e => Object.getPrototypeOf(e) === TypeError.prototype
  let first = false
  let second = false
  let third = true
  try {
    Object.defineProperty(globalThis, 'pinned', { value: 1 })
  } catch (e) {
    first = isOwn(e)
  }
  try {
    class Base { constructor() { return globalThis } }
    class Derived extends Base { pinned = 1 }
    new Derived()
  } catch (e) {
    second = isOwn(e)
  }
  try {
    let receiver
    Object.defineProperty(globalThis, 'getter', { get() { receiver = this } })
    void globalThis.getter
    Object.preventExtensions(receiver)
    Object.defineProperty(globalThis, 'fresh', { value: 1 })
  } catch (e) {
    third = isOwn(e)
  }
  return first && second && third
})()`,h=`(pending, report) => {
  void (async () => {
    await pending
    await {
      then(resolve) {
        report(Object.getPrototypeOf(resolve) === Function.prototype)
        resolve()
      },
    }
  })()
}`,n;function IPt(){return n??=d(),n}function cMr(e){return e!=="passed"&&!hh()}function GYi(){return n!==void 0}function d(){if(!zg())return"not_bun";try{let{drainMicrotasks:e}=_t("bun:jsc"),o=o6({__proto__:null},{codeGeneration:{strings:!1,wasm:!1}}),r=t.runInContext(u,o)===!0,i,{promise:c,resolve:a}=Promise.withResolvers();t.runInContext(h,o)(c,(l)=>{i=l}),queueMicrotask(a),e();let s=i===!0;if(r&&s)return"passed";if(!r&&!s)return"both";return r?"thenable_after_await":"rejected_definitions"}catch(e){switch(typeof e==="object"&&e!==null&&"name"in e&&e.name){case"TypeError":return"threw_type_error";case"ReferenceError":return"threw_reference_error";case"SyntaxError":return"threw_syntax_error";case"RangeError":return"threw_range_error";default:return"threw_other"}}}
export{IPt,cMr,GYi};
