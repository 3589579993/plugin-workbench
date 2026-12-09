/**
 * 桌宠的样子：首页模块和桌面上的桌宠共用这一份。以后换成图片，只改这里。
 * 张嘴（.gulp）平时藏着，给 .cat 加上 open / eat 时露出来。
 */
(function (global) {
  'use strict';
const WEAR = {
  none: '', bow: '<g fill="#D9665B"><path d="M60 69 46 62v14zM60 69l14-7v14z"/><circle cx="60" cy="69" r="4"/></g>',
  scarf: '<path d="M36 63Q60 76 84 63V71Q60 84 36 71Z" fill="#C8544B"/><path d="M72 72l9-3 4 20-9 2z" fill="#B5463E"/>',
  glasses: '<g fill="none" stroke="#3A2C25" stroke-width="2.200"><circle cx="45" cy="42" r="9.500"/><circle cx="75" cy="42" r="9.500"/><path d="M54.500 41q5.500-3 11 0"/></g>',
  crown: '<path d="M44 16 41 0l10 7 9-11 9 11 10-7-3 16z" fill="#E8B84A"/><circle cx="60" cy="10" r="2.400" fill="#D9665B"/>'
};
const catSvg = outfit => `<svg viewBox="0 0 120 100" aria-hidden="true"><path class="tail" d="M88 86C112 88 114 66 106 56" fill="none" stroke="#E3A667" stroke-width="9" stroke-linecap="round"/><path d="M28 68C32 57 44 52 60 52S94 64 93 88Q93 97 84 97H36Q27 97 27 88C26 76 27 70 28 68Z" fill="#F2BE83"/><path d="M46 96C44 78 52 70 60 70S76 78 74 96Z" fill="#FFF4E4"/><path d="M29 34 31 8Q32 5 35 7L52 20H68L85 7Q88 5 89 8L91 34Z" fill="#F2BE83"/><path d="M35 14V24L44 20ZM85 14V24L76 20Z" fill="#E79A86"/><rect x="26" y="16" width="68" height="50" rx="25" fill="#F2BE83"/><path d="M60 17v9M50 18l1.500 7M70 18l-1.500 7" stroke="#D9924E" stroke-width="3" stroke-linecap="round"/><ellipse cx="60" cy="52" rx="15" ry="10" fill="#FFF4E4"/><g class="look"><ellipse class="eye" cx="45" cy="42" rx="3.600" ry="4.600" fill="#3A2C25"/><ellipse class="eye" cx="75" cy="42" rx="3.600" ry="4.600" fill="#3A2C25"/></g><g class="shut" fill="none" stroke="#3A2C25" stroke-width="2" stroke-linecap="round"><path d="M40 42q5 4 10 0M70 42q5 4 10 0"/></g><path d="M57.500 47.500h5L60 50Z" fill="#C8705F"/><path class="mouth" d="M55 53q2.500 3 5 0q2.500 3 5 0" fill="none" stroke="#3A2C25" stroke-width="1.600" stroke-linecap="round"/><path class="gulp" d="M51 52.500Q60 50 69 52.500Q68 66 60 66Q52 66 51 52.500Z" fill="#7A3A34"/><path class="gulp" d="M54.500 61.500Q60 58 65.500 61.500Q63 65.500 60 65.500Q57 65.500 54.500 61.500Z" fill="#E5847A"/><circle cx="36" cy="51" r="4.500" fill="#EE9C83" opacity=".5"/><circle cx="84" cy="51" r="4.500" fill="#EE9C83" opacity=".5"/><ellipse cx="47" cy="94" rx="9" ry="5" fill="#FFF4E4"/><ellipse cx="73" cy="94" rx="9" ry="5" fill="#FFF4E4"/>${WEAR[outfit] || ''}<text class="zz" x="94" y="14" font-size="15" fill="#8A8072">z</text></svg>`;
  global.PetArt = { WEAR, catSvg };
})(window);
