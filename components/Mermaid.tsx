"use client";

import { useEffect, useId, useState } from "react";

/** Draws a Mermaid diagram. If the syntax is broken, it shows the source instead. */
export function Mermaid({ chart }: { chart: string }) {
  const id = `mermaid-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [svg, setSvg] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const dark = window.matchMedia("(prefers-color-scheme: dark)");

    async function draw() {
      try {
        // Loaded on demand: it's large and only this page needs it.
        const { default: mermaid } = await import("mermaid");
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          suppressErrorRendering: true,
          theme: dark.matches ? "dark" : "neutral",
          fontFamily: "inherit",
        });
        const result = await mermaid.render(id, chart);
        if (cancelled) return;
        setSvg(result.svg);
        setFailed(false);
      } catch {
        if (!cancelled) setFailed(true);
      }
    }

    void draw();
    dark.addEventListener("change", draw);
    return () => {
      cancelled = true;
      dark.removeEventListener("change", draw);
    };
  }, [chart, id]);

  if (failed) {
    return (
      <figure>
        <figcaption className="text-sm text-danger">
          This diagram has a syntax error. Here’s its source.
        </figcaption>
        <pre tabIndex={0}>{chart}</pre>
      </figure>
    );
  }
  if (!svg) return <p className="text-sm text-muted">Drawing diagram…</p>;
  return (
    <div
      role="img"
      aria-label="Diagram"
      className="doc-scroll"
      // Mermaid sanitises its output when securityLevel is "strict".
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
