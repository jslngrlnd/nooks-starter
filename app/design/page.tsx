import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Metadata } from "next";
import { isValidElement } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Mermaid } from "@/components/Mermaid";

export const metadata: Metadata = { title: "Design" };

const components: Components = {
  pre({ children }) {
    if (
      isValidElement<{ className?: string; children?: unknown }>(children) &&
      children.props.className?.includes("language-mermaid")
    ) {
      return <Mermaid chart={String(children.props.children).trim()} />;
    }
    return <pre tabIndex={0}>{children}</pre>;
  },
  table({ children }) {
    return (
      <div className="doc-scroll" tabIndex={0} role="group" aria-label="Table">
        <table>{children}</table>
      </div>
    );
  },
};

/** Read at build time, so a deployed page shows the doc as it was at deploy. */
async function readDesignDoc() {
  try {
    return (await readFile(path.join(process.cwd(), "docs/design.md"), "utf8")).trim();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return "";
    throw error;
  }
}

export default async function DesignPage() {
  const markdown = await readDesignDoc();
  if (!markdown) {
    return (
      <div className="py-16 text-center">
        <h1 className="font-medium">No design doc yet</h1>
        <p className="mt-1 text-sm text-muted">
          Add one at <code className="font-mono">docs/design.md</code> and it shows up here.
        </p>
      </div>
    );
  }
  return (
    <article className="doc">
      <Markdown remarkPlugins={[remarkGfm]} components={components}>
        {markdown}
      </Markdown>
    </article>
  );
}
