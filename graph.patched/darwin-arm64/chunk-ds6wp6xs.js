// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{M}from"./chunk-gxs6n6hw.js";import{i}from"./chunk-9yd6jbks.js";import{J}from"./chunk-84rxvz0x.js";import{nX}from"./chunk-hzffgjcb.js";import{hGe}from"./chunk-wt5zv0zk.js";import{VQo}from"./chunk-1dk5qk95.js";import{IQ}from"./chunk-061h7v6w.js";import{wd}from"./chunk-tagf28nt.js";function xxn(){try{return IQ()&&VQo()}catch(r){return i(M(r)),!0}}function b5(r){try{let o=J(),n=o.hookRegistrationEpoch!==r.epoch||o.loadedModules!==r.modules;return r.wasUnknown||xxn()||n&&nX()&&VQo()}catch(o){return i(M(o)),!0}}function Atn({isRunReached:r}){try{return xxn()||J().loadedModules.some((o)=>!wd(o)&&hGe(o.args.pluginStorageId)&&(o.hooks("prompt.submit")||!r&&o.hooks("command.run")))}catch(o){return i(M(o)),!0}}function E7(){let r=J();return{wasUnknown:xxn(),epoch:r.hookRegistrationEpoch,modules:r.loadedModules}}
export{xxn,b5,Atn,E7};
