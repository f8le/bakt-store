'use client';
import { useEffect, useState } from 'react';
import Icon from './Icon';
import { motionOK } from './motion';

/** زر الرجوع لأعلى الصفحة: يظهر بعد النزول شاشة تقريبًا، مقابل زر الاستراحة */
export default function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const f = () => setShow(window.scrollY > window.innerHeight * 0.9);
    f(); window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);
  return (
    <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: motionOK() ? 'smooth' : 'auto' })} aria-label="الرجوع لأعلى الصفحة" title="الرجوع لأعلى الصفحة"
      className={`back-top float-fab to-top fixed start-5 z-20 grid h-12 w-12 place-items-center rounded-full border border-neutral-200 bg-surface text-neutral-900 shadow-lg shadow-black/20 hover:border-brand ${show ? '' : 'pointer-events-none invisible opacity-0'}`}>
      <Icon name="arrow-up" />
    </button>
  );
}
