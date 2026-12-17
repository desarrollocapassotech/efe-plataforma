import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

/**
 * Cuerpo de un informe en Markdown. Misma presentación que en el admin (`apps/admin`,
 * `components/informes/MarkdownInforme.tsx`): si cambia una, cambiar la otra.
 * Sin HTML crudo (react-markdown no lo interpreta) y sin imágenes por ahora.
 */
const componentes: Components = {
  h1: ({ children }) => <h2 className="mt-6 text-xl font-semibold first:mt-0">{children}</h2>,
  h2: ({ children }) => <h2 className="mt-6 text-lg font-semibold first:mt-0">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-5 text-base font-semibold first:mt-0">{children}</h3>,
  h4: ({ children }) => <h4 className="mt-4 text-sm font-semibold first:mt-0">{children}</h4>,
  p: ({ children }) => <p className="mt-3 leading-relaxed first:mt-0">{children}</p>,
  ul: ({ children }) => <ul className="mt-3 list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="mt-3 list-decimal space-y-1 pl-5">{children}</ol>,
  blockquote: ({ children }) => (
    <blockquote className="mt-3 border-l-2 border-gold bg-gold/10 px-3 py-2">{children}</blockquote>
  ),
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary underline underline-offset-4"
    >
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full border-collapse border border-border text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-border bg-muted px-2 py-1.5 text-left font-medium">{children}</th>
  ),
  td: ({ children }) => (
    <td className="border border-border px-2 py-1.5 tabular-nums">{children}</td>
  ),
  hr: () => <hr className="my-6 border-border" />,
  code: ({ children }) => <code className="bg-muted px-1 text-[0.9em]">{children}</code>,
};

export const MarkdownInforme = ({ texto }: { texto: string }) => (
  <div className="text-sm text-foreground">
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={componentes}
      disallowedElements={['img']}
      unwrapDisallowed
    >
      {texto}
    </ReactMarkdown>
  </div>
);
