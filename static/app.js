/* 蓝色大肥鱼 · 人设指令 —— 页面脚本
 * 1. 拉取 README.md，按受控 Markdown 子集渲染到 <article>
 * 2. 生成目录、阅读进度、复制全文、回到顶部
 */
const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function inline(s) {
  let t = esc(s);
  t = t.replace(/`([^`]+)`/g, "<code>$1</code>");
  t = t.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img class="shot" alt="$1" src="$2" loading="lazy">');
  t = t.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  return t;
}

function render(md) {
  // 首屏标题与副标题由页面 hero 承担，正文从这里开始
  md = md.replace(/^#[^\n]*\n+/, "");
  md = md.replace(/^\*\*[^\n]*\*\*\s*\n+/, "");
  md = md.replace(/^---[^\n]*\n+/, "");

  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  const heads = [];
  let i = 0;
  let skippedTitle = false;

  while (i < lines.length) {
    const line = lines[i];

    // 代码块
    if (/^```/.test(line)) {
      const lang = line.slice(3).trim();
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(
        `<pre><code${lang ? ` class="language-${lang}"` : ""}>${esc(buf.join("\n"))}</code></pre>`
      );
      continue;
    }

    // 标题
    let m = line.match(/^(#{1,4})\s+(.*)$/);
    if (m) {
      const lvl = m[1].length;
      const text = m[2].trim();
      if (lvl === 1) {
        skippedTitle = true;
        i++;
        continue;
      }
      if (lvl === 2) {
        const id = `sec${heads.length + 1}`;
        heads.push({ id, text: text.replace(/[*`]/g, "") });
        out.push(`<h2 id="${id}">${inline(text)}<a class="anchor" href="#${id}">#</a></h2>`);
      } else {
        out.push(`<h${lvl}>${inline(text)}</h${lvl}>`);
      }
      i++;
      continue;
    }

    // 分隔线
    if (/^---+\s*$/.test(line)) {
      if (skippedTitle && out.length === 0) { i++; continue; }
      out.push("<hr>");
      i++;
      continue;
    }

    // 表格
    if (/^\|/.test(line) && /^\|[\s:|-]+\|?\s*$/.test(lines[i + 1] || "")) {
      const cells = (row) =>
        row.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const head = cells(line);
      i += 2;
      const body = [];
      while (i < lines.length && /^\|/.test(lines[i])) body.push(cells(lines[i++]));
      out.push(
        "<table><thead><tr>" +
          head.map((c) => `<th>${inline(c)}</th>`).join("") +
          "</tr></thead><tbody>" +
          body.map((r) => "<tr>" + r.map((c) => `<td>${inline(c)}</td>`).join("") + "</tr>").join("") +
          "</tbody></table>"
      );
      continue;
    }

    // 图片段（含紧随其后、隔一个空行的图注）
    m = line.match(/^!\[([^\]]*)\]\(([^)]+)\)\s*$/);
    if (m) {
      let cap = "";
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      const capM = (lines[j] || "").match(/^\*\*(图：.*?)\*\*\s*$/);
      if (capM) {
        cap = capM[1];
        i = j;
      }
      out.push(
        `<figure class="fig"><img class="shot" alt="${esc(m[1])}" src="${m[2]}" loading="lazy">` +
          (cap ? `<figcaption>${inline(cap)}</figcaption>` : "") +
          "</figure>"
      );
      i++;
      continue;
    }

    // 有序列表
    if (/^\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s+/, ""));
        i++;
      }
      out.push("<ol>" + items.map((t) => `<li>${inline(t)}</li>`).join("") + "</ol>");
      continue;
    }

    // 无序列表
    if (/^[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^[-*]\s+/, ""));
        i++;
      }
      out.push("<ul>" + items.map((t) => `<li>${inline(t)}</li>`).join("") + "</ul>");
      continue;
    }

    // 空行
    if (!line.trim()) { i++; continue; }

    // 段落（合并连续行）
    const buf = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s|```|\||[-*]\s|\d+\.\s|!\[|---)/.test(lines[i])
    ) {
      buf.push(lines[i++]);
    }
    const text = buf.join("");
    let cls = "";
    if (/^\*\*社区传说，不是事实\*\*/.test(text)) cls = "warn";
    else if (text === "人设是表达方式，不是降低交付标准的理由。") cls = "closer";
    else if (/^(别人提起就按这段讲|前[五六七]条属于总原则范围)/.test(text)) cls = "hint";
    out.push(cls ? `<div class="${cls}"><p>${inline(text)}</p></div>` : `<p>${inline(text)}</p>`);
  }

  return { html: out.join("\n"), heads };
}

/* ---------- 页面交互 ---------- */
const bar = document.querySelector(".progress");
const toTop = document.getElementById("toTop");
const onScroll = () => {
  const h = document.documentElement;
  const p = h.scrollTop / (h.scrollHeight - h.clientHeight || 1);
  bar.style.width = p * 100 + "%";
  toTop.classList.toggle("on", h.scrollTop > 600);
};
addEventListener("scroll", onScroll, { passive: true });
onScroll();
toTop.onclick = () => scrollTo({ top: 0, behavior: "smooth" });

const toast = (msg) => {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("on");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove("on"), 1900);
};

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  return new Promise((res, rej) => {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;opacity:0;top:0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); res(); } catch (e) { rej(e); }
    ta.remove();
  });
}

document.getElementById("copyBtn")?.addEventListener("click", async () => {
  try {
    const res = await fetch("README.md", { cache: "no-store" });
    if (!res.ok) throw new Error("fetch failed");
    await copyText(await res.text());
    toast("已复制全文，去粘贴给模型吧");
  } catch (e) {
    toast("复制失败，请打开 README.md 手动复制");
  }
});

/* 统计数字按 README 现算，改稿后不用手工对数 */
function syncChips(md) {
  const chars = md.length;
  const toks = Math.round(chars / 1.565 / 100) * 100;
  const secs = (md.match(/^## /gm) || []).length;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set("chipChars", chars.toLocaleString("zh-CN") + " 字符");
  set("chipTok", "约 " + toks.toLocaleString("zh-CN") + " tokens");
  set("chipSec", secs + " 节 · 完整人设");
}

/* ---------- 启动 ---------- */
(async () => {
  const article = document.getElementById("doc");
  const tocBox = document.getElementById("toc");
  try {
    const res = await fetch("README.md", { cache: "no-store" });
    if (!res.ok) throw new Error("README 读取失败");
    const md = await res.text();
    syncChips(md);
    const { html, heads } = render(md);
    article.innerHTML = html;
    tocBox.innerHTML = heads
      .map(
        (h, n) =>
          `<a href="#${h.id}"><span>${String(n + 1).padStart(2, "0")}</span>${esc(h.text)}</a>`
      )
      .join("");
    document.getElementById("loading")?.remove();
    onScroll();
  } catch (e) {
    article.innerHTML =
      '<p class="hint">正文加载失败，请直接查看仓库里的 <a href="README.md">README.md</a>。</p>';
    document.getElementById("loading")?.remove();
  }
})();
