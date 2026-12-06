(() => {
  function initMessageScroller(root) {
    if (root.dataset.messageScrollerInitialized) return;
    const viewport = root.firstElementChild;
    const log = viewport?.querySelector(':scope > [role="log"]');
    if (!log) return;
    const button = root.querySelector(':scope > button');
    const controller = new AbortController();
    const options = { signal: controller.signal };
    let following = false;
    let opening = true;
    let readerRow;
    let readerRowTop;
    let resizeFrame;
    let lastTop = viewport.scrollTop;
    let anchor;

    const position = item => item.getBoundingClientRect().top - viewport.getBoundingClientRect().top + viewport.scrollTop;
    const contextOffset = () => parseFloat(getComputedStyle(viewport).scrollPaddingBlockStart) || 0;
    const atEnd = () => viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop <= 2;
    function move(top) {
      viewport.scrollTop = top;
      lastTop = viewport.scrollTop;
    }
    // Remember the first visible row so prepends and late-loading content above it
    // can move the scrollbar by the same distance without moving the reader.
    function rememberRow() {
      const rows = log.children;
      const top = viewport.getBoundingClientRect().top;
      let low = 0;
      let high = rows.length;
      while (low < high) {
        const mid = Math.floor((low + high) / 2);
        if (rows[mid].getBoundingClientRect().bottom <= top) low = mid + 1;
        else high = mid;
      }
      readerRow = rows[low];
      if (readerRow) readerRowTop = position(readerRow);
    }
    function readPosition() {
      // A scroll event from our last write may arrive after the content grows.
      if (viewport.scrollTop !== lastTop) {
        following = atEnd();
        if (following) {
          anchor = null;
          sizeAnchor();
        }
        rememberRow();
      }
      lastTop = viewport.scrollTop;
    }
    function updateButton() {
      if (button) button.hidden = atEnd();
    }
    function sizeAnchor() {
      if (!log.contains(anchor)) {
        anchor = null;
        log.style.removeProperty('--message-anchor-height');
        return;
      }
      // Leave enough room below a short turn to align it, independently of the log's padding.
      const top = anchor.getBoundingClientRect().top - log.getBoundingClientRect().top;
      log.style.setProperty('--message-anchor-height', (top + viewport.clientHeight - contextOffset()) + 'px');
    }
    function jump(item, follow = false) {
      if (item?.parentElement !== log) return;
      anchor = item;
      sizeAnchor();
      move(position(item) - contextOffset());
      following = follow && atEnd();
      rememberRow();
      updateButton();
    }
    function edge(end) {
      anchor = null;
      sizeAnchor();
      move(end ? viewport.scrollHeight : 0);
      following = end || atEnd();
      rememberRow();
      updateButton();
    }
    function layout() {
      if (!viewport.clientHeight) return;
      if (opening) {
        following = atEnd();
        if (root.dataset.start === 'end') edge(true);
        else if (root.dataset.start === 'last-anchor') jump(Array.from(log.children).findLast(row => row.hasAttribute('data-anchor')));
        opening = false;
      }
      readPosition();
      sizeAnchor();
      if (following && root.hasAttribute('data-follow')) move(viewport.scrollHeight);
      else if (readerRow?.parentElement === log) {
        const shift = position(readerRow) - readerRowTop;
        if (Math.abs(shift) >= 0.5) move(viewport.scrollTop + shift);
      }
      rememberRow();
      updateButton();
    }
    // Release follow before the browser starts its animated keyboard or wheel scroll.
    viewport.addEventListener('keydown', event => {
      if (event.target !== viewport || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (!event.shiftKey && (event.key === 'Home' || event.key === 'End')) {
        event.preventDefault();
        edge(event.key === 'End');
      } else if (viewport.scrollTop > 0 && (event.key === 'PageUp' || event.key === 'ArrowUp' || (event.key === ' ' && event.shiftKey))) {
        following = false;
      }
    }, options);
    viewport.addEventListener('wheel', event => {
      if (viewport.scrollTop > 0 && event.deltaY < 0 && !event.ctrlKey) following = false;
    }, { ...options, passive: true });
    viewport.addEventListener('scroll', () => {
      readPosition();
      updateButton();
    }, options);
    button?.addEventListener('click', () => {
      edge(true);
      viewport.focus({ preventScroll: true });
    }, options);
    const changes = new MutationObserver(records => {
      readPosition();
      // A prompt and its reply can arrive in the same DOM update.
      const added = new Set(records.flatMap(record => Array.from(record.addedNodes)));
      for (let item = log.lastElementChild; item && added.has(item); item = item.previousElementSibling) {
        if (item.hasAttribute('data-anchor')) {
          jump(item, true);
          break;
        }
      }
      layout();
    });
    changes.observe(log, { childList: true });
    const sizes = new ResizeObserver(() => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(layout);
    });
    sizes.observe(log);
    sizes.observe(viewport);
    layout();
    root.scrollToMessage = jump;
    root.scrollToEnd = () => edge(true);
    root.scrollToStart = () => edge(false);
    root._destroy = () => {
      changes.disconnect();
      sizes.disconnect();
      cancelAnimationFrame(resizeFrame);
      controller.abort();
      log.style.removeProperty('--message-anchor-height');
      delete root.scrollToStart;
      delete root.scrollToEnd;
      delete root.scrollToMessage;
    };
    root.dataset.messageScrollerInitialized = 'true';
  }
  window.basecoat?.register('message-scroller', '.message-scroller', initMessageScroller);
})();
