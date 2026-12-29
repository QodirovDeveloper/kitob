import { unzipSync } from "fflate";
import type { Block, Chapter, ParsedBook } from "../types";
import { chaptersFromHeadings, cleanText } from "./clean";
import { BookError } from "./errors";

/**
 * EPUB bu ichida HTML sahifalari bor ZIP fayl:
 *   META-INF/container.xml → OPF fayl → "spine" (sahifalar tartibi) → XHTML sahifalar.
 */
export function parseEpub(bytes: Uint8Array, fallbackTitle: string): ParsedBook {
  const files = unzipSync(bytes, {
    filter: (file) => /\.(xml|opf|ncx|x?html?)$/i.test(file.name),
  });
  const read = (path: string): string | undefined =>
    files[path] && new TextDecoder().decode(files[path]);

  const container = parseXml(read("META-INF/container.xml"));
  const opfPath = container?.querySelector("rootfile")?.getAttribute("full-path");
  const opf = opfPath ? parseXml(read(opfPath)) : undefined;
  if (!opfPath || !opf) throw new BookError("broken");
  if (isProtected(read("META-INF/encryption.xml"))) throw new BookError("drm");

  const manifest = new Map(
    byTag(opf, "item").map((item) => [
      item.getAttribute("id") ?? "",
      {
        path: resolvePath(opfPath, item.getAttribute("href") ?? ""),
        type: item.getAttribute("media-type") ?? "",
        properties: item.getAttribute("properties") ?? "",
      },
    ]),
  );
  const navPath = [...manifest.values()].find((item) => item.properties.split(" ").includes("nav"))?.path;
  const ncxPath = [...manifest.values()].find((item) => item.type === "application/x-dtbncx+xml")?.path;

  const blocks: Block[] = [];
  /** "sahifa.xhtml#id" → blok indeksi. Mundarija havolalari shu orqali topiladi. */
  const anchors = new Map<string, number>();

  for (const ref of byTag(opf, "itemref")) {
    const path = manifest.get(ref.getAttribute("idref") ?? "")?.path;
    if (!path || path === navPath || ref.getAttribute("linear") === "no") continue;
    const page = parseHtml(read(path));
    if (!page?.body) continue;
    anchors.set(path, blocks.length);
    collectBlocks(page.body, blocks, (id) => anchors.set(`${path}#${id}`, blocks.length));
  }
  if (!blocks.some((block) => block.kind === "text")) throw new BookError("empty");

  const chapters =
    chaptersFromNav(navPath, read, anchors) ?? chaptersFromNcx(ncxPath, read, anchors) ?? chaptersFromHeadings(blocks);

  return {
    title: cleanText(byTag(opf, "title")[0]?.textContent ?? "") || fallbackTitle,
    author: cleanText(byTag(opf, "creator")[0]?.textContent ?? "") || undefined,
    blocks,
    // Kitob oxiridagi bo'sh sahifaga ko'rsatgan bo'limlar kerak emas.
    chapters: chapters.filter((chapter) => chapter.block < blocks.length),
  };
}

const SKIP = new Set(["script", "style", "head", "svg", "img", "nav", "audio", "video", "template"]);
const BLOCK = new Set([
  "p", "div", "section", "article", "main", "header", "footer", "aside", "blockquote", "figure", "figcaption",
  "ul", "ol", "li", "dl", "dt", "dd", "table", "thead", "tbody", "tr", "pre", "hr", "body",
  "h1", "h2", "h3", "h4", "h5", "h6",
]);

/** Sahifani aylanib chiqib, har bir abzas va sarlavhani ketma-ket yig'adi. */
function collectBlocks(body: Element, blocks: Block[], onId: (id: string) => void) {
  let buffer = "";
  let kind: Block["kind"] = "text";

  const flush = () => {
    const text = cleanText(buffer);
    buffer = "";
    if (!text) return;
    blocks.push(kind === "heading" ? { kind, text: text.replace(/\n/g, " ") } : { kind, text });
  };

  const walk = (node: Node) => {
    if (node.nodeType === 3 || node.nodeType === 4) {
      buffer += (node.nodeValue ?? "").replace(/\s+/g, " ");
      return;
    }
    if (node.nodeType !== 1) return;
    const element = node as Element;
    const tag = element.localName.toLowerCase();
    if (SKIP.has(tag)) return;
    if (tag === "br") {
      buffer += "\n";
      return;
    }
    if (tag === "td" || tag === "th") buffer += " ";

    const isBlock = BLOCK.has(tag);
    if (isBlock) flush();
    if (element.id) onId(element.id);

    const outerKind = kind;
    if (/^h[1-4]$/.test(tag)) kind = "heading";
    element.childNodes.forEach(walk);
    if (isBlock) flush();
    kind = outerKind;
  };

  walk(body);
  flush();
}

