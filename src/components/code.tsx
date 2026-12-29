import { codeToHtml } from "shiki";
export async function Code({ code, lang, file }: { code: string; lang: string; file: string }) {
  const html = await codeToHtml(code, { lang, themes: { light: "github-light-default", dark: "github-dark-default" }, defaultColor: false });
  return (
    <figure className="panel min-w-0 overflow-hidden">
      <figcaption className="border-b border-line px-4 py-2 font-mono text-[13px] text-soft">{file}</figcaption>
      <div className="p-4" dangerouslySetInnerHTML={{ __html: html }} />
    </figure>
  );
}
