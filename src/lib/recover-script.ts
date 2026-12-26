/**
 * سكربت صغير داخل الصفحة نفسها. أثناء نشر نسخة جديدة قد يستلم العميل صفحة تطلب ملفات CSS/JS لم تعد (أو لم تصبح) موجودة،
 * فتظهر بلا تصميم أو برسالة «Application error». عندها يعيد التحميل تلقائيًا: 3 محاولات كحد أقصى خلال دقيقة، ثم يترك الصفحة كما هي.
 */
export const RECOVER_SCRIPT = `(function(){var K='bakt-recover',busy=false,D=document.documentElement;
function get(){try{var s=JSON.parse(sessionStorage.getItem(K));return s&&Date.now()-s.t<60000?s:{n:0,t:Date.now()}}catch(e){return null}}
function go(){if(busy)return;var s=get();if(!s||s.n>=3)return;busy=true;try{sessionStorage.setItem(K,JSON.stringify({n:s.n+1,t:s.t}))}catch(e){return}
D.style.visibility='hidden';setTimeout(function(){location.reload()},[800,2500,5000][s.n])}
addEventListener('error',function(e){var t=e.target,u=t&&(t.tagName==='SCRIPT'?t.src:t.tagName==='LINK'&&t.rel==='stylesheet'?t.href:'');if(u&&u.indexOf('/_next/static/')>-1)go()},true);
addEventListener('load',function(){if(!getComputedStyle(D).getPropertyValue('--color-brand').trim())go()})})()`;
