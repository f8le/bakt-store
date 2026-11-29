#!/usr/bin/env python3
"""اختبار قبول الواجهة في متصفح حقيقي (Playwright/Chromium) مقابل Supabase وهمي.
المتطلبات: pip install playwright && playwright install chromium ؛ npm i axe-core ؛ وبناء التطبيق بـ:
  NEXT_PUBLIC_SITE_URL=http://localhost:3100 NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=<40 حرفًا> npx next build
التشغيل: APP_DIR=/path/to/project python3 tests/browser/ui_test.py
"""
import json, base64, subprocess, time, os, signal, urllib.request, urllib.error
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.environ.get('APP_DIR', '/tmp/apptest'); SHOTS = os.environ.get('SHOTS', '/tmp/shots')
B = 'http://localhost:3100'
O = {k: f'00000000-0000-4000-8000-00000000000{i}' for i, k in enumerate(['pending', 'paidwait', 'ok', 'fulfail', 'failed', 'refund'], 1)}
os.makedirs(SHOTS, exist_ok=True)
env = dict(os.environ, NEXT_PUBLIC_SITE_URL=B, NEXT_PUBLIC_SUPABASE_URL='http://127.0.0.1:54321', NEXT_PUBLIC_SUPABASE_ANON_KEY='a' * 40, SUPABASE_SERVICE_ROLE_KEY='s' * 40,
           MOYASAR_SECRET_KEY='sk_test_123456789', MOYASAR_PUBLISHABLE_KEY='pk_test_123456789', MOYASAR_WEBHOOK_SECRET='whsec_test_0123456789abcdef')
# كل خادم في مجموعة عمليات مستقلة حتى نوقفه مع أبنائه (next-server) في النهاية
mock = subprocess.Popen(['node', os.path.join(HERE, 'mock-supabase.js')], env=dict(env, CREATE_DELAY='900'), start_new_session=True)
nxt = subprocess.Popen(['npx', 'next', 'start', '-p', '3100'], cwd=APP, env=env, stdout=open(os.path.join(SHOTS, 'next.log'), 'w'), stderr=subprocess.STDOUT, start_new_session=True)
for _ in range(60):
    try: urllib.request.urlopen(B + '/robots.txt', timeout=2); break
    except Exception: time.sleep(1)

def cookie(tok):
    s = {'access_token': tok, 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 3600, 'refresh_token': 'r',
         'user': {'id': 'x', 'aud': 'authenticated', 'role': 'authenticated', 'app_metadata': {}, 'user_metadata': {}, 'created_at': '2025-01-01'}}
    return {'name': 'sb-127-auth-token', 'value': 'base64-' + base64.urlsafe_b64encode(json.dumps(s).encode()).decode().rstrip('='), 'url': B}
CUST, ADMIN = cookie('cust-tok'), cookie('admin-tok')
results = []; fails = []
def ok(name, cond, extra=''):
    results.append((name, bool(cond), extra))
    if not cond: fails.append(name)
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''), flush=True)

# أخطاء شبكة البيئة المعزولة فقط (لا وصول لـ CDN خارجي مثل Moyasar)، وليست أخطاء في الكود
IGNORE = ('moyasar', 'ERR_NAME_NOT_RESOLVED', 'ERR_INTERNET_DISCONNECTED', 'ERR_TUNNEL_CONNECTION_FAILED', 'fonts.g')
INIT = "window.__cls=0;try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:'layout-shift',buffered:true})}catch(e){}"
SECTIONS = os.environ.get('SECTIONS', '1,2,3,4,5,6,7,8,9,10').split(',')
def sec(n, title):
    print(f'\n===== {n}) {title} =====', flush=True); return str(n) in SECTIONS

