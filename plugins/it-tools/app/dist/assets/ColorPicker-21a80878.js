import{b0 as D,bS as F,bT as j,bU as Pe,bV as G,bW as ze,bX as H,bY as le,bZ as Me,b_ as Ye,b$ as Y,c0 as L,c1 as ye,d as B,a as P,o as u,e as y,f as g,R as c,S as b,Q as C,x as z,b1 as ie,bf as se,ar as mt,as as Qe,P as Je,c as w,c2 as he,c3 as De,c4 as Ie,c5 as Fe,i as bt,aL as xt,F as He,D as oe,E as S,c6 as kt,aF as V,H as Oe,I as et,c7 as Be,K as wt,c8 as yt,aw as Ct,aB as Ve,aR as Le,p as St,M as je,N as Ut,c9 as $t,ca as Ke,cb as At,ay as Xe,cc as _t,cd as Rt,ce as Vt,cf as Pt,cg as Ze,ch as zt,aU as me,ba as We,U as Mt,ci as Dt,cj as It,b3 as Ft}from"./index-2790f63b.js";import{u as Ht}from"./use-form-item-c675dfd6.js";import{u as Bt}from"./use-locale-f18e0dde.js";import{B as be}from"./Button-6c6677b9.js";import{I as Tt}from"./InputGroup-895d56f9.js";import{I as Et}from"./Input-ac9382b5.js";function qt(e,t){switch(e[0]){case"hex":return t?"#000000FF":"#000000";case"rgb":return t?"rgba(0, 0, 0, 1)":"rgb(0, 0, 0)";case"hsl":return t?"hsla(0, 0%, 0%, 1)":"hsl(0, 0%, 0%)";case"hsv":return t?"hsva(0, 0%, 0%, 1)":"hsv(0, 0%, 0%)"}return"#000000"}function pe(e){return e===null?null:/^ *#/.test(e)?"hex":e.includes("rgb")?"rgb":e.includes("hsl")?"hsl":e.includes("hsv")?"hsv":null}function Nt(e,t=[255,255,255],o="AA"){const[n,a,l,i]=D(F(e));if(i===1){const $=xe([n,a,l]),K=xe(t);return(Math.max($,K)+.05)/(Math.min($,K)+.05)>=(o==="AA"?4.5:7)}const s=xe([Math.round(n*i+t[0]*(1-i)),Math.round(a*i+t[1]*(1-i)),Math.round(l*i+t[2]*(1-i))]),v=xe(t);return(Math.max(s,v)+.05)/(Math.min(s,v)+.05)>=(o==="AA"?4.5:7)}function xe(e){const[t,o,n]=e.map(a=>(a/=255,a<=.03928?a/12.92:((a+.055)/1.055)**2.4));return .2126*t+.7152*o+.0722*n}function Ot(e){return e=Math.round(e),e>=360?359:e<0?0:e}function Lt(e){return e=Math.round(e*100)/100,e>1?1:e<0?0:e}const jt={rgb:{hex(e){return j(D(e))},hsl(e){const[t,o,n,a]=D(e);return F([...Pe(t,o,n),a])},hsv(e){const[t,o,n,a]=D(e);return G([...ze(t,o,n),a])}},hex:{rgb(e){return H(D(e))},hsl(e){const[t,o,n,a]=D(e);return F([...Pe(t,o,n),a])},hsv(e){const[t,o,n,a]=D(e);return G([...ze(t,o,n),a])}},hsl:{hex(e){const[t,o,n,a]=le(e);return j([...Me(t,o,n),a])},rgb(e){const[t,o,n,a]=le(e);return H([...Me(t,o,n),a])},hsv(e){const[t,o,n,a]=le(e);return G([...Ye(t,o,n),a])}},hsv:{hex(e){const[t,o,n,a]=Y(e);return j([...L(t,o,n),a])},rgb(e){const[t,o,n,a]=Y(e);return H([...L(t,o,n),a])},hsl(e){const[t,o,n,a]=Y(e);return F([...ye(t,o,n),a])}}};function tt(e,t,o){return o=o||pe(e),o?o===t?e:jt[o][t](e):null}const Kt=["onMousedown"],de="12px",Xt=12,Z="6px";var Zt=B({name:"AlphaSlider",props:{clsPrefix:{type:String,required:!0},rgba:{type:Array,default:null},alpha:{type:Number,default:0},onUpdateAlpha:{type:Function,required:!0},onComplete:Function},setup(e){const t=z(null);function o(l){!t.value||!e.rgba||(ie("mousemove",document,n),ie("mouseup",document,a),n(l))}function n(l){const{value:i}=t;if(!i)return;const{width:s,left:v}=i.getBoundingClientRect(),$=(l.clientX-v)/(s-Xt);e.onUpdateAlpha(Lt($))}function a(){se("mousemove",document,n),se("mouseup",document,a),e.onComplete?.()}return{railRef:t,railBackgroundImage:P(()=>{const{rgba:l}=e;return l?`linear-gradient(to right, rgba(${l[0]}, ${l[1]}, ${l[2]}, 0) 0%, rgba(${l[0]}, ${l[1]}, ${l[2]}, 1) 100%)`:""}),handleMouseDown:o}},render(){const{clsPrefix:e}=this;return u(),y("div",{class:c(`${e}-color-picker-slider`),ref:"railRef",style:b({height:de,borderRadius:Z}),onMousedown:this.handleMouseDown},[g("div",{style:b({borderRadius:Z,position:"absolute",left:0,right:0,top:0,bottom:0,overflow:"hidden"})},[g("div",{class:c(`${e}-color-picker-checkboard`)},null,2),g("div",{class:c(`${e}-color-picker-slider__image`),style:b({backgroundImage:this.railBackgroundImage})},null,6)],4),C(()=>this.rgba&&(u(),y("div",{style:b({position:"absolute",left:Z,right:Z,top:0,bottom:0})},[g("div",{class:c(`${e}-color-picker-handle`),style:b({left:`calc(${this.alpha*100}% - ${Z})`,borderRadius:Z,width:de,height:de})},[g("div",{class:c(`${e}-color-picker-handle__fill`),style:b({backgroundColor:H(this.rgba),borderRadius:Z,width:de,height:de})},null,6)],6)],4)))],46,Kt)}});const Te=mt("n-color-picker");function Wt(e){return/^\d{1,3}\.?\d*$/.test(e.trim())?Math.max(0,Math.min(Number.parseInt(e),255)):!1}function Gt(e){return/^\d{1,3}\.?\d*$/.test(e.trim())?Math.max(0,Math.min(Number.parseInt(e),360)):!1}function Yt(e){return/^\d{1,3}\.?\d*$/.test(e.trim())?Math.max(0,Math.min(Number.parseInt(e),100)):!1}function Qt(e){const t=e.trim();return/^#[0-9a-fA-F]+$/.test(t)?[4,5,7,9].includes(t.length):!1}function Jt(e){return/^\d{1,3}\.?\d*%$/.test(e.trim())?Math.max(0,Math.min(Number.parseInt(e)/100,100)):!1}const er={paddingSmall:"0 4px"};var Ge=B({name:"ColorInputUnit",props:{label:{type:String,required:!0},value:{type:[Number,String],default:null},showAlpha:Boolean,onUpdateValue:{type:Function,required:!0}},setup(e){const t=z(""),{themeRef:o}=Qe(Te,null);Je(()=>{t.value=n()});function n(){const{value:i}=e;if(i===null)return"";const{label:s}=e;return s==="HEX"?i:s==="A"?`${Math.floor(i*100)}%`:String(Math.floor(i))}function a(i){t.value=i}function l(i){let s,v;switch(e.label){case"HEX":v=Qt(i),v&&e.onUpdateValue(i),t.value=n();break;case"H":s=Gt(i),s===!1?t.value=n():e.onUpdateValue(s);break;case"S":case"L":case"V":s=Yt(i),s===!1?t.value=n():e.onUpdateValue(s);break;case"A":s=Jt(i),s===!1?t.value=n():e.onUpdateValue(s);break;case"R":case"G":case"B":s=Wt(i),s===!1?t.value=n():e.onUpdateValue(s)}}return{mergedTheme:o,inputValue:t,handleInputChange:l,handleInputUpdateValue:a}},render(){const{mergedTheme:e}=this;return u(),w(Et,{size:"small",placeholder:this.label,theme:e.peers.Input,themeOverrides:e.peerOverrides.Input,builtinThemeOverrides:er,value:this.inputValue,onUpdateValue:this.handleInputUpdateValue,onChange:this.handleInputChange,style:b(this.label==="A"?"flex-grow: 1.25;":"")},null,8,["placeholder","theme","themeOverrides","builtinThemeOverrides","value","onUpdateValue","onChange","style"])}});const tr=["onClick"];var rr=B({name:"ColorInput",props:{clsPrefix:{type:String,required:!0},mode:{type:String,required:!0},modes:{type:Array,required:!0},showAlpha:{type:Boolean,required:!0},value:{type:String,default:null},valueArr:{type:Array,default:null},onUpdateValue:{type:Function,required:!0},onUpdateMode:{type:Function,required:!0}},setup(e){return{handleUnitUpdateValue(t,o){const{showAlpha:n}=e;if(e.mode==="hex"){e.onUpdateValue((n?j:he)(o));return}let a;switch(e.valueArr===null?a=[0,0,0,0]:a=Array.from(e.valueArr),e.mode){case"hsv":a[t]=o,e.onUpdateValue((n?G:Fe)(a));break;case"rgb":a[t]=o,e.onUpdateValue((n?H:Ie)(a));break;case"hsl":a[t]=o,e.onUpdateValue((n?F:De)(a))}}}},render(){const{clsPrefix:e,modes:t}=this;return u(),y("div",{class:c(`${e}-color-picker-input`)},[g("div",{class:c(`${e}-color-picker-input__mode`),onClick:this.onUpdateMode,style:b({cursor:t.length===1?"":"pointer"})},[C(()=>this.mode.toUpperCase()+(this.showAlpha?"A":""))],14,tr),bt(Tt,null,{default:()=>{const{mode:o,valueArr:n,showAlpha:a}=this;if(o==="hex"){let l=null;try{l=n===null?null:(a?j:he)(n)}catch{}return u(),w(Ge,{key:1,label:"HEX",showAlpha:a,value:l,onUpdateValue:i=>{this.handleUnitUpdateValue(0,i)}},null,8,["showAlpha","value","onUpdateValue"])}return(o+(a?"a":"")).split("").map((l,i)=>(u(),w(Ge,{label:l.toUpperCase(),value:n===null?null:n[i],onUpdateValue:s=>{this.handleUnitUpdateValue(i,s)}},null,8,["label","value","onUpdateValue"])))}},1024)],2)}});const nr=["onClick","onKeydown"];function or(e,t){if(t==="hsv"){const[o,n,a,l]=Y(e);return H([...L(o,n,a),l])}return e}function ar(e){const t=document.createElement("canvas").getContext("2d");return t?(t.fillStyle=e,t.fillStyle):"#000000"}var lr=B({name:"ColorPickerSwatches",props:{clsPrefix:{type:String,required:!0},mode:{type:String,required:!0},swatches:{type:Array,required:!0},onUpdateColor:{type:Function,required:!0}},setup(e){const t=P(()=>e.swatches.map(l=>{const i=pe(l);return{value:l,mode:i,legalValue:or(l,i)}}));function o(l){const{mode:i}=e;let{value:s,mode:v}=l;return v||(v="hex",/^[a-zA-Z]+$/.test(s)?s=ar(s):(xt("color-picker",`color ${s} in swatches is invalid.`),s="#000000")),v===i?s:tt(s,i,v)}function n(l){e.onUpdateColor(o(l))}function a(l,i){l.key==="Enter"&&n(i)}return{parsedSwatchesRef:t,handleSwatchSelect:n,handleSwatchKeyDown:a}},render(){const{clsPrefix:e}=this;return u(),y("div",{class:c(`${e}-color-picker-swatches`)},[C(()=>this.parsedSwatchesRef.map(t=>(u(),y("div",{class:c(`${e}-color-picker-swatch`),tabindex:0,onClick:()=>{this.handleSwatchSelect(t)},onKeydown:o=>{this.handleSwatchKeyDown(o,t)}},[g("div",{class:c(`${e}-color-picker-swatch__fill`),style:b({background:t.legalValue})},null,6)],42,nr))))],2)}});const ir=["onClick"];var sr=B({name:"ColorPickerTrigger",slots:Object,props:{clsPrefix:{type:String,required:!0},value:{type:String,default:null},hsla:{type:Array,default:null},disabled:Boolean,onClick:Function},setup(e){const{colorPickerSlots:t,renderLabelRef:o}=Qe(Te,null);return()=>{const{hsla:n,value:a,clsPrefix:l,onClick:i,disabled:s}=e,v=t.label||o.value;return u(),y("div",{class:c([`${l}-color-picker`,s&&`${l}-color-picker--disabled`]),onClick:s?void 0:i},[g("div",{class:c(`${l}-color-picker__fill`)},[g("div",{class:c(`${l}-color-picker-checkboard`)},null,2),g("div",{style:b({position:"absolute",left:0,right:0,top:0,bottom:0,backgroundColor:n?F(n):""})},null,4),a&&n?(u(),y("div",{key:0,class:c(`${l}-color-picker__value`),style:b({color:Nt(n)?"white":"black"})},[v?(u(),y(He,{key:0},[C(()=>v(a))],64)):(u(),y(He,{key:1},[C(()=>a)],64))],6)):C(()=>null)],2)],10,ir)}}});const ur=["value","onChange"];var cr=B({name:"ColorPreview",props:{clsPrefix:{type:String,required:!0},mode:{type:String,required:!0},color:{type:String,default:null,validator:e=>{const t=pe(e);return!!(!e||t&&t!=="hsv")}},onUpdateColor:{type:Function,required:!0}},setup(e){function t(o){const n=o.target.value;e.onUpdateColor?.(tt(n.toUpperCase(),e.mode,"hex")),o.stopPropagation()}return{handleChange:t}},render(){const{clsPrefix:e}=this;return u(),y("div",{class:c(`${e}-color-picker-preview__preview`)},[g("span",{class:c(`${e}-color-picker-preview__fill`),style:b({background:this.color||"#000000"})},null,6),g("input",{class:c(`${e}-color-picker-preview__input`),type:"color",value:this.color,onChange:this.handleChange},null,42,ur)],2)}});const dr=["onMousedown"],ae="12px",hr=12,W="6px",pr=6,fr="linear-gradient(90deg,red,#ff0 16.66%,#0f0 33.33%,#0ff 50%,#00f 66.66%,#f0f 83.33%,red)";var gr=B({name:"HueSlider",props:{clsPrefix:{type:String,required:!0},hue:{type:Number,required:!0},onUpdateHue:{type:Function,required:!0},onComplete:Function},setup(e){const t=z(null);function o(l){t.value&&(ie("mousemove",document,n),ie("mouseup",document,a),n(l))}function n(l){const{value:i}=t;if(!i)return;const{width:s,left:v}=i.getBoundingClientRect(),$=Ot((l.clientX-v-pr)/(s-hr)*360);e.onUpdateHue($)}function a(){se("mousemove",document,n),se("mouseup",document,a),e.onComplete?.()}return{railRef:t,handleMouseDown:o}},render(){const{clsPrefix:e}=this;return u(),y("div",{class:c(`${e}-color-picker-slider`),style:b({height:ae,borderRadius:W})},[g("div",{ref:"railRef",style:b({boxShadow:"inset 0 0 2px 0 rgba(0, 0, 0, .24)",boxSizing:"border-box",backgroundImage:fr,height:ae,borderRadius:W,position:"relative"}),onMousedown:this.handleMouseDown},[g("div",{style:b({position:"absolute",left:W,right:W,top:0,bottom:0})},[g("div",{class:c(`${e}-color-picker-handle`),style:b({left:`calc((${this.hue}%) / 359 * 100 - ${W})`,borderRadius:W,width:ae,height:ae})},[g("div",{class:c(`${e}-color-picker-handle__fill`),style:b({backgroundColor:`hsl(${this.hue}, 100%, 50%)`,borderRadius:W,width:ae,height:ae})},null,6)],6)],4)],44,dr)],6)}});const vr=["onMousedown"],ke="12px",we="6px";var mr=B({name:"Pallete",props:{clsPrefix:{type:String,required:!0},rgba:{type:Array,default:null},displayedHue:{type:Number,required:!0},displayedSv:{type:Array,required:!0},onUpdateSV:{type:Function,required:!0},onComplete:Function},setup(e){const t=z(null);function o(l){t.value&&(ie("mousemove",document,n),ie("mouseup",document,a),n(l))}function n(l){const{value:i}=t;if(!i)return;const{width:s,height:v,left:$,bottom:K}=i.getBoundingClientRect(),Q=(K-l.clientY)/v,T=(l.clientX-$)/s,ue=100*(T>1?1:T<0?0:T),fe=100*(Q>1?1:Q<0?0:Q);e.onUpdateSV(ue,fe)}function a(){se("mousemove",document,n),se("mouseup",document,a),e.onComplete?.()}return{palleteRef:t,handleColor:P(()=>{const{rgba:l}=e;return l?`rgb(${l[0]}, ${l[1]}, ${l[2]})`:""}),handleMouseDown:o}},render(){const{clsPrefix:e}=this;return u(),y("div",{class:c(`${e}-color-picker-pallete`),onMousedown:this.handleMouseDown,ref:"palleteRef"},[g("div",{class:c(`${e}-color-picker-pallete__layer`),style:b({backgroundImage:`linear-gradient(90deg, white, hsl(${this.displayedHue}, 100%, 50%))`})},null,6),g("div",{class:c(`${e}-color-picker-pallete__layer ${e}-color-picker-pallete__layer--shadowed`),style:{backgroundImage:"linear-gradient(180deg, rgba(0, 0, 0, 0%), rgba(0, 0, 0, 100%))"}},null,2),C(()=>this.rgba&&(u(),y("div",{class:c(`${e}-color-picker-handle`),style:b({width:ke,height:ke,borderRadius:we,left:`calc(${this.displayedSv[0]}% - ${we})`,bottom:`calc(${this.displayedSv[1]}% - ${we})`})},[g("div",{class:c(`${e}-color-picker-handle__fill`),style:b({backgroundColor:this.handleColor,borderRadius:we,width:ke,height:ke})},null,6)],6)))],42,vr)}}),br=oe([S("color-picker-panel",`
 margin: 4px 0;
 width: 240px;
 font-size: var(--n-panel-font-size);
 color: var(--n-text-color);
 background-color: var(--n-color);
 transition:
 box-shadow .3s var(--n-bezier),
 color .3s var(--n-bezier),
 background-color .3s var(--n-bezier);
 border-radius: var(--n-border-radius);
 box-shadow: var(--n-box-shadow);
 `,[kt(),S("input",`
 text-align: center;
 `)]),S("color-picker-checkboard",`
 background: white; 
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 `,[oe("&::after",`
 background-image: linear-gradient(45deg, #DDD 25%, #0000 25%), linear-gradient(-45deg, #DDD 25%, #0000 25%), linear-gradient(45deg, #0000 75%, #DDD 75%), linear-gradient(-45deg, #0000 75%, #DDD 75%);
 background-size: 12px 12px;
 background-position: 0 0, 0 6px, 6px -6px, -6px 0px;
 background-repeat: repeat;
 content: "";
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 `)]),S("color-picker-slider",`
 margin-bottom: 8px;
 position: relative;
 box-sizing: border-box;
 `,[V("image",`
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 `),oe("&::after",`
 content: "";
 position: absolute;
 border-radius: inherit;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 box-shadow: inset 0 0 2px 0 rgba(0, 0, 0, .24);
 pointer-events: none;
 `)]),S("color-picker-handle",`
 z-index: 1;
 box-shadow: 0 0 2px 0 rgba(0, 0, 0, .45);
 position: absolute;
 background-color: white;
 overflow: hidden;
 `,[V("fill",`
 box-sizing: border-box;
 border: 2px solid white;
 `)]),S("color-picker-pallete",`
 height: 180px;
 position: relative;
 margin-bottom: 8px;
 cursor: crosshair;
 `,[V("layer",`
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 `,[Oe("shadowed",`
 box-shadow: inset 0 0 2px 0 rgba(0, 0, 0, .24);
 `)])]),S("color-picker-preview",`
 display: flex;
 `,[V("sliders",`
 flex: 1 0 auto;
 `),V("preview",`
 position: relative;
 height: 30px;
 width: 30px;
 margin: 0 0 8px 6px;
 border-radius: 50%;
 box-shadow: rgba(0, 0, 0, .15) 0px 0px 0px 1px inset;
 overflow: hidden;
 `),V("fill",`
 display: block;
 width: 30px;
 height: 30px;
 `),V("input",`
 position: absolute;
 top: 0;
 left: 0;
 width: 30px;
 height: 30px;
 opacity: 0;
 z-index: 1;
 `)]),S("color-picker-input",`
 display: flex;
 align-items: center;
 `,[S("input",`
 flex-grow: 1;
 flex-basis: 0;
 `),V("mode",`
 width: 72px;
 text-align: center;
 `)]),S("color-picker-control",`
 padding: 12px;
 `),S("color-picker-action",`
 display: flex;
 margin-top: -4px;
 border-top: 1px solid var(--n-divider-color);
 padding: 8px 12px;
 justify-content: flex-end;
 `,[S("button","margin-left: 8px;")]),S("color-picker",`
 display: inline-block;
 box-sizing: border-box;
 height: var(--n-height);
 font-size: var(--n-font-size);
 width: 100%;
 position: relative;
 cursor: pointer;
 border: var(--n-border);
 border-radius: var(--n-border-radius);
 transition: border-color .3s var(--n-bezier);
 `,[Oe("disabled","cursor: not-allowed"),V("value",`
 white-space: nowrap;
 position: relative;
 `),V("fill",`
 border-radius: var(--n-border-radius);
 position: absolute;
 display: flex;
 align-items: center;
 justify-content: center;
 left: 4px;
 right: 4px;
 top: 4px;
 bottom: 4px;
 `),S("color-picker-checkboard",`
 border-radius: var(--n-border-radius);
 `,[oe("&::after",`
 --n-block-size: calc((var(--n-height) - 8px) / 3);
 background-size: calc(var(--n-block-size) * 2) calc(var(--n-block-size) * 2);
 background-position: 0 0, 0 var(--n-block-size), var(--n-block-size) calc(-1 * var(--n-block-size)), calc(-1 * var(--n-block-size)) 0px; 
 `)])]),S("color-picker-swatches",`
 display: grid;
 grid-gap: 8px;
 flex-wrap: wrap;
 position: relative;
 grid-template-columns: repeat(auto-fill, 18px);
 margin-top: 10px;
 `,[S("color-picker-swatch",`
 width: 18px;
 height: 18px;
 background-image: linear-gradient(45deg, #DDD 25%, #0000 25%), linear-gradient(-45deg, #DDD 25%, #0000 25%), linear-gradient(45deg, #0000 75%, #DDD 75%), linear-gradient(-45deg, #0000 75%, #DDD 75%);
 background-size: 8px 8px;
 background-position: 0px 0, 0px 4px, 4px -4px, -4px 0px;
 background-repeat: repeat;
 `,[V("fill",`
 position: relative;
 width: 100%;
 height: 100%;
 border-radius: 3px;
 box-shadow: rgba(0, 0, 0, .15) 0px 0px 0px 1px inset;
 cursor: pointer;
 `),oe("&:focus",`
 outline: none;
 `,[V("fill",[oe("&::after",`
 position: absolute;
 top: 0;
 right: 0;
 bottom: 0;
 left: 0;
 background: inherit;
 filter: blur(2px);
 content: "";
 `)])])])])]);const xr={...et.props,value:String,show:{type:Boolean,default:void 0},defaultShow:Boolean,defaultValue:String,modes:{type:Array,default:()=>["rgb","hex","hsl"]},placement:{type:String,default:"bottom-start"},to:Be.propTo,showAlpha:{type:Boolean,default:!0},showPreview:Boolean,swatches:Array,disabled:{type:Boolean,default:void 0},actions:{type:Array,default:null},internalActions:Array,size:String,renderLabel:Function,onComplete:Function,onConfirm:Function,onClear:Function,"onUpdate:show":[Function,Array],onUpdateShow:[Function,Array],"onUpdate:value":[Function,Array],onUpdateValue:[Function,Array]};var $r=B({name:"ColorPicker",inheritAttrs:!1,props:xr,slots:Object,setup(e,{slots:t}){let o=null;function n(r){o=r}let a=null;const{mergedClsPrefixRef:l,namespaceRef:i,inlineThemeDisabled:s,mergedComponentPropsRef:v}=wt(e),$=Ht(e,{mergedSize:r=>{const{size:d}=e;if(d)return d;const{mergedSize:h}=r||{};if(h?.value)return h.value;const f=v?.value?.ColorPicker?.size;return f||"medium"}}),{mergedSizeRef:K,mergedDisabledRef:Q}=$,{localeRef:T}=Bt("global"),ue=et("ColorPicker","-color-picker",br,yt,e,l);Ct(Te,{themeRef:ue,renderLabelRef:Ve(e,"renderLabel"),colorPickerSlots:t});const fe=z(e.defaultShow),Ee=Le(Ve(e,"show"),fe);function ge(r){const{onUpdateShow:d,"onUpdate:show":h}=e;d&&me(d,r),h&&me(h,r),fe.value=r}const{defaultValue:qe}=e,Ne=z(qe===void 0?qt(e.modes,e.showAlpha):qe),U=Le(Ve(e,"value"),Ne),J=z([U.value]),I=z(0),Ce=P(()=>pe(U.value)),{modes:rt}=e,M=z(pe(U.value)||rt[0]||"rgb");function nt(){const{modes:r}=e,{value:d}=M,h=r.findIndex(f=>f===d);~h?M.value=r[(h+1)%r.length]:M.value="rgb"}let A,_,ee,te,E,q,N,R;const ce=P(()=>{const{value:r}=U;if(!r)return null;switch(Ce.value){case"hsv":return Y(r);case"hsl":return[A,_,ee,R]=le(r),[...Ye(A,_,ee),R];case"rgb":case"hex":return[E,q,N,R]=D(r),[...ze(E,q,N),R]}}),X=P(()=>{const{value:r}=U;if(!r)return null;switch(Ce.value){case"rgb":case"hex":return D(r);case"hsv":return[A,_,te,R]=Y(r),[...L(A,_,te),R];case"hsl":return[A,_,ee,R]=le(r),[...Me(A,_,ee),R]}}),Se=P(()=>{const{value:r}=U;if(!r)return null;switch(Ce.value){case"hsl":return le(r);case"hsv":return[A,_,te,R]=Y(r),[...ye(A,_,te),R];case"rgb":case"hex":return[E,q,N,R]=D(r),[...Pe(E,q,N),R]}}),ot=P(()=>{switch(M.value){case"rgb":case"hex":return X.value;case"hsv":return ce.value;case"hsl":return Se.value}}),ve=z(0),Ue=z(1),$e=z([0,0]);function at(r,d){const{value:h}=ce,f=ve.value,m=h?h[3]:1;$e.value=[r,d];const{showAlpha:p}=e;switch(M.value){case"hsv":x((p?G:Fe)([f,r,d,m]),"cursor");break;case"hsl":x((p?F:De)([...ye(f,r,d),m]),"cursor");break;case"rgb":x((p?H:Ie)([...L(f,r,d),m]),"cursor");break;case"hex":x((p?j:he)([...L(f,r,d),m]),"cursor")}}function lt(r){ve.value=r;const{value:d}=ce;if(!d)return;const[,h,f,m]=d,{showAlpha:p}=e;switch(M.value){case"hsv":x((p?G:Fe)([r,h,f,m]),"cursor");break;case"rgb":x((p?H:Ie)([...L(r,h,f),m]),"cursor");break;case"hex":x((p?j:he)([...L(r,h,f),m]),"cursor");break;case"hsl":x((p?F:De)([...ye(r,h,f),m]),"cursor")}}function it(r){switch(M.value){case"hsv":[A,_,te]=ce.value,x(G([A,_,te,r]),"cursor");break;case"rgb":[E,q,N]=X.value,x(H([E,q,N,r]),"cursor");break;case"hex":[E,q,N]=X.value,x(j([E,q,N,r]),"cursor");break;case"hsl":[A,_,ee]=Se.value,x(F([A,_,ee,r]),"cursor")}Ue.value=r}function x(r,d){d==="cursor"?a=r:a=null;const{nTriggerFormChange:h,nTriggerFormInput:f}=$,{onUpdateValue:m,"onUpdate:value":p}=e;m&&me(m,r),p&&me(p,r),h(),f(),Ne.value=r}function st(r){x(r,"input"),Ft(re)}function re(r=!0){const{value:d}=U;if(d){const{nTriggerFormChange:h,nTriggerFormInput:f}=$,{onComplete:m}=e;m&&m(d);const{value:p}=J,{value:k}=I;r&&(p.splice(k+1,p.length,d),I.value=k+1),h(),f()}}function ut(){const{value:r}=I;r-1<0||(x(J.value[r-1],"input"),re(!1),I.value=r-1)}function ct(){const{value:r}=I;r<0||r+1>=J.value.length||(x(J.value[r+1],"input"),re(!1),I.value=r+1)}function dt(){x(null,"input");const{onClear:r}=e;r&&r(),ge(!1)}function ht(){const{value:r}=U,{onConfirm:d}=e;d&&d(r),ge(!1)}const pt=P(()=>I.value>=1),ft=P(()=>{const{value:r}=J;return r.length>1&&I.value<r.length-1});St(Ee,r=>{r||(J.value=[U.value],I.value=0)}),Je(()=>{if(!(a&&a===U.value)){const{value:r}=ce;r&&(ve.value=r[0],Ue.value=r[3],$e.value=[r[1],r[2]])}a=null});const Ae=P(()=>{const{value:r}=K,{common:{cubicBezierEaseInOut:d},self:{textColor:h,color:f,panelFontSize:m,boxShadow:p,border:k,borderRadius:ne,dividerColor:O,[je("height",r)]:Re,[je("fontSize",r)]:vt}}=ue.value;return{"--n-bezier":d,"--n-text-color":h,"--n-color":f,"--n-panel-font-size":m,"--n-font-size":vt,"--n-box-shadow":p,"--n-border":k,"--n-border-radius":ne,"--n-height":Re,"--n-divider-color":O}}),_e=s?Ut("color-picker",P(()=>K.value[0]),Ae,e):void 0;function gt(){const{value:r}=X,{value:d}=ve,{internalActions:h,modes:f,actions:m}=e,{value:p}=ue,{value:k}=l;return(()=>{const ne=We("550d4636453f407b");return u(),y("div",{class:c([`${k}-color-picker-panel`,_e?.themeClass.value]),onDragstart:ne[0]||(ne[0]=O=>{O.preventDefault()}),style:b(s?void 0:Ae.value)},[g("div",{class:c(`${k}-color-picker-control`)},[(u(),w(mr,{clsPrefix:k,rgba:r,displayedHue:d,displayedSv:$e.value,onUpdateSV:at,onComplete:re},null,8,["clsPrefix","rgba","displayedHue","displayedSv","onUpdateSV","onComplete"])),g("div",{class:c(`${k}-color-picker-preview`)},[g("div",{class:c(`${k}-color-picker-preview__sliders`)},[(u(),w(gr,{clsPrefix:k,hue:d,onUpdateHue:lt,onComplete:re},null,8,["clsPrefix","hue","onUpdateHue","onComplete"])),e.showAlpha?(u(),w(Zt,{key:0,clsPrefix:k,rgba:r,alpha:Ue.value,onUpdateAlpha:it,onComplete:re},null,8,["clsPrefix","rgba","alpha","onUpdateAlpha","onComplete"])):C(()=>null)],2),e.showPreview?(u(),w(cr,{key:0,clsPrefix:k,mode:M.value,color:X.value&&he(X.value),onUpdateColor:ne[1]||(ne[1]=O=>{x(O,"input")})},null,8,["clsPrefix","mode","color"])):C(()=>null)],2),(u(),w(rr,{clsPrefix:k,showAlpha:e.showAlpha,mode:M.value,modes:f,onUpdateMode:nt,value:U.value,valueArr:ot.value,onUpdateValue:st},null,8,["clsPrefix","showAlpha","mode","modes","onUpdateMode","value","valueArr","onUpdateValue"])),C(()=>e.swatches?.length&&(()=>{const O=We("1de0b88852ebf5cb");return u(),w(lr,{clsPrefix:k,mode:M.value,swatches:e.swatches,onUpdateColor:O[0]||(O[0]=Re=>{x(Re,"input")})},null,8,["clsPrefix","mode","swatches"])})())],2),m?.length?(u(),y("div",{key:0,class:c(`${k}-color-picker-action`)},[C(()=>m.includes("confirm")&&(u(),w(be,{size:"small",onClick:ht,theme:p.peers.Button,themeOverrides:p.peerOverrides.Button},{default:()=>T.value.confirm},1032,["onClick","theme","themeOverrides"]))),C(()=>m.includes("clear")&&(u(),w(be,{size:"small",onClick:dt,disabled:!U.value,theme:p.peers.Button,themeOverrides:p.peerOverrides.Button},{default:()=>T.value.clear},1032,["onClick","disabled","theme","themeOverrides"])))],2)):C(()=>null),t.action?(u(),y("div",{key:2,class:c(`${k}-color-picker-action`)},[C(()=>t.action?.())],2)):(u(),y(He,{key:3},[h?(u(),y("div",{key:0,class:c(`${k}-color-picker-action`)},[C(()=>h.includes("undo")&&(u(),w(be,{size:"small",onClick:ut,disabled:!pt.value,theme:p.peers.Button,themeOverrides:p.peerOverrides.Button},{default:()=>T.value.undo},1032,["onClick","disabled","theme","themeOverrides"]))),C(()=>h.includes("redo")&&(u(),w(be,{size:"small",onClick:ct,disabled:!ft.value,theme:p.peers.Button,themeOverrides:p.peerOverrides.Button},{default:()=>T.value.redo},1032,["onClick","disabled","theme","themeOverrides"])))],2)):C(()=>null)],64))],38)})()}return{mergedClsPrefix:l,namespace:i,hsla:Se,rgba:X,mergedShow:Ee,mergedDisabled:Q,isMounted:$t(),adjustedTo:Be(e),mergedValue:U,handleTriggerClick(){Q.value||ge(!0)},setTriggerRef:n,handleClickOutside(r){if(o instanceof Element){if(o.contains(Ke(r)))return}else if(o&&o.$el.contains(Ke(r)))return;ge(!1)},renderPanel:gt,cssVars:s?void 0:Ae,themeClass:_e?.themeClass,onRender:_e?.onRender}},render(){const{mergedClsPrefix:e,onRender:t}=this;return t?.(),u(),w(zt,null,{default:()=>[(u(),w(At,null,{default:()=>{const o=Xe(this.$attrs,{ref:this.setTriggerRef,value:this.mergedValue,style:this.cssVars,class:this.themeClass});return o.onClick=_t([this.mergedDisabled?void 0:this.handleTriggerClick,this.$attrs.onClick]),Rt(this.$slots.trigger,Vt(o,["value","onClick","ref"]),n=>n||(u(),w(sr,Xe(o,{clsPrefix:e,hsla:this.hsla,disabled:this.mergedDisabled}),null,16,["clsPrefix","hsla","disabled"])))}},1024)),(u(),w(Pt,{placement:this.placement,show:this.mergedShow,containerClass:this.namespace,teleportDisabled:this.adjustedTo===Be.tdkey,to:this.adjustedTo},{_:1,default:Ze(()=>(u(),w(Mt,{name:"fade-in-scale-up-transition",appear:this.isMounted},{_:1,default:Ze(()=>this.mergedShow?Dt(this.renderPanel(),[[It,this.handleClickOutside,void 0,{capture:!0}]]):null)},8,["appear"])))},8,["placement","show","containerClass","teleportDisabled","to"]))]},1024)}});export{$r as C};
