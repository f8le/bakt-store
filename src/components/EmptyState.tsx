import Link from 'next/link';

/** صفحة فارغة برسمة من Icons8 (ذكر المصدر شرط الرخصة المجانية). الخلفية فاتحة دائمًا: خطوط الرسمة سوداء فلا تظهر على الداكن */
export default function EmptyState({ image, width, height, title, children }: { image: string; width: number; height: number; title: string; children?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-5 px-6 py-10 text-center">
      <div className="grid h-56 w-56 place-items-center rounded-full bg-[#e6faee]">
        <img src={image} alt="" width={width} height={height} className="[filter:hue-rotate(-45deg)_saturate(1.15)]" />
      </div>
      <div className="space-y-1.5">
        <p className="text-xl font-bold">{title}</p>
        {children && <p className="text-sm text-neutral-500">{children}</p>}
      </div>
      <Link href="/products" className="btn">تصفّح المنتجات</Link>
      <a href="https://icons8.com" target="_blank" rel="noopener noreferrer" className="text-[11px] text-neutral-500 hover:underline">الرسمة من Icons8</a>
    </div>
  );
}
