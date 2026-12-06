(() => {
  "use strict";
  const maxBatchBytes = 15 * 1024 * 1024;
  const maxPhotoBytes = 3 * 1024 * 1024;
  const jpegPrefix = "data:image/jpeg;base64,";
  const filenames = /^journal-\d{8}T\d{9}Z-[a-f0-9]{8}\.json$/;
  const ids = /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/;
  const covers = new Set(["alley", "cover-prince", "cover-submarine", "cover-seaside", "cover-days", "cover-journey", "cover-monument"]);

  function field(value, length, required = false) {
    if (value == null && !required) return "";
    if (typeof value !== "string" || value.length > length || (required && !value.trim())) {
      throw new Error("记录文本无效");
    }
    return value.trim();
  }

  function photo(value) {
    if (value == null || value === "") return "";
    if (typeof value !== "string") throw new Error("图片字段无效");
    const builtin = /^(?:\.\/|\/)?assets\/([a-z-]+)\.jpg$/.exec(value);
    if (builtin && covers.has(builtin[1])) return "./assets/" + builtin[1] + ".jpg";
    if (!value.startsWith(jpegPrefix) || value.length > jpegPrefix.length + Math.ceil(maxPhotoBytes / 3) * 4) {
      throw new Error("图片格式无效");
    }
    const bytes = atob(value.slice(jpegPrefix.length));
    if (bytes.length < 5 || bytes.length > maxPhotoBytes || !bytes.startsWith("\xff\xd8\xff") || !bytes.endsWith("\xff\xd9")) {
      throw new Error("JPEG 图片无效");
    }
    return value;
  }

  function record(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw) || typeof raw.id !== "string" || !ids.test(raw.id)) {
      throw new Error("记录编号无效");
    }
    const { id, section, date } = raw;
    if (!["daily", "shelf", "research"].includes(section)) throw new Error("栏目无效");
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("日期无效");
    const utc = new Date(date + "T00:00:00.000Z");
    if (!Number.isFinite(utc.valueOf()) || utc.toISOString().slice(0, 10) !== date) throw new Error("日期无效");
    const category = field(raw.category, 80);
    if (section === "shelf" && !["book", "film", "game"].includes(category)) throw new Error("作品分类无效");
    const workId = field(raw.workId, 96);
    if (workId && (section !== "daily" || !ids.test(workId))) throw new Error("关联作品无效");
    if (raw.sample != null && typeof raw.sample !== "boolean") throw new Error("示例标志无效");
    return {
      id, section, date, category, workId, image: photo(raw.image),
      title: field(raw.title, 240, true), note: field(raw.note, 2000, true),
      body: field(raw.body, 40000), sample: raw.sample === true
    };
  }

  async function getJson(url, limit) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(url, { cache: "no-cache", redirect: "error", signal: controller.signal });
      if (!response.ok || Number(response.headers.get("content-length")) > limit) throw new Error("读取失败");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      const chunks = [];
      let size = 0;
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > limit) {
          await reader.cancel();
          throw new Error("文件过大");
        }
        chunks.push(decoder.decode(part.value, { stream: true }));
      }
      chunks.push(decoder.decode());
      return JSON.parse(chunks.join(""));
    } finally {
      controller.abort();
      clearTimeout(timer);
    }
  }

  function validBatch(batch) {
    if (batch?.format !== "journal-public-batch" || batch.version !== 1 || !Array.isArray(batch.entries)) return false;
    if (typeof batch.exportedAt !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(batch.exportedAt)) return false;
    const stamp = new Date(batch.exportedAt);
    return Number.isFinite(stamp.valueOf()) && stamp.toISOString() === batch.exportedAt;
  }

  async function load() {
    const warnings = [];
    if (location.protocol === "file:") return { entries: [], warnings };
    let index;
    try {
      index = await getJson("./updates/index.json", 1024 * 1024);
      if (!Array.isArray(index)) throw new Error("发布索引无效");
    } catch {
      return { entries: [], warnings: ["暂时无法读取发布目录，请稍后刷新。"] };
    }
    const names = [...new Set(index.filter(name => typeof name === "string" && filenames.test(name)))];
    let incomplete = index.some(name => typeof name !== "string" || !filenames.test(name));
    let next = 0;
    const latest = new Map();
    async function readNext() {
      while (next < names.length) {
        const name = names[next++];
        try {
          const batch = await getJson("./updates/" + name, maxBatchBytes);
          if (!validBatch(batch)) throw new Error("发布文件无效");
          for (const raw of batch.entries) {
            let entry;
            try { entry = record(raw); } catch { incomplete = true; continue; }
            const previous = latest.get(entry.id);
            if (!previous || batch.exportedAt > previous.date || (batch.exportedAt === previous.date && name >= previous.name)) {
              latest.set(entry.id, { entry, date: batch.exportedAt, name });
            }
          }
        } catch {
          incomplete = true;
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(3, names.length) }, readNext));
    if (incomplete) warnings.push("部分发布记录未能读取，已显示可用内容。");
    return { entries: Array.from(latest.values(), item => item.entry), warnings };
  }

  window.PublicJournalBatches = Object.freeze({ load });
})();
