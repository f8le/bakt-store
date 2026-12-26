import { linkify } from '@/lib/store-content';

/** نص متعدد الأسطر من الأدمن مع روابط قابلة للضغط (بلا HTML) */
export default function RichText({ text, className = '' }: { text: string; className?: string }) {
  return (
    <p className={`whitespace-pre-line break-words leading-8 ${className}`}>
      {linkify(text).map((t, i) => t.href
        ? <a key={i} href={t.href} target="_blank" rel="noopener noreferrer" className="break-all text-accent underline underline-offset-4"><bdi dir="ltr">{t.text}</bdi></a>
        : t.text)}
    </p>
  );
}
