"use client";

import { useEffect, useState } from "react";

export type TocItem = { id: string; title: string };

/**
 * Indice laterale di /docs. Evidenzia la sezione che si sta leggendo:
 * l'ultima il cui titolo è passato sopra il primo terzo della finestra.
 */
export default function DocsToc({ items }: { items: TocItem[] }) {
  const [activeId, setActiveId] = useState(items[0]?.id);

  useEffect(() => {
    const headings = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);

    function update() {
      const threshold = window.innerHeight / 3;
      let current = headings[0]?.id;
      for (const el of headings) {
        if (el.getBoundingClientRect().top <= threshold) current = el.id;
      }
      setActiveId(current);
    }

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [items]);

  return (
    <nav aria-label="Indice della documentazione">
      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">In questa pagina</p>
      <ul className="mt-3 space-y-0.5 border-l border-zinc-200 dark:border-zinc-800">
        {items.map((item) => {
          const active = item.id === activeId;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={active ? "location" : undefined}
                className={`-ml-px block border-l py-1.5 pl-4 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:focus-visible:outline-zinc-100 ${
                  active
                    ? "border-[#d92d20] text-zinc-900 dark:border-[#f97066] dark:text-zinc-100"
                    : "border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                }`}
              >
                {item.title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
