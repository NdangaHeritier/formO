"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Global not-found surface. The attempted path is shown verbatim so the wrong
 * turn is explicit; the numerals are the page's single authored motion moment.
 */
export default function NotFound() {
  const pathname = usePathname() || "/";

  return (
    <section className="relative flex min-h-[68vh] w-full items-center justify-center overflow-hidden px-4 py-16 sm:px-6">
      <style>{`
        .formo-404-spectrum {
          color: #7a6540;
          /* Sampled from the FormO colored brand mark, deepened to keep large
             text above 3:1 on both the paper and black canvases. */
          background-image: linear-gradient(
            90deg,
            #6f5b33 0%,
            #8a7448 33%,
            #7a6540 66%,
            #6f5b33 100%
          );
          background-size: 300% 100%;
          background-position: 0 0;
        }
        @supports (-webkit-background-clip: text) or (background-clip: text) {
          .formo-404-spectrum {
            -webkit-background-clip: text;
            background-clip: text;
            color: transparent;
            animation: formo-404-sweep 16s linear infinite;
          }
        }
        @keyframes formo-404-sweep {
          to { background-position: 300% 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .formo-404-spectrum { animation: none; background-position: 0 0; }
        }
      `}</style>

      <Image
        src="/Assets/formo-coloured.png"
        alt=""
        aria-hidden="true"
        width={420}
        height={420}
        className="pointer-events-none absolute right-5 bottom-8 -z-0 h-16 w-16 max-w-none opacity-20 sm:right-8 sm:bottom-12 sm:h-20 sm:w-20"
      />

      <div className="relative z-10 flex w-full max-w-2xl flex-col items-center text-center">
        <div className="relative h-14 w-14">
          <Image
            src="/Assets/formo-dark.png"
            alt="FormO"
            width={56}
            height={56}
            className="h-14 w-14 dark:hidden"
            priority
          />
          <Image
            src="/Assets/formo.png"
            alt=""
            aria-hidden="true"
            width={56}
            height={56}
            className="hidden h-14 w-14 dark:block"
            priority
          />
        </div>

        <div
          aria-hidden="true"
          className={`formo-404-spectrum mt-8 font-sans text-[clamp(4.25rem,18vw,6rem)] leading-none font-semibold tracking-[-0.04em] tabular-nums`}
        >
          404
        </div>

        <h1 className="mt-8 text-2xl font-semibold tracking-[-0.02em] text-zinc-900 dark:text-zinc-100">
          That page isn&apos;t here.
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          This address doesn&apos;t match anything in FormO. It may have moved, or it never existed.
        </p>

        <code
          className="mt-5 block max-w-full truncate rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
          title={pathname}
        >
          {pathname}
        </code>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
          <Link
            href="/"
            className="rounded-md font-semibold text-zinc-900 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2 dark:text-zinc-100 dark:focus-visible:ring-zinc-100 dark:focus-visible:ring-offset-zinc-950"
          >
            Back to home
          </Link>
          <Link
            href="/docs"
            className="rounded-md font-semibold text-zinc-600 outline-none hover:text-zinc-900 hover:underline focus-visible:ring-2 focus-visible:ring-zinc-600 focus-visible:ring-offset-2 dark:text-zinc-400 dark:hover:text-zinc-100 dark:focus-visible:ring-zinc-400 dark:focus-visible:ring-offset-zinc-950"
          >
            Browse docs
          </Link>
        </div>
      </div>
    </section>
  );
}
