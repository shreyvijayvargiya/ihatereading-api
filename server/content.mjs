import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { marked } from 'marked';
import { Frontmatter } from '../shared/schema.mjs';

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Markdown -> HTML. Raw HTML in content is escaped (content is data, not markup). Footnote refs become numbered superscripts. */
export function renderMarkdown(md) {
  const defs = [...md.matchAll(/^\[\^([^\]]+)\]:\s*(.+)$/gm)].map((m) => ({ key: m[1], text: m[2] }));
  const order = []; let body = md.replace(/^\[\^[^\]]+\]:.*$/gm, '');
  body = body.replace(/\[\^([^\]]+)\]/g, (_, k) => { if (!order.includes(k)) order.push(k); return `<sup><a href="#ref-${esc(k)}">${order.indexOf(k) + 1}</a></sup>`; });
  const renderer = new marked.Renderer();
  renderer.html = ({ text }) => (/^<\/?sup\b|^<\/?a\b/.test(text) ? text : esc(text));
  let html = marked.parse(body, { renderer, gfm: true });
  if (order.length) html += `<ol class="footnotes">${order.map((k) => `<li id="ref-${esc(k)}">${marked.parseInline(defs.find((d) => d.key === k)?.text ?? k)}</li>`).join('')}</ol>`;
  return html;
}

export function loadArticles(root = 'content') {
  const byId = new Map(); const problems = [];
  for (const file of walk(root).filter((f) => /\.mdx?$/.test(f))) {
    const { data, content } = matter(fs.readFileSync(file, 'utf8'));
    const fm = Frontmatter.safeParse(data);
    if (!fm.success) { problems.push(`${file}: ${fm.error.issues[0].message}`); continue; }
    byId.set(fm.data.id, { frontmatter: { ...fm.data, generated: !!data.generated }, markdown: content, file, html: null });
  }
  return { byId, problems, html(a) { return (a.html ??= renderMarkdown(a.markdown)); } };
}
