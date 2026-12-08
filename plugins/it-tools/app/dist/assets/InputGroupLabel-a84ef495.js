import{E as k,aF as I,I as c,d as L,K as _,a$ as y,a as l,M as u,N as P,o as d,e as b,Q as g,R as p,S as $}from"./index-2790f63b.js";import{u as w}from"./use-form-item-c675dfd6.js";var E=k("input-group-label",`
 position: relative;
 user-select: none;
 -webkit-user-select: none;
 box-sizing: border-box;
 padding: 0 12px;
 display: inline-block;
 border-radius: var(--n-border-radius);
 background-color: var(--n-group-label-color);
 color: var(--n-group-label-text-color);
 font-size: var(--n-font-size);
 line-height: var(--n-height);
 height: var(--n-height);
 flex-shrink: 0;
 white-space: nowrap;
 transition: 
 color .3s var(--n-bezier),
 background-color .3s var(--n-bezier),
 box-shadow .3s var(--n-bezier);
`,[I("border",`
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 border-radius: inherit;
 border: var(--n-group-label-border);
 transition: border-color .3s var(--n-bezier);
 `)]);const T={...c.props,size:String,bordered:{type:Boolean,default:void 0}};var H=L({name:"InputGroupLabel",props:T,setup(e){const{mergedBorderedRef:h,mergedClsPrefixRef:n,inlineThemeDisabled:s,mergedComponentPropsRef:m}=_(e),f=c("Input","-input-group-label",E,y,e,n),{mergedSizeRef:i}=w(e,{mergedSize(r){if(e.size!==void 0)return e.size;if(r)return r.mergedSize.value;const o=m?.value?.Input?.size;return o||"medium"}}),t=l(()=>{const{value:r}=i,{common:{cubicBezierEaseInOut:o},self:{groupLabelColor:v,borderRadius:z,groupLabelTextColor:C,lineHeight:x,groupLabelBorder:R,[u("fontSize",r)]:B,[u("height",r)]:S}}=f.value;return{"--n-bezier":o,"--n-group-label-color":v,"--n-group-label-border":R,"--n-border-radius":z,"--n-group-label-text-color":C,"--n-font-size":B,"--n-line-height":x,"--n-height":S}}),a=s?P("input-group-label",l(()=>i.value[0]),t,e):void 0;return{mergedClsPrefix:n,mergedBordered:h,cssVars:s?void 0:t,themeClass:a?.themeClass,onRender:a?.onRender}},render(){const{mergedClsPrefix:e}=this;return this.onRender?.(),d(),b("div",{class:p([`${e}-input-group-label`,this.themeClass]),style:$(this.cssVars)},[g(()=>this.$slots.default?.()),this.mergedBordered?(d(),b("div",{key:0,class:p(`${e}-input-group-label__border`)},null,2)):g(()=>null)],6)}});export{H as I};