type ReadFile = (path: string) => string | undefined;

/** EPUB 3 mundarijasi: <nav epub:type="toc">. */
function chaptersFromNav(path: string | undefined, read: ReadFile, anchors: Map<string, number>) {
  const page = path ? parseHtml(read(path)) : undefined;
  if (!path || !page) return undefined;
  const navs = byTag(page, "nav");
  const toc = navs.find((nav) => (nav.getAttribute("epub:type") ?? "").includes("toc")) ?? navs[0];
  if (!toc) return undefined;
  return toChapters(
    byTag(toc, "a").map((link) => [link.textContent, link.getAttribute("href")]),
    path,
    anchors,
  );
}

/** EPUB 2 mundarijasi: toc.ncx. */
function chaptersFromNcx(path: string | undefined, read: ReadFile, anchors: Map<string, number>) {
  const ncx = path ? parseXml(read(path)) : undefined;
  if (!path || !ncx) return undefined;
  return toChapters(
    byTag(ncx, "navPoint").map((point) => [
      byTag(point, "text")[0]?.textContent,
      byTag(point, "content")[0]?.getAttribute("src"),
    ]),
    path,
    anchors,
  );
}

function toChapters(
  links: [title: string | null | undefined, href: string | null | undefined][],
  basePath: string,
  anchors: Map<string, number>,
): Chapter[] | undefined {
  const chapters: Chapter[] = [];
  for (const [title, href] of links) {
    if (!title || !href) continue;
    const target = resolvePath(basePath, href);
    const block = anchors.get(target) ?? anchors.get(target.split("#")[0]);
    if (block !== undefined) chapters.push({ title: cleanText(title).replace(/\n/g, " "), block });
  }
  chapters.sort((a, b) => a.block - b.block);
  return chapters.length > 0 ? chapters : undefined;
}

/** Shriftlarni yashirish himoya emas; undan boshqa shifrlash bo'lsa, kitobni ocholmaymiz. */
function isProtected(encryption: string | undefined): boolean {
  if (!encryption) return false;
  const doc = parseXml(encryption);
  return byTag(doc, "EncryptedData").some((data) => {
    const method = byTag(data, "EncryptionMethod")[0]?.getAttribute("Algorithm") ?? "";
    return !/embedding|enc#RC/i.test(method);
  });
}

function parseXml(source: string | undefined): Document | undefined {
  if (!source) return undefined;
  const doc = new DOMParser().parseFromString(source.replace(/^\uFEFF/, "").trimStart(), "application/xml");
  return doc.getElementsByTagName("parsererror").length > 0 ? undefined : doc;
}

/** Avval qat'iy XHTML, xato bo'lsa (masalan &nbsp; tufayli) oddiy HTML sifatida o'qiymiz. */
function parseHtml(source: string | undefined): Document | undefined {
  if (!source) return undefined;
  const doc = new DOMParser().parseFromString(source.replace(/^\uFEFF/, "").trimStart(), "application/xhtml+xml");
  if (doc.getElementsByTagName("parsererror").length === 0 && doc.body) return doc;
  return new DOMParser().parseFromString(source, "text/html");
}

/** Prefiksli teglarni ham (dc:title, opf:item) topadi. */
function byTag(root: Document | Element | undefined, name: string): Element[] {
  return root ? [...root.getElementsByTagNameNS("*", name)] : [];
}

function resolvePath(from: string, href: string): string {
  const [path, hash] = href.split("#");
  const parts = path ? from.split("/").slice(0, -1) : from.split("/");
  for (const part of safeDecode(path).split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return parts.join("/") + (hash ? `#${safeDecode(hash)}` : "");
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