try:
  with sync_playwright() as p:
    br = p.chromium.launch()
    def ctx(w, h, cookies=None, **kw):
        c = br.new_context(viewport={'width': w, 'height': h}, locale='ar-SA', **kw)
        if cookies: c.add_cookies(cookies)
        c.add_init_script(INIT); return c
    def visit(page, path, wait=900):
        errs = []
        page.on('console', lambda m: errs.append(m.text) if m.type == 'error' and not any(i in m.text for i in IGNORE) else None)
        page.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        r = page.goto(B + path, wait_until='load'); page.wait_for_timeout(wait); return r, errs

    if sec(1, 'كل الصفحات: الحالة، أخطاء Console، تجاوز أفقي، CLS'):
        pages_c = ['/', '/products', '/products?c=subs', '/products?q=اشتراك', '/products?q=zzzz', '/products/p1', '/products/p3', '/login', '/signup', '/forgot-password',
                   '/account', '/account/products', '/terms', '/faq'] + [f'/orders/{v}' for v in O.values()] + [f'/pay/{O["pending"]}']
        pages_a = ['/admin', '/admin/products', '/admin/products/new', '/admin/inventory', '/admin/orders', '/admin/customers', '/admin/audit']
        for vp, (w, h) in {'mobile': (390, 844), 'desktop': (1280, 800)}.items():
            for who, cks, pgs in [('cust', [CUST], pages_c), ('admin', [ADMIN], pages_a)]:
                c = ctx(w, h, cks, has_touch=(vp == 'mobile'), is_mobile=(vp == 'mobile')); pg = c.new_page(); bad = []
                for path in pgs:
                    r, errs = visit(pg, path, 700)
                    H = pg.evaluate('document.documentElement.scrollHeight')
                    for y in range(0, H, 500): pg.evaluate(f'window.scrollTo(0,{y})'); pg.wait_for_timeout(60)
                    pg.wait_for_timeout(400)
                    ov = pg.evaluate('document.documentElement.scrollWidth - window.innerWidth'); cls = pg.evaluate('window.__cls'); st = r.status if r else 0
                    if st >= 500 or errs or ov > 1 or cls > 0.1: bad.append((path, st, errs[:2], ov, round(cls, 3)))
                    if (vp == 'mobile' and path in ('/', '/products', '/products/p1', '/login', f'/orders/{O["ok"]}', '/account/products')) or (vp == 'desktop' and path in ('/', '/products/p1', '/admin', '/admin/products')):
                        pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(500); pg.screenshot(path=f'{SHOTS}/{vp}_{who}_{path.strip("/").replace("/", "_").replace("?", "_") or "home"}.png')
                c.close()
                ok(f'{vp}/{who}: {len(pgs)} صفحة بلا 5xx ولا أخطاء Console ولا تجاوز أفقي ولا CLS>0.1', not bad, str(bad[:3]))

    if sec(2, 'القائمة والتنقل (جوال)'):
        c = ctx(390, 844, [CUST], has_touch=True, is_mobile=True); pg = c.new_page(); visit(pg, '/')
        h0 = pg.evaluate("document.querySelector('header.nav').getBoundingClientRect().height")
        ok('النافبار ظاهر وارتفاعه 64px', h0 in (64, 65), h0)
        pg.evaluate('window.scrollTo(0,300)'); pg.wait_for_timeout(500)
        ok('الخلفية الزجاجية تُفعَّل عند التمرير', pg.get_attribute('header.nav', 'data-scrolled') == 'true')
        ok('ارتفاع النافبار لا يتغير عند التمرير', pg.evaluate("document.querySelector('header.nav').getBoundingClientRect().height") == h0)
        pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(400)
        ok('القائمة مغلقة افتراضيًا وغير قابلة للتركيز', pg.get_attribute('#mobile-menu', 'data-open') == 'false' and pg.evaluate("document.querySelector('#mobile-menu').inert") is True)
        pg.click('button[aria-controls="mobile-menu"]'); pg.wait_for_timeout(450)
        ok('الضغط على الزر يفتح القائمة (aria-expanded=true)', pg.get_attribute('button[aria-controls="mobile-menu"]', 'aria-expanded') == 'true' and pg.get_attribute('#mobile-menu', 'data-open') == 'true')
        ok('عناصر القائمة ظاهرة وقابلة للنقر', pg.locator('#mobile-menu a').first.is_visible() and pg.evaluate("getComputedStyle(document.querySelector('#mobile-menu')).opacity") == '1')
        pg.screenshot(path=f'{SHOTS}/mobile_menu_open.png')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(450)
        ok('Escape يغلق القائمة ويعيد التركيز للزر', pg.get_attribute('#mobile-menu', 'data-open') == 'false' and pg.evaluate("document.activeElement.getAttribute('aria-controls')") == 'mobile-menu')
        pg.click('button[aria-controls="mobile-menu"]'); pg.wait_for_timeout(350); pg.mouse.click(200, 600); pg.wait_for_timeout(450)
        ok('الضغط خارج القائمة يغلقها', pg.get_attribute('#mobile-menu', 'data-open') == 'false')
        pg.click('button[aria-controls="mobile-menu"]'); pg.wait_for_timeout(350); pg.click('#mobile-menu a[href="/products"]'); pg.wait_for_url('**/products'); pg.wait_for_timeout(500)
        ok('اختيار رابط ينقل للصفحة ويغلق القائمة', pg.url.endswith('/products') and pg.get_attribute('#mobile-menu', 'data-open') == 'false')
        pg.go_back(); pg.wait_for_timeout(600); ok('زر الرجوع يعمل', pg.url.rstrip('/') == B)
        pg.go_forward(); pg.wait_for_timeout(600); ok('زر التقدّم يعمل', pg.url.endswith('/products'))
        c.close()
        # التخطيط المتجاوب: الأدوات (Tailwind) يجب أن تغلب أنماط المكوّنات
        c = ctx(1280, 800, [CUST]); pg = c.new_page(); visit(pg, '/', 500)
        ok('الكمبيوتر: زر القائمة (همبرغر) مخفي', not pg.locator('button[aria-controls="mobile-menu"]').is_visible())
        ok('الكمبيوتر: روابط التنقل ظاهرة', pg.locator('nav[aria-label="التنقل الرئيسي"]').is_visible())
        LUM = "(el=>{const c=getComputedStyle(el).color.match(/[\\d.]+/g).map(Number);return (0.2126*c[0]+0.7152*c[1]+0.0722*c[2])/255})"
        ok('نص الزر الثانوي في الهيرو فاتح (ليس بلون الخلفية)', pg.evaluate(f"{LUM}(document.querySelector('.hero a.btn-ghost'))") > 0.8)
        c.close()
        c = ctx(390, 844, [CUST], has_touch=True, is_mobile=True); pg = c.new_page(); visit(pg, '/', 500)
        ok('الجوال: روابط سطح المكتب مخفية وزر القائمة ظاهر', not pg.locator('nav[aria-label="التنقل الرئيسي"]').is_visible() and pg.locator('button[aria-controls="mobile-menu"]').is_visible())
        pg.click('button[aria-controls="mobile-menu"]'); pg.wait_for_timeout(450)
        ok('روابط قائمة الجوال فاتحة اللون ومقروءة', pg.evaluate("(()=>{const c=getComputedStyle(document.querySelector('#mobile-menu a')).color.match(/[\\d.]+/g).map(Number);return (0.2126*c[0]+0.7152*c[1]+0.0722*c[2])/255})()") > 0.5)
        visit(pg, '/products', 900)
        ok('الأسعار داخل البطاقات غير مقصوصة على الجوال', pg.evaluate("[...document.querySelectorAll('a.card-lift')].every(c=>{const r=c.getBoundingClientRect();return [...c.querySelectorAll('s, .font-bold')].every(e=>{const b=e.getBoundingClientRect();return b.left>=r.left-1&&b.right<=r.right+1})})"))
        c.close()
        c = ctx(1280, 800, [ADMIN]); pg = c.new_page(); visit(pg, '/admin/products', 900)
        w = pg.evaluate("document.querySelector('input[aria-label=\"اسم التصنيف\"]').getBoundingClientRect().width")
        ok('أدوات العرض تغلب المكوّنات (حقل التصنيف بعرض w-48 = 192px)', abs(w - 192) < 2, w)
        c.close()

    if sec(3, 'البطاقات والبحث والتصنيفات'):
        c = ctx(1280, 800, [CUST]); pg = c.new_page(); visit(pg, '/products', 1200)
        cards = pg.locator('a.card-lift'); ok('البطاقات تظهر (6 منتجات)', cards.count() == 6, cards.count())
        ok('البطاقات في أعلى الصفحة تظهر خلال ثانية (is-in)', pg.evaluate("[...document.querySelectorAll('.reveal')].slice(0,4).every(e=>e.classList.contains('is-in'))"))
        cards.first.hover(); pg.wait_for_timeout(500)
        tf = pg.evaluate("getComputedStyle(document.querySelector('a.card-lift')).transform")
        ok('Hover lift على الكمبيوتر (ارتفاع ~4px)', tf != 'none' and '-4' in tf, tf)
        ok('الصورة تكبر عند Hover', pg.evaluate("getComputedStyle(document.querySelector('a.card-lift .zoom')).transform") != 'none')
        ok('النص الطويل لا يتجاوز البطاقة', pg.evaluate("[...document.querySelectorAll('a.card-lift')].every(c=>c.scrollWidth<=c.clientWidth+1)"))
        pg.fill('input[name=q]', 'اشتراك'); pg.wait_for_timeout(200)
        ok('زر مسح البحث يظهر عند الكتابة', pg.locator('button[aria-label="مسح البحث"]').is_visible())
        pg.press('input[name=q]', 'Enter'); pg.wait_for_url('**q=*'); pg.wait_for_timeout(900)
        ok('البحث ينتقل (SPA) وتظهر النتائج', pg.locator('a.card-lift').count() == 2 and 'q=' in pg.url, pg.locator('a.card-lift').count())
        ok('عدد النتائج يُعلَن للقارئ (role=status)', pg.locator('p[role=status]').count() == 1)
        pg.click('button[aria-label="مسح البحث"]'); pg.wait_for_url(lambda u: 'q=' not in u); pg.wait_for_timeout(900)
        ok('مسح البحث يعيد كل المنتجات ويفرغ الحقل', pg.locator('a.card-lift').count() == 6 and pg.input_value('input[name=q]') == '')
        pg.click('a.chip:has-text("ألعاب")'); pg.wait_for_url('**c=games'); pg.wait_for_timeout(800)
        ok('التصنيف النشط محدد ومُعلَن (aria-current) والنتائج مفلترة', pg.get_attribute('a.chip[data-active=true]', 'aria-current') == 'page' and pg.locator('a.card-lift').count() == 1)
        visit(pg, '/products?q=zzzz', 500); ok('حالة النتائج الفارغة أنيقة', pg.locator('text=لا توجد نتائج').count() >= 1)
        c.close()

    if sec(4, 'الهيرو والظهور عند التمرير والتوهج'):
        c = ctx(1280, 800, [CUST]); pg = c.new_page(); visit(pg, '/', 1200)
        ok('العنوان الرئيسي والأزرار ظاهرة فورًا', pg.locator('h1').is_visible() and pg.locator('a.btn:has-text("تصفّح المنتجات")').is_visible())
        ok('الزر الرئيسي غير مغطى بأي عنصر', pg.evaluate("(()=>{const b=document.querySelector('a.btn');const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()"))
        ok('الطبقات الزخرفية لا تلتقط الضغط', pg.evaluate("getComputedStyle(document.querySelector('.hero-glow')).pointerEvents") == 'none')
        pg.mouse.move(900, 300); pg.wait_for_timeout(200); pg.mouse.move(1000, 350); pg.wait_for_timeout(300)
        px = pg.evaluate("getComputedStyle(document.querySelector('.hero')).getPropertyValue('--px')")
        ok('Parallax: المؤشر يغيّر --px على الكمبيوتر', abs(float(px or 0)) > 0.05, px)
        ok('التوهج يتحرك (animation نشطة)', pg.evaluate("getComputedStyle(document.querySelector('.hero-glow .g1')).animationName") == 'drift-a')
        pg.evaluate('window.scrollTo(0,1400)'); pg.wait_for_timeout(700)
        ok('الحركة تتوقف خارج الشاشة', pg.get_attribute('.hero', 'data-paused') == 'true' and pg.evaluate("getComputedStyle(document.querySelector('.hero-glow .g1')).animationPlayState") == 'paused')
        c.close()
        c = ctx(390, 844, [CUST], has_touch=True, is_mobile=True); pg = c.new_page(); visit(pg, '/', 800)
        pg.touchscreen.tap(200, 200); pg.wait_for_timeout(300)
        ok('Parallax معطّل على اللمس', float(pg.evaluate("getComputedStyle(document.querySelector('.hero')).getPropertyValue('--px') || '0'") or 0) == 0)
        below = pg.evaluate("document.querySelectorAll('.reveal:not(.is-in)').length")
        pg.evaluate('window.scrollTo(0, document.body.scrollHeight)'); pg.wait_for_timeout(900)
        after = pg.evaluate("document.querySelectorAll('.reveal:not(.is-in)').length")
        ok('الظهور عند التمرير يعمل', below > 0 and after < below, f'{below}->{after}')
        c.close()

    if sec(5, 'صفحة المنتج وزر الشراء (منع النقر المتكرر) وصفحة الدفع'):
        c = ctx(390, 844, [CUST], has_touch=True, is_mobile=True); pg = c.new_page(); visit(pg, '/products/p1', 1000)
        reqs = []; pg.on('request', lambda r: reqs.append(r) if '/api/checkout' in r.url and r.method == 'POST' else None)
        ok('حالة التوفر نصية وأيقونة (لا لون فقط)', pg.locator('text=متوفر').count() >= 1)
        pg.click('button[aria-label="زيادة الكمية"]'); pg.click('button[aria-label="زيادة الكمية"]'); pg.wait_for_timeout(500)
        ok('زيادة الكمية تحدّث العدد والإجمالي (3 × 50)', pg.inner_text('output') == '3' and '150' in pg.inner_text('span.bump.text-2xl'), pg.inner_text('span.bump.text-2xl'))
        pg.click('button[aria-label="تقليل الكمية"]'); pg.wait_for_timeout(300); ok('تقليل الكمية يعمل (2)', pg.inner_text('output') == '2')
        pg.click('button[aria-label="تقليل الكمية"]'); pg.wait_for_timeout(200); ok('زر التقليل معطّل عند 1', pg.is_disabled('button[aria-label="تقليل الكمية"]'))
        pg.click('button:has-text("اشترِ الآن")')
        for _ in range(3):
            try: pg.click('button.btn[aria-busy=true]', force=True, timeout=300, no_wait_after=True)
            except Exception: pass
        pg.wait_for_timeout(150)
        ok('أثناء الإنشاء: الزر معطّل ويعرض مؤشر تحميل', pg.locator('button.btn[aria-busy=true] .spinner').count() == 1 and pg.is_disabled('button.btn[aria-busy=true]'))
        pg.wait_for_url('**/pay/**', timeout=6000)
        ok('نقرات متكررة = طلب واحد فقط إلى /api/checkout', len(reqs) == 1, len(reqs))
        ok('Idempotency-Key (UUID) ومنتج وكمية فقط بلا سعر من الواجهة', len(reqs) == 1 and len(reqs[0].headers.get('idempotency-key', '')) == 36 and json.loads(reqs[0].post_data).keys() == {'productId', 'quantity'})
        pg.wait_for_timeout(600)
        ok('صفحة الدفع: مؤشر المراحل والمرحلة الحالية «الدفع»', pg.locator('ol[aria-label="مراحل الطلب"]').count() == 1 and 'الدفع' in pg.locator('[aria-current=step]').inner_text())
        ok('صفحة الدفع لا تعرض أي نجاح', pg.locator('text=تم الدفع').count() == 0 and pg.locator('.check-path').count() == 0)
        pg2 = c.new_page()
        pg2.route('**/cdn.moyasar.com/**/moyasar.css', lambda r: r.fulfill(body='', content_type='text/css'))
        pg2.route('**/cdn.moyasar.com/**/moyasar.js', lambda r: r.fulfill(content_type='text/javascript', body="window.Moyasar={init:function(c){window.__cfg=c;setTimeout(function(){document.querySelector(c.element).innerHTML='<form><input placeholder=\"Card\"/></form>'},1500)}}"))
        pg2.goto(B + f'/pay/{O["pending"]}'); pg2.wait_for_timeout(500)
        ok('هيكل تحميل نموذج الدفع ظاهر قبل ظهور النموذج', pg2.locator('.pay-light .skeleton').count() >= 3)
        pg2.screenshot(path=f'{SHOTS}/mobile_pay_loading.png'); pg2.wait_for_timeout(2200)
        ok('بعد ظهور النموذج يختفي الهيكل ويظهر الحقل', pg2.locator('.pay-light .skeleton').count() == 0 and pg2.locator('.mysr-form input').count() == 1)
        cfg = pg2.evaluate('window.__cfg')
        ok('إعدادات Moyasar.init لم تتغير (المبلغ من DB، SAR، creditcard، metadata، callback)', cfg and cfg['amount'] == 5000 and cfg['currency'] == 'SAR' and cfg['methods'] == ['creditcard'] and cfg['metadata'] == {'order_id': O['pending']} and cfg['callback_url'].endswith('/orders/' + O['pending']) and cfg['publishable_api_key'] == 'pk_test_123456789', cfg)
        pg2.close()
        pg3 = c.new_page(); pg3.route('**/cdn.moyasar.com/**', lambda r: r.abort()); pg3.goto(B + f'/pay/{O["pending"]}'); pg3.wait_for_timeout(1500)
        ok('تعذّر تحميل Moyasar يعرض رسالة خطأ واضحة', pg3.locator('text=تعذّر تحميل نموذج الدفع').count() == 1); pg3.close()
        visit(pg, '/products/p3', 600); ok('منتج نافد: الزر معطّل', pg.is_disabled('button:has-text("غير متوفر حاليًا")'))
        c.close()

    if sec(6, 'حالات الطلب: النجاح لا يظهر إلا من الحالة الحقيقية'):
        c = ctx(390, 844, [CUST]); pg = c.new_page()
        exp = {'pending': ('بانتظار تأكيد الدفع', False), 'paidwait': ('جارٍ تسليم طلبك', False), 'ok': ('تم الدفع وتسليم طلبك', True),
               'fulfail': ('تعذّر التسليم تلقائيًا', False), 'failed': ('فشلت عملية الدفع', False), 'refund': ('تم استرداد المبلغ', False)}
        for k, (txt, success) in exp.items():
            visit(pg, f'/orders/{O[k]}', 700); has = pg.locator('h1').inner_text()
            ok(f'الطلب [{k}]: العنوان صحيح', txt in has, has)
            ok(f'الطلب [{k}]: أيقونة النجاح {"ظاهرة" if success else "غير ظاهرة"}', (pg.locator('.check-path').count() == 1) == success)
        visit(pg, f'/orders/{O["fulfail"]}', 500); ok('فشل التسليم يعرض بيانات التواصل', pg.locator('text=f8le').count() >= 1)
        visit(pg, f'/orders/{O["ok"]}', 700); pg.screenshot(path=f'{SHOTS}/mobile_order_success.png')
        visit(pg, '/orders/not-a-uuid', 300); ok('رقم طلب غير صالح → 404', pg.locator('text=الصفحة غير موجودة').count() == 1)
        c.close()

    if sec(7, 'الإشعارات والنوافذ (الإدارة)'):
        c = ctx(1280, 800, [ADMIN]); pg = c.new_page(); visit(pg, '/admin/products', 1200)
        dels = []; pg.on('request', lambda r: dels.append(r.url) if r.method in ('PATCH', 'DELETE') else None)
        btn = pg.locator('button:has-text("حذف")').first; btn.click(); pg.wait_for_timeout(450)
        ok('نافذة التأكيد تفتح (role=alertdialog, aria-modal)', pg.locator('[role=alertdialog][aria-modal=true]').count() == 1)
        ok('التركيز ينتقل لزر الإلغاء', pg.evaluate("document.activeElement.textContent.trim()") == 'إلغاء')
        pg.keyboard.press('Tab'); pg.keyboard.press('Tab'); pg.keyboard.press('Tab')
        ok('Tab محبوس داخل النافذة', pg.evaluate("document.querySelector('[role=alertdialog]').contains(document.activeElement)"))
        pg.screenshot(path=f'{SHOTS}/desktop_admin_dialog.png')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(450)
        ok('Escape يغلق النافذة ولا يُحذف شيء', pg.locator('[role=alertdialog]').count() == 0 and not dels)
        ok('التركيز يعود لزر الحذف', pg.evaluate("document.activeElement.textContent.trim()") == 'حذف')
        btn.click(); pg.wait_for_timeout(400); pg.click('button:has-text("إلغاء")'); pg.wait_for_timeout(450)
        ok('زر الإلغاء يغلق ولا يحذف', pg.locator('[role=alertdialog]').count() == 0 and not dels)
        btn.click(); pg.wait_for_timeout(400); pg.locator('[role=alertdialog] button:has-text("حذف")').click(); pg.wait_for_timeout(900)
        ok('التأكيد ينفّذ طلب حذف واحدًا فقط', len(dels) == 1, dels)
        ok('إشعار النجاح يظهر', pg.locator('.toast:has-text("تم الحذف")').count() == 1)
        pg.screenshot(path=f'{SHOTS}/desktop_admin_toast.png'); pg.wait_for_timeout(4500)
        ok('الإشعار يختفي تلقائيًا', pg.locator('.toast').count() == 0)
        c.close()
        c = ctx(390, 844, [ADMIN], has_touch=True, is_mobile=True); pg = c.new_page(); visit(pg, '/admin/products', 1000)
        pg.locator('button:has-text("حذف")').first.click(); pg.wait_for_timeout(400); pg.locator('[role=alertdialog] button:has-text("حذف")').click(); pg.wait_for_timeout(700)
        box = pg.evaluate("(()=>{const t=document.querySelector('.toast').getBoundingClientRect();const h=document.querySelector('header.nav').getBoundingClientRect();return [t.top,h.bottom,t.bottom,innerHeight]})()")
        ok('الإشعار على الجوال أسفل النافبار وأعلى الشاشة (لا يغطي أزرار الأسفل)', box[0] >= box[1] - 1 and box[2] < box[3] / 2, box)
        c.close()

    if sec(8, 'تقليل الحركة، بدون JavaScript، وLTR'):
        c = ctx(390, 844, [CUST], reduced_motion='reduce', has_touch=True, is_mobile=True); pg = c.new_page(); visit(pg, '/products', 600)
        ok('تقليل الحركة: كل العناصر ظاهرة فورًا', pg.evaluate("[...document.querySelectorAll('.reveal')].every(e=>getComputedStyle(e).opacity==='1')"))
        ok('تقليل الحركة: مدة الأنيميشن شبه صفرية', pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.anim-rise')).animationDuration)") < 0.01)
        pg.click('button[aria-controls="mobile-menu"]'); pg.wait_for_timeout(100)
        ok('تقليل الحركة: القائمة تعمل', pg.get_attribute('#mobile-menu', 'data-open') == 'true')
        visit(pg, f'/orders/{O["pending"]}', 400)
        ok('تقليل الحركة: المؤشر نبض بطيء بدل الدوران', pg.evaluate("getComputedStyle(document.querySelector('.spinner')).animationName") == 'pulse-soft')
        visit(pg, '/', 400); ok('تقليل الحركة: لا انتقال للتوهج/Parallax', pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.hero-glow')).transitionDuration)") < 0.01)
        c.close()
        c = ctx(390, 844, [CUST], java_script_enabled=False); pg = c.new_page(); pg.goto(B + '/products'); pg.wait_for_timeout(500)
        ok('بدون JavaScript: كل المنتجات ظاهرة', pg.evaluate("document.querySelectorAll('.reveal').length")==6 and pg.evaluate("[...document.querySelectorAll('.reveal')].every(e=>getComputedStyle(e).opacity==='1')"))
        pg.goto(B + '/'); ok('بدون JavaScript: العنوان الرئيسي ظاهر', pg.locator('h1').is_visible()); c.close()
        c = ctx(1280, 800, [CUST]); pg = c.new_page(); visit(pg, '/products', 600); pg.evaluate("document.documentElement.dir='ltr'"); pg.wait_for_timeout(300)
        ok('LTR: لا تجاوز أفقي', pg.evaluate('document.documentElement.scrollWidth - innerWidth') <= 1); c.close()

    if sec(9, 'إمكانية الوصول (axe-core) في الوضع الداكن'):
        axe = open(os.path.join(APP, 'node_modules/axe-core/axe.min.js')).read()
        RUN = "axe.run({runOnly:['wcag2a','wcag2aa']}).then(r=>r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,t:v.nodes[0].target[0],h:(v.nodes[0].failureSummary||'').slice(0,160)})))"
        bad = {}
        for who, cks, vp, pgs in [('cust', [CUST], (390, 844), ['/', '/products', '/products/p1', '/login', '/signup', f'/orders/{O["ok"]}', f'/orders/{O["pending"]}', '/account', '/account/products', '/terms']),
                                  ('admin', [ADMIN], (1280, 800), ['/admin', '/admin/products', '/admin/orders', '/admin/products/new'])]:
            c = ctx(*vp, cks); pg = c.new_page()
            for path in pgs:
                visit(pg, path, 700); pg.evaluate('document.querySelectorAll(".reveal").forEach(e=>e.classList.add("is-in"))'); pg.wait_for_timeout(700)
                pg.evaluate(axe); r = [v for v in pg.evaluate(RUN) if v['impact'] in ('serious', 'critical')]
                if r: bad[path] = r
            c.close()
        ok('axe: لا مخالفات serious/critical (WCAG A/AA) في 14 صفحة', not bad, json.dumps(bad, ensure_ascii=False)[:1500])
    br.close()

  if sec(10, 'الأمان لم يتأثر'):
    class NoRedir(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a, **k): return None
    op = urllib.request.build_opener(NoRedir)
    def req(path, method='GET', headers=None, data=None):
        r = urllib.request.Request(B + path, method=method, headers=headers or {}, data=data)
        try: return op.open(r, timeout=10).status
        except urllib.error.HTTPError as e: return e.code
    ck = lambda c: {'Cookie': f"{c['name']}={c['value']}"}
    ok('/account بلا دخول → 307', req('/account') == 307); ok('/pay/<id> بلا دخول → 307', req(f'/pay/{O["pending"]}') == 307)
    ok('/admin بلا دخول → 307', req('/admin') == 307); ok('/admin للعميل العادي → 404', req('/admin', headers=ck(CUST)) == 404)
    ok('/admin/products للعميل → 404', req('/admin/products', headers=ck(CUST)) == 404)
    J = {'Content-Type': 'application/json', 'Origin': B}
    ok('API الإدارة بلا دخول → 401', req('/api/admin/products', 'POST', J, b'{}') == 401)
    ok('API الإدارة للعميل → 403', req('/api/admin/products', 'POST', dict(J, **ck(CUST)), b'{}') == 403)
    ok('API الإدارة من موقع آخر → 403', req('/api/admin/products', 'POST', dict(J, Origin='https://evil.com', **ck(ADMIN)), b'{}') == 403)
    ok('/api/checkout من موقع آخر → 403', req('/api/checkout', 'POST', dict(J, Origin='https://evil.com', **ck(CUST)), b'{}') == 403)
    ok('/api/checkout بلا دخول → 401', req('/api/checkout', 'POST', J, b'{}') == 401)
    ok('Webhook بسر خاطئ → 401', req('/api/webhooks/moyasar', 'POST', {}, b'{"id":"e","type":"payment_paid","secret_token":"bad"}') == 401)
    ok('/api/health يعمل', req('/api/health') == 200)
finally:
    for proc in (mock, nxt):
        try: os.killpg(proc.pid, signal.SIGTERM)
        except ProcessLookupError: pass
print(f'\n===== النتيجة: {sum(1 for r in results if r[1])} نجح | {len(fails)} فشل من {len(results)} =====')
for f in fails: print(' -', f)
