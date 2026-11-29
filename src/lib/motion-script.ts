// سكربت صغير يُحقن في <head>: يفعّل الظهور عند التمرير قبل اكتمال تحميل React، فلا ينتظر المحتوى الـ hydration.
// إن لم يدعم المتصفح IntersectionObserver أو حدث خطأ، لا تُضاف فئة js ويبقى كل المحتوى ظاهرًا.
export const MOTION_SCRIPT = `(function(){try{
var d=document,h=d.documentElement;
if(!('IntersectionObserver' in window))return;
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('is-in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -6% 0px',threshold:0.06});
function add(n){if(n.nodeType!==1)return;if(n.classList.contains('reveal')&&!n.classList.contains('is-in'))io.observe(n);var l=n.querySelectorAll?n.querySelectorAll('.reveal:not(.is-in)'):[];for(var i=0;i<l.length;i++)io.observe(l[i])}
new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var a=ms[i].addedNodes;for(var j=0;j<a.length;j++)add(a[j])}}).observe(d,{childList:true,subtree:true});
d.addEventListener('DOMContentLoaded',function(){add(d.documentElement)});
h.classList.add('js');
}catch(e){}})();`;
