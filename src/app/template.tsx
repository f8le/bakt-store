// يُعاد إنشاؤه عند كل تنقل فتعمل حركة دخول خفيفة (Fade + حركة رأسية 6px) دون تأخير المحتوى أو إعاقة الرجوع/التقدّم
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
