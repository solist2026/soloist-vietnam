'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

export default function VisaStickyButton() {
  const [visible, setVisible] = useState(false);
  const heroCtaRef = useRef(null);
  const footerCtaRef = useRef(null);

  useEffect(() => {
    const heroEl = document.getElementById('visa-hero-cta');
    const footerEl = document.getElementById('visa-footer-cta');

    if (!heroEl || !footerEl) return;

    heroCtaRef.current = heroEl;
    footerCtaRef.current = footerEl;

    const heroVisible = { current: true };
    const footerVisible = { current: false };

    function update() {
      setVisible(!heroVisible.current && !footerVisible.current);
    }

    const heroObserver = new IntersectionObserver(
      ([entry]) => {
        heroVisible.current = entry.isIntersecting;
        update();
      },
      { threshold: 0 }
    );

    const footerObserver = new IntersectionObserver(
      ([entry]) => {
        footerVisible.current = entry.isIntersecting;
        update();
      },
      { threshold: 0 }
    );

    heroObserver.observe(heroEl);
    footerObserver.observe(footerEl);

    return () => {
      heroObserver.disconnect();
      footerObserver.disconnect();
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className="fixed bottom-0 right-0 left-0 z-50 md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="bg-white border-t border-slate-200 shadow-2xl px-4 py-3">
        <Link
          href="/visa/apply"
          className="flex items-center justify-center gap-2 w-full bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white font-bold rounded-2xl transition-colors"
          style={{ minHeight: '52px', fontSize: '1rem' }}
        >
          <span>מתחילים בקשה לוויזה</span>
          <span>←</span>
        </Link>
      </div>
    </div>
  );
}
