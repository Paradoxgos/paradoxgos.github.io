(() => {
  "use strict";
  const sectionNames = { daily: "日常", shelf: "书影游", research: "研究", about: "关于" };
  const types = { book: "书籍", film: "影视", game: "游戏" };
  const home = document.getElementById("main-content");
  let entries = [];
  let loading = true;
  let filter = "all";
  function el(tag, cls, value) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value !== undefined) node.textContent = value;
    return node;
  }
  function link(text, href, cls) {
    const node = el("a", cls, text);
    node.href = href;
    return node;
  }
  function button(label, callback, cls) {
    const node = el("button", cls, label);
    node.type = "button";
    node.addEventListener("click", callback);
    return node;
  }
  function route() {
    const [section, id] = location.hash.slice(1).split("/").filter(Boolean);
    return { section: Object.hasOwn(sectionNames, section) ? section : "daily", id: id || "" };
  }
  const path = (section, id) => "#/" + section + (id ? "/" + id : "");
  const list = (section) => entries.filter(x => x.section === section).sort((a,b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, "zh-CN"));
  function dateText(date, withYear = false) {
    const [y, m, d] = date.split("-").map(Number);
    return (withYear ? y + " 年 " : "") + m + " 月 " + d + " 日";
  }
  function time(entry, year = false) {
    const node = el("time", "entry-date", dateText(entry.date, year));
    node.dateTime = entry.date;
    return node;
  }
  function imagePath(ref) {
    return typeof ref === "string" && (ref.startsWith("./assets/") || ref.startsWith("data:image/jpeg;base64,")) ? ref : "";
  }
  function img(entry, css, eager = false) {
    const node = el("img", css);
    node.src = imagePath(entry.image);
    node.alt = entry.image === "./assets/alley.jpg" ? "梧桐树影落在老街砖墙和停靠的自行车上" : "";
    node.loading = eager ? "eager" : "lazy";
    node.decoding = "async";
    return node;
  }
  function sample(entry) { return entry.sample ? el("span","sample","示例") : null; }
  function metadata(entry, full = false) {
    const node = el("div","metadata");
    node.append(time(entry, full));
    const mark = sample(entry); if (mark) node.append(mark);
    return node;
  }
  function shelfLink(entry) {
    const work = entries.find(x => x.section === "shelf" && x.id === entry.workId);
    return work ? link(types[work.category] + " · " + work.title, path("shelf", work.id), "work-link") : null;
  }
  function bar(content) {
    const node = el("div", "toolbar");
    node.append(content);
    return node;
  }
  function archiveLabel(records) {
    if (!records.length) return "";
    return records[0].date.slice(0, 4) + " 年";
  }
  function daily() {
    const records = list("daily");
    home.append(bar(el("span","archive-label",archiveLabel(records))));
    for (const [i, e] of records.entries()) {
      if (i === 0 && e.image) {
        const wrap = el("article","lead-story");
        const frame = link("",path("daily",e.id),"lead-image");
        frame.setAttribute("aria-label","阅读《" + e.title + "》"); frame.append(img(e,"",true));
        const text = el("div","lead-text");
        const title = el("h2"); title.append(link(e.title,path("daily",e.id)));
        text.append(metadata(e,true), title, el("p","lead-note",e.note));
        const related = shelfLink(e); if (related) text.append(related);
        wrap.append(frame,text); home.append(wrap);
      } else {
        const row = el("article","daily-row");
        const text = el("div","row-content");
        const h = el("h2"); h.append(link(e.title,path("daily",e.id)));
        text.append(h,el("p","",e.note));
        const related = shelfLink(e); if (related) text.append(related);
        row.append(metadata(e,true),text);
        if (e.image) { const photo=link("",path("daily",e.id),"row-photo"); photo.setAttribute("aria-label",e.title); photo.append(img(e)); row.append(photo); }
        home.append(row);
      }
    }
    if (!records.length) home.append(el("p","empty","暂时还没有日常记录。"));
  }
  function shelf() {
    const tabs = el("div","filters"); tabs.setAttribute("role","group"); tabs.setAttribute("aria-label","作品分类");
    for (const [key,label] of Object.entries({all:"全部",...types})) {
      const b=button(label,() => {filter=key;render();home.querySelector('[data-filter="'+key+'"]')?.focus();},"filter");
      b.dataset.filter=key; b.setAttribute("aria-pressed",String(key===filter)); tabs.append(b);
    }
    home.append(bar(tabs));
    const gallery=el("div","shelf-grid");
    for(const e of list("shelf").filter(e=>filter==="all" || e.category===filter)) {
      const card=el("article","work-card"), a=link("",path("shelf",e.id),"cover-link");
      a.setAttribute("aria-label","查看《"+e.title+"》");
      if (imagePath(e.image)) a.append(img(e,"cover",gallery.childElementCount<3)); else a.append(el("span","cover-placeholder",e.title));
      const meta=el("div","work-meta",types[e.category]); if(e.sample) meta.append(sample(e));
      const h=el("h2"); h.append(link(e.title,path("shelf",e.id)));
      card.append(a,meta,h,el("p","card-note",e.note)); gallery.append(card);
    }
    if (!gallery.childElementCount) gallery.append(el("p","empty","这个分类里还没有作品。"));
    home.append(gallery);
  }
  function research() {
    const records=list("research"); home.append(bar(el("span","archive-label","研究札记")));
    if (!records.length) home.append(el("p","empty","暂时还没有研究札记。"));
    for (const e of records) {
      const row=el("article","research-row"), text=el("div","row-content");
      if (e.category) text.append(el("div","topic",e.category));
      const h=el("h2");h.append(link(e.title,path("research",e.id)));
      text.append(h,el("p","",e.note));row.append(metadata(e,true),text);home.append(row);
    }
  }
  function back(section) { return link("返回"+sectionNames[section],path(section),"back"); }
  function detail(e) {
    home.append(bar(back(e.section)));
    const hasCover=e.section === "shelf" && imagePath(e.image);
    const wrap=el("article",hasCover ? "detail detail-work" : "detail detail-story");
    if(hasCover) wrap.append(img(e,"detail-cover",true));
    const words=el("div","detail-words"), meta=metadata(e,true);
    if(e.section === "shelf") meta.prepend(el("span","topic",types[e.category]));
    words.append(meta,el("h2","detail-title",e.title),el("p","detail-note",e.note));
    if(e.section !== "shelf" && imagePath(e.image)) words.append(img(e,"detail-photo",true));
    if(e.body) for(const p of e.body.split(/\n\s*\n|\n/).filter(Boolean)) words.append(el("p","prose",p));
    const related=e.section==="shelf"?list("daily").filter(d=>d.workId===e.id):[];
    if(related.length) {
      const group=el("div","related"); group.append(el("h3","","相关日常"));
      for(const d of related) group.append(link(d.title,path("daily",d.id),"related-item"));
      words.append(group);
    } else if(e.section==="daily") {
      const w=shelfLink(e);if(w){const g=el("div","related");g.append(el("h3","","相关作品"),w);words.append(g);}
    }
    wrap.append(words);home.append(wrap);
  }
  function about() {
    const article=el("article","about");
    article.append(el("h2","","关于这本手记"),el("p","about-intro","这里记下正在想的问题、走过的街巷，和读到、看到、玩到的作品。"));
    for(const [section,title,note] of [
      ["daily","日常","一张照片，或者几句想留下的话。"],
      ["shelf","书影游","一本书、一部影视作品、一款游戏，都有放下它之后想记住的东西。"],
      ["research","研究","把一个问题写下来，留住思路慢慢清楚的过程。"]
    ]) {const line=el("div","about-row");line.append(link(title,path(section)),el("p","",note));article.append(line);}
    if (entries.some(entry => entry.sample))
      article.append(el("p","about-fine","带「示例」的条目展示记录方式。示例封面为主题插画。"));
    home.append(article);
  }
  function render() {
    const {section,id}=route();
    document.getElementById("section-heading").textContent=sectionNames[section];
    document.getElementById("section-heading").href=path(section);
    document.querySelectorAll("[data-nav]").forEach(a=>{if(a.dataset.nav===section)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
    home.replaceChildren(); home.dataset.section=section;
    if (loading && section !== "about") {
      document.title = sectionNames[section] + " · 手记";
      home.setAttribute("aria-busy", "true");
      home.append(el("p", "empty", "正在读取手记…"));
      return;
    }
    home.removeAttribute("aria-busy");
    const found=id&&entries.find(e=>e.id===id && e.section===section);
    document.title=(found?found.title+" · ":"")+sectionNames[section]+" · 手记";
    if(found) detail(found);
    else if(id) home.append(bar(back(section)),el("h2","empty","这条记录尚未找到"));
    else ({daily,shelf,research,about})[section]();
  }
  document.querySelector(".skip").addEventListener("click",e=>{e.preventDefault();home.focus();});
  document.getElementById("to-top").onclick=()=>{window.scrollTo({top:0,behavior:"instant"});document.getElementById("section-heading").focus({preventScroll:true});};
  const listOffsets = new Map();
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  window.addEventListener("hashchange", event => {
    const [oldSection = "daily", oldId] = new URL(event.oldURL).hash.slice(1).split("/").filter(Boolean);
    const {section, id} = route();
    if (!oldId) listOffsets.set(oldSection, window.scrollY);
    const listY = !id && oldId && section === oldSection ? (listOffsets.get(section) || 0) : 0;
    render();
    home.focus({ preventScroll: true });
    window.scrollTo(0, listY);
  });
  render();
  window.PublicJournalBatches.load().then(({ entries: published, warnings }) => {
    const actual = published.filter(entry => !entry.sample);
    entries = actual.length ? actual : window.journalExamples;
    if (warnings.length) {
      const status = document.getElementById("publication-status");
      status.textContent = warnings.join(" ");
      status.hidden = false;
    }
    loading = false;
    render();
  });
})();
