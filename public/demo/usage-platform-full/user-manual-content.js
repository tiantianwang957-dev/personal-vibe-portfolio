
'use strict';
document.documentElement.classList.add('js-ready');
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const scrollOptions = () => ({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'center' });
const article = $('#manual');
const intro = $('#manual-intro');
const quickNav = document.createElement('nav');
quickNav.className = 'document-intro-links reader-only';
quickNav.setAttribute('aria-label', '常用操作快捷入口');
const quickItems = [['chapter-2', '查看数据', '先核对范围与口径'], ['chapter-5', '发送京ME卡片', '先预览，再发送'], ['chapter-8', '填写整改计划', '回到原卡逐项提交'], ['chapter-9', '审核与跟进', '计划通过 ≠ 完成']];
quickItems.forEach(([id, text, sub]) => {
  const link = document.createElement('a'); link.href = '#' + id; link.append(text);
  const span = document.createElement('span'); span.textContent = sub; link.append(span); quickNav.append(link);
});
intro.after(quickNav);

// Navigation and reading progress. The main text remains static and usable offline.
const menu = $('#menu-toggle');
function setMenu(open, returnFocus = false) {
  document.body.classList.toggle('nav-open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? '关闭章节目录' : '打开章节目录');
  if (returnFocus) menu.focus();
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
$('#backdrop').addEventListener('click', () => setMenu(false, true));
$$('#sidebar a').forEach(link => link.addEventListener('click', () => setMenu(false)));
window.matchMedia('(max-width: 800px)').addEventListener('change', () => setMenu(false));
$('#print-button').addEventListener('click', () => { setPanel(false); setMenu(false); window.print(); });
$('#back-top').addEventListener('click', () => window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' }));
const chapters = $$('.chapter');
const navItems = $$('.toc-item');
let scrollQueued = false;
function updateProgress() {
  const total = document.documentElement.scrollHeight - window.innerHeight;
  const percent = total > 0 ? Math.max(0, Math.min(100, Math.round(window.scrollY / total * 100))) : 100;
  $('#read-progress').textContent = percent + '%';
  $('#progress-fill').style.width = percent + '%';
  $('#back-top').hidden = window.scrollY < 700;
  let active = 0;
  chapters.forEach((chapter, i) => { if (chapter.getBoundingClientRect().top < 180) active = i; });
  navItems.forEach((item, i) => {
    item.classList.toggle('active', i === active);
    const link = $('.chapter-link', item);
    if (i === active) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
  });
  scrollQueued = false;
}
window.addEventListener('scroll', () => { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(updateProgress); } }, { passive: true });
window.addEventListener('resize', updateProgress);
updateProgress();

// Search uses textContent, not HTML interpolation; all chapters remain visible.
const input = $('#manual-search');
const panel = $('#search-panel');
const resultList = $('#search-results');
const count = $('#search-count');
const clearButton = $('#clear-search');
const searchable = $$('h1,h2,h3,p,li,td,th', article).filter(el => !el.closest('.reader-only'));
const searchIndex = searchable.map(el => ({ el, text: el.textContent.trim(), lower: el.textContent.trim().toLocaleLowerCase() }));
let matches = [], activeResult = -1, searchTimer;
function setPanel(open) { panel.hidden = !open; input.setAttribute('aria-expanded', String(open)); }
function removeHighlight() { $$('.search-current', article).forEach(el => el.classList.remove('search-current')); }
function selectResult(index, close = false) {
  if (!matches.length) return;
  activeResult = (index + matches.length) % matches.length;
  removeHighlight();
  matches[activeResult].el.classList.add('search-current');
  matches[activeResult].el.scrollIntoView(scrollOptions());
  $$('.search-results button').forEach((btn, i) => btn.setAttribute('aria-current', String(i === activeResult)));
  count.textContent = `${activeResult + 1} / ${matches.length} 处结果`;
  if (close) setPanel(false);
}
function runSearch() {
  clearTimeout(searchTimer); searchTimer = null;
  const query = input.value.trim().toLocaleLowerCase();
  removeHighlight(); activeResult = -1; resultList.replaceChildren();
  clearButton.hidden = !input.value;
  if (!query) { matches = []; count.textContent = ''; setPanel(false); return; }
  const candidates = searchIndex.filter(item => item.lower.includes(query));
  // If a nested list item is already a match, omit its containing list item.
  matches = candidates.filter(item => !candidates.some(other => other !== item && item.el.contains(other.el)));
  count.textContent = matches.length ? `找到 ${matches.length} 处结果` : '未找到相关内容，请换一个关键词';
  matches.forEach((item, i) => {
    const li = document.createElement('li'), button = document.createElement('button'), chapterLabel = document.createElement('small'), snippet = document.createElement('span');
    button.type = 'button';
    const chapter = item.el.closest('.chapter');
    chapterLabel.textContent = chapter ? $('h2', chapter).textContent : '手册与版本说明';
    const pos = item.lower.indexOf(query), start = Math.max(0, pos - 22), end = Math.min(item.text.length, pos + query.length + 52);
    snippet.textContent = (start ? '…' : '') + item.text.slice(start, end) + (end < item.text.length ? '…' : '');
    button.append(chapterLabel, snippet); button.addEventListener('click', () => selectResult(i, true)); li.append(button); resultList.append(li);
  });
  setPanel(true);
}
input.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(runSearch, 120); });
input.addEventListener('focus', () => { if (input.value.trim()) setPanel(true); });
input.addEventListener('keydown', event => {
  if (event.key === 'Enter') { event.preventDefault(); if (searchTimer) runSearch(); selectResult(activeResult < 0 ? (event.shiftKey ? matches.length - 1 : 0) : activeResult + (event.shiftKey ? -1 : 1)); }
});
clearButton.addEventListener('click', () => { input.value = ''; runSearch(); input.focus(); });
document.addEventListener('click', event => { if (!event.target.closest('.search-area')) setPanel(false); });
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); window.scrollTo({ top: 0, behavior: 'instant' }); input.focus(); input.select(); }
  if (event.key === 'Escape') { setPanel(false); if (document.body.classList.contains('nav-open')) setMenu(false, true); }
});

// Ephemeral checklist: no local storage, network requests, or business submissions.
const checks = $$('.check-item');
function updateChecks() { $('#check-count').textContent = `本次检查 ${checks.filter(el => el.checked).length} / ${checks.length}`; }
checks.forEach(checkbox => { checkbox.checked = false; checkbox.addEventListener('change', updateChecks); });
$('#reset-checks').addEventListener('click', () => { checks.forEach(el => { el.checked = false; }); updateChecks(); });
updateChecks();
