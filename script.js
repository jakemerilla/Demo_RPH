const initialNavigation = performance.getEntriesByType('navigation')[0];
const initialHash = window.location.hash;

if ((!initialHash || initialHash === '#home') && initialNavigation?.type !== 'back_forward') {
  const previousScrollRestoration = history.scrollRestoration;
  history.scrollRestoration = 'manual';
  const resetHomeScroll = () => window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  requestAnimationFrame(resetHomeScroll);
  window.addEventListener('pageshow', () => {
    resetHomeScroll();
    history.scrollRestoration = previousScrollRestoration;
  }, { once: true });
}

window.RPH_CLEAN_ESSAY_TEXT = (text, essay = {}) => {
  const normalize = (value) => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const names = [essay.name, ...(essay.aliases || [])].map(normalize).filter(Boolean);
  const topic = normalize(essay.topic).replace(/^(the|a|an)/, '');
  const frontMatter = /^(?:rph\b|topic(?:\s+title)?\s*[:：]|presenters?\s*[:：]|name\s*[:：]|student(?:\s+name)?\s*[:：]|submitted\s+by\s*[:：]|section\s*(?::|$)|section\s+(?:bsit\s*)?\d+\s*[a-z]?\s*$|block\s*(?::|$)|block\s+[a-z0-9-]+\s*$|department\s*(?::|$)|course\s*(?::|$)|class\s*(?::|$)|program(?:me)?\s*[:：]|degree(?:\s+program)?\s*[:：]|date\s*[:：]|academic\s+year\s*[:：]|year\s*[:：]|instructor\s*[:：]|teacher\s*[:：]|subject\s*[:：]|school\s*[:：]|college\s*[:：]|bsit\s*[-:]?\s*\d|reflective\s+essay(?:\s*:.*)?$|lesson\s*\d+\s*:?$)/i;
  let openingLine = 0;
  return String(text || '').replace(/\r/g, '').split('\n').filter((line) => {
    const value = line.trim();
    if (!value) return true;
    const isFrontMatter = openingLine++ < 14;
    if (!isFrontMatter) return true;
    if (frontMatter.test(value)) return false;
    const key = normalize(value).replace(/^(the|a|an)/, '');
    if (names.includes(key) || (topic && key === topic)) return false;
    return true;
  }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
};

const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.primary-nav');
const navLinks = [...document.querySelectorAll('.nav-link')];
let requestedNavLink = null;
let navSettleTimer;
const releaseNavSelection = () => {
  window.clearTimeout(navSettleTimer);
  requestedNavLink = null;
  updateActiveNavLink();
};
const useTapPreviews = () => window.matchMedia('(max-width: 900px), (hover: none), (pointer: coarse)').matches;

// Touch screens have no persistent hover. Give previews a dismissible, keyboard
// accessible surface with an explicit action instead.
let tapPreview;
let previewReturnFocus;
function openTapPreview({ label, title, description, image, imageAlt, actionLabel, href, onAction }, trigger) {
  if (!tapPreview) {
    tapPreview = document.createElement('dialog');
    tapPreview.className = 'tap-preview';
    tapPreview.setAttribute('aria-labelledby', 'tap-preview-title');
    tapPreview.innerHTML = `<div class="tap-preview-inner">
      <button type="button" class="tap-preview-close" aria-label="Close preview">×</button>
      <img class="tap-preview-image" alt="" hidden>
      <p class="tap-preview-label"></p><h2 id="tap-preview-title"></h2>
      <p class="tap-preview-description"></p>
      <div class="tap-preview-actions">
        <a class="tap-preview-action" hidden></a>
        <button type="button" class="tap-preview-dismiss">Close preview</button>
      </div>
    </div>`;
    document.body.append(tapPreview);
    tapPreview.querySelectorAll('.tap-preview-close, .tap-preview-dismiss').forEach((button) => {
      button.addEventListener('click', () => tapPreview.close());
    });
    const outsideDialog = (event) => {
      const rect = tapPreview.getBoundingClientRect();
      return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
    };
    tapPreview.addEventListener('click', (event) => {
      if (tapPreview.open && event.target === tapPreview && outsideDialog(event)) tapPreview.close();
    });
    tapPreview.addEventListener('close', () => {
      previewReturnFocus?.focus({ preventScroll: true });
      previewReturnFocus = null;
    });
  }
  previewReturnFocus = trigger;
  const imageElement = tapPreview.querySelector('.tap-preview-image');
  imageElement.hidden = !image;
  if (image) { imageElement.src = image; imageElement.alt = imageAlt || ''; }
  tapPreview.querySelector('.tap-preview-label').textContent = label || '';
  tapPreview.querySelector('#tap-preview-title').textContent = title || 'Preview';
  tapPreview.querySelector('.tap-preview-description').textContent = description || '';
  const action = tapPreview.querySelector('.tap-preview-action');
  action.hidden = !actionLabel;
  action.textContent = actionLabel || '';
  if (href) action.href = href;
  else action.removeAttribute('href');
  action.onclick = (event) => {
    if (onAction) { event.preventDefault(); tapPreview.close(); onAction(); }
    else if (href) tapPreview.close();
  };
  tapPreview.showModal();
}
function setMenu(open) {
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  nav.classList.toggle('is-open', open);
  document.body.classList.toggle('menu-open', open);
}

menuButton.addEventListener('click', () => {
  setMenu(menuButton.getAttribute('aria-expanded') !== 'true');
});

navLinks.forEach((link) => {
  link.addEventListener('click', () => {
    setMenu(false);
    if (link.origin === window.location.origin && link.pathname === window.location.pathname && link.hash) {
      requestedNavLink = link;
      setActiveNavLink(link);
      window.clearTimeout(navSettleTimer);
      navSettleTimer = window.setTimeout(releaseNavSelection, 250);
    }
  });
});

window.addEventListener('resize', () => {
  if (window.innerWidth > 760 && menuButton.getAttribute('aria-expanded') === 'true') setMenu(false);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menuButton.focus();
  }
});

const fadeInItems = document.querySelectorAll('.fade-in');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const showFadeIn = (element, delay) => {
  if (Number.isFinite(delay)) element.style.setProperty('--fade-in-delay', `${delay}ms`);
  const finishFadeIn = (event) => {
    if (event.target !== element || event.animationName !== 'fade-in-motion') return;
    element.classList.add('fade-in-done');
    element.removeEventListener('animationend', finishFadeIn);
  };
  element.addEventListener('animationend', finishFadeIn);
  element.classList.add('show');
};

if ('IntersectionObserver' in window && !reduceMotion) {
  const fadeInObserver = new IntersectionObserver((entries, observer) => {
    const visibleEntries = entries
      .filter((entry) => entry.isIntersecting)
      .sort((a, b) => {
        const position = a.target.compareDocumentPosition(b.target);
        if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
        if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
        return 0;
      });
    let frameRevealIndex = 0;
    visibleEntries.forEach((entry) => {
      const isHomeFrame = entry.target.classList.contains('home-frame');
      showFadeIn(entry.target, isHomeFrame ? frameRevealIndex++ * 110 : undefined);
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.05 });

  fadeInItems.forEach((element) => fadeInObserver.observe(element));
} else {
  fadeInItems.forEach((element) => element.classList.add('show', 'fade-in-done'));
}

const presentationViewport = document.querySelector('.presentation-carousel-viewport');
if (presentationViewport) {
  const presentationTrack = presentationViewport.querySelector('.presentation-card-grid');
  const presentationCards = [...presentationViewport.querySelectorAll('.presentation-preview-card')];
  const previousPresentationButton = document.querySelector('[data-presentation-prev]');
  const nextPresentationButton = document.querySelector('[data-presentation-next]');

  if (presentationCards.length > 1) {
    const makeLoopClone = (card) => {
      const clone = card.cloneNode(true);
      clone.classList.remove('fade-in');
      clone.classList.add('presentation-carousel-clone');
      clone.setAttribute('aria-hidden', 'true');
      clone.setAttribute('tabindex', '-1');
      clone.inert = true;
      return clone;
    };

    const lastClone = makeLoopClone(presentationCards.at(-1));
    const firstClone = makeLoopClone(presentationCards[0]);
    presentationTrack.prepend(lastClone);
    presentationTrack.append(firstClone);
    presentationCards.unshift(lastClone);
    presentationCards.push(firstClone);
  }

  const getCardPosition = (card) => {
    const viewportLeft = presentationViewport.getBoundingClientRect().left + presentationViewport.clientLeft;
    const cardRect = card.getBoundingClientRect();
    const cardLeft = cardRect.left - viewportLeft + presentationViewport.scrollLeft;
    return cardLeft - (presentationViewport.clientWidth - cardRect.width) / 2;
  };

  const updatePresentationControls = () => {
    const hasMultipleCards = presentationCards.length > 3;
    if (previousPresentationButton) previousPresentationButton.disabled = !hasMultipleCards;
    if (nextPresentationButton) nextPresentationButton.disabled = !hasMultipleCards;
  };

  const jumpToCard = (card) => {
    if (!card) return;
    const previousSnap = presentationViewport.style.scrollSnapType;
    const previousBehavior = presentationViewport.style.scrollBehavior;
    presentationViewport.style.scrollSnapType = 'none';
    presentationViewport.style.scrollBehavior = 'auto';
    presentationViewport.scrollLeft = getCardPosition(card);
    requestAnimationFrame(() => {
      presentationViewport.style.scrollSnapType = previousSnap;
      presentationViewport.style.scrollBehavior = previousBehavior;
    });
  };

  const normalizeLoopPosition = () => {
    if (presentationCards.length < 4) return;
    const maxScroll = Math.max(0, presentationViewport.scrollWidth - presentationViewport.clientWidth);
    if (presentationViewport.scrollLeft <= 1) {
      jumpToCard(presentationCards.at(-2));
    } else if (presentationViewport.scrollLeft >= maxScroll - 1) {
      jumpToCard(presentationCards[1]);
    }
  };

  const movePresentationCarousel = (direction) => {
    const cardPositions = presentationCards.map(getCardPosition);
    const currentIndex = cardPositions.reduce((closest, position, index) =>
      Math.abs(position - presentationViewport.scrollLeft) < Math.abs(cardPositions[closest] - presentationViewport.scrollLeft)
        ? index
        : closest, 0);
    const targetIndex = Math.max(0, Math.min(presentationCards.length - 1, currentIndex + direction));
    presentationViewport.scrollBy({
      left: cardPositions[targetIndex] - presentationViewport.scrollLeft,
      behavior: reduceMotion ? 'auto' : 'smooth'
    });
  };

  previousPresentationButton?.addEventListener('click', () => movePresentationCarousel(-1));
  nextPresentationButton?.addEventListener('click', () => movePresentationCarousel(1));
  let presentationSettleTimer;
  const settlePresentationCarousel = () => {
    updatePresentationControls();
    normalizeLoopPosition();
  };
  presentationViewport.addEventListener('scroll', () => {
    requestAnimationFrame(updatePresentationControls);
    window.clearTimeout(presentationSettleTimer);
    presentationSettleTimer = window.setTimeout(settlePresentationCarousel, 160);
  }, { passive: true });
  presentationViewport.addEventListener('scrollend', settlePresentationCarousel);
  presentationViewport.addEventListener('keydown', (event) => {
    if (!presentationViewport.contains(event.target)) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      movePresentationCarousel(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      movePresentationCarousel(1);
    }
  });
  window.addEventListener('resize', () => {
    requestAnimationFrame(() => {
      if (presentationCards.length > 3 && presentationViewport.scrollLeft <= 1) jumpToCard(presentationCards[1]);
      updatePresentationControls();
    });
  });
  requestAnimationFrame(() => {
    if (presentationCards.length > 3) jumpToCard(presentationCards[1]);
    updatePresentationControls();
  });
}

const pageSections = [...document.querySelectorAll('main section[id], #about[id]')];
const aboutLink = navLinks.find((link) => link.hash === '#about');
const moveNavHighlight = (link) => {
  if (!nav || !link) return;
  const scale = Number.parseFloat(getComputedStyle(nav).getPropertyValue('--nav-active-scale')) || 1;
  const width = link.offsetWidth;
  nav.style.setProperty('--nav-highlight-x', `${link.offsetLeft - width * (scale - 1) / 2}px`);
  nav.style.setProperty('--nav-highlight-width', `${width * scale}px`);
};
const setActiveNavLink = (activeLink) => {
  if (!activeLink) return;
  navLinks.forEach((link) => {
    const active = link === activeLink;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  moveNavHighlight(activeLink);
};
const isAtPageBottom = () =>
  Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 2;
const updateActiveNavLink = () => {
  if (requestedNavLink) return;
  if (!pageSections.length) return;
  if (isAtPageBottom() && aboutLink) {
    setActiveNavLink(aboutLink);
    return;
  }

  const activationPoint = window.scrollY + Math.max(window.innerHeight * .32, 90);
  const currentSection = pageSections
    .filter((section) => section.getBoundingClientRect().top + window.scrollY <= activationPoint)
    .at(-1) || pageSections[0];
  const matchingLink = navLinks.find((link) => link.hash === `#${currentSection.id}`);
  if (matchingLink) setActiveNavLink(matchingLink);
};

window.addEventListener('scroll', () => {
  if (requestedNavLink) {
    window.clearTimeout(navSettleTimer);
    navSettleTimer = window.setTimeout(releaseNavSelection, 180);
  } else updateActiveNavLink();
}, { passive: true });
window.addEventListener('resize', updateActiveNavLink);
updateActiveNavLink();
if (document.fonts?.ready) document.fonts.ready.then(updateActiveNavLink);

const essayEditor = document.querySelector('.essay-editor');
if (essayEditor) {
  const student = essayEditor.dataset.student;
  const titleField = essayEditor.querySelector('[name="title"]');
  const essayField = essayEditor.querySelector('[name="essay"]');
  const wordCount = essayEditor.querySelector('.essay-word-count');
  const status = essayEditor.querySelector('.essay-save-status');
  const saveButton = essayEditor.querySelector('.essay-save-button');
  const downloadButton = essayEditor.querySelector('.essay-download-button');
  const storageKey = `rph-essay-${student}`;

  const updateWordCount = () => {
    const count = essayField.value.trim().match(/\S+/g)?.length || 0;
    wordCount.textContent = `${count} ${count === 1 ? 'word' : 'words'}`;
  };

  try {
    const savedDraft = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (savedDraft) {
      titleField.value = savedDraft.title || '';
      essayField.value = savedDraft.essay || '';
      status.textContent = 'Saved draft restored from this device.';
    }
  } catch {
    status.textContent = 'Draft saving is unavailable in this browser.';
    saveButton.disabled = true;
  }

  updateWordCount();
  essayField.addEventListener('input', updateWordCount);
  saveButton.addEventListener('click', () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ title: titleField.value, essay: essayField.value }));
      status.textContent = `Draft saved at ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`;
    } catch {
      status.textContent = 'Could not save draft in this browser.';
    }
  });

  downloadButton.addEventListener('click', () => {
    const safeTitle = (titleField.value.trim() || 'essay').replace(/[\\/:*?"<>|]+/g, '-');
    const content = `${titleField.value.trim() || 'Untitled Essay'}\n\n${essayField.value}`;
    const file = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = `${student}-${safeTitle}.txt`;
    link.click();
    URL.revokeObjectURL(link.href);
    status.textContent = 'Essay downloaded as a text file.';
  });
}

const previewTriggers = [...document.querySelectorAll('.lesson-frame')];
const archivePreview = document.querySelector('.archive-preview');
if (previewTriggers.length && archivePreview) {
  const galleryWrap = document.querySelector('.gallery-wrap');
  const previewImage = archivePreview.querySelector('.preview-image');
  const previewFrame = archivePreview.querySelector('.preview-image-frame');
  const previewTitle = archivePreview.querySelector('.preview-title');
  const previewAssignee = archivePreview.querySelector('.preview-assignee');
  const previewLesson = archivePreview.querySelector('.preview-lesson');

  const showPreview = (trigger) => {
    const framePhoto = trigger.querySelector('.frame-photo');
    const frameOrnament = trigger.querySelector('.frame-ornament');
    const lessonNumber = trigger.getAttribute('aria-label')?.match(/Lesson\s+(\d+)/i)?.[1];
    if (framePhoto) {
      previewImage.src = framePhoto.src;
      previewImage.alt = framePhoto.alt;
    }
    if (frameOrnament) previewFrame.src = frameOrnament.src;
    previewTitle.textContent = trigger.dataset.reflectionTopic;
    const assignedPeople = trigger.dataset.reflectionPeople?.split('|').filter(Boolean) || [trigger.dataset.reflectionPerson];
    previewAssignee.textContent = assignedPeople.join(' · ');
    previewLesson.textContent = lessonNumber ? `Lesson ${lessonNumber}` : 'Lesson';
    galleryWrap.classList.add('show-preview');
    archivePreview.setAttribute('aria-hidden', 'false');
  };
  const hidePreview = () => {
    galleryWrap.classList.remove('show-preview');
    archivePreview.setAttribute('aria-hidden', 'true');
  };

  previewTriggers.forEach((trigger) => {
    trigger.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse' && !useTapPreviews()) showPreview(trigger); });
    trigger.addEventListener('pointerleave', hidePreview);
    trigger.addEventListener('focus', () => { if (!useTapPreviews()) showPreview(trigger); });
    trigger.addEventListener('blur', hidePreview);
  });
}

const essayTopicTitle = document.querySelector('#essay-topic-title');
const essayAssigneeLink = document.querySelector('#essay-assignee-link');
const essayWriterName = document.querySelector('#essay-writer-name');
const essayWriterPhoto = document.querySelector('#essay-writer-photo');
const essayWriterPlaceholder = document.querySelector('#essay-writer-placeholder');
const essaySection = document.querySelector('#reflective-essay');
const essayCoverPhoto = document.querySelector('.essay-cover-photo');
const essayCoverLabel = document.querySelector('.essay-cover-label');
const essayAliases = new Map();
(window.RPH_ESSAYS || []).forEach((essay) => {
  [essay.name, ...(essay.aliases || [])].forEach((alias) => essayAliases.set(alias.toLowerCase(), essay));
});

const teamPanel = document.querySelector('.team-panel');
const teamCards = [...document.querySelectorAll('.team-grid .team-card')];
if (teamPanel && teamCards.length) {
  const workPreview = document.createElement('aside');
  workPreview.className = 'student-work-preview';
  workPreview.id = 'student-work-preview';
  workPreview.setAttribute('role', 'tooltip');
  workPreview.setAttribute('aria-hidden', 'true');

  const workImage = document.createElement('img');
  workImage.loading = 'lazy';
  workImage.decoding = 'async';
  workImage.fetchPriority = 'low';
  const workPlaceholder = document.createElement('span');
  workPlaceholder.className = 'student-work-preview-placeholder';
  workPlaceholder.hidden = true;
  const workCopy = document.createElement('div');
  workCopy.className = 'student-work-preview-copy';
  const workKicker = document.createElement('p');
  workKicker.className = 'student-work-preview-kicker';
  const workTitle = document.createElement('h3');
  const workMeta = document.createElement('p');
  workMeta.className = 'student-work-preview-meta';
  const workExcerpt = document.createElement('p');
  workExcerpt.className = 'student-work-preview-excerpt';
  workCopy.append(workKicker, workTitle, workMeta, workExcerpt);
  workPreview.append(workImage, workPlaceholder, workCopy);
  document.body.append(workPreview);

  const normalizeName = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const getEssayForStudent = (name) => {
    const exact = essayAliases.get(name.toLowerCase());
    if (exact) return exact;
    const normalizedName = normalizeName(name);
    const matches = (window.RPH_ESSAYS || []).filter((essay) =>
      [essay.name, ...(essay.aliases || [])].some((alias) => {
        const normalizedAlias = normalizeName(alias);
        return normalizedName === normalizedAlias || normalizedName.startsWith(normalizedAlias) || normalizedAlias.startsWith(normalizedName);
      })
    );
    return matches.length === 1 ? matches[0] : null;
  };

  const showWorkPreview = (record, studentName) => {
    const essayText = window.RPH_CLEAN_ESSAY_TEXT
      ? window.RPH_CLEAN_ESSAY_TEXT(record.content || '', record)
      : (record.content || '');
    const paragraphs = essayText.replace(/\r/g, '').split(/\n\s*\n+/).map((part) => part.trim()).filter(Boolean);
    const excerpt = paragraphs.find((part) => part.length > 70 && !/^(references|works cited|bibliography)\b/i.test(part));
    workKicker.textContent = studentName;
    workTitle.textContent = record.topic || 'Student work';
    workMeta.textContent = record.lesson
      ? `${record.kind || 'Student work'} · Lesson ${record.lesson}`
      : (record.kind || 'Student work');
    workExcerpt.textContent = record.hasContent && excerpt
      ? `${excerpt.slice(0, 250).trim()}${excerpt.length > 250 ? '…' : ''}`
      : 'A written preview is not available for this work yet.';
    if (record.preview) {
      workImage.src = record.preview;
      workImage.alt = record.previewAlt || `Visual for ${record.topic || 'student work'}`;
      workImage.hidden = false;
      workPlaceholder.hidden = true;
    } else {
      workImage.hidden = true;
      const initials = record.previewInitials || studentName.split(/[\s,]+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase();
      workPlaceholder.textContent = initials;
      workPlaceholder.hidden = false;
    }
    workPreview.classList.add('is-visible');
    workPreview.setAttribute('aria-hidden', 'false');
  };
  let studentPreviewTimer;
  const cancelPendingPreview = () => {
    window.clearTimeout(studentPreviewTimer);
    studentPreviewTimer = undefined;
  };
  const hideWorkPreview = () => {
    cancelPendingPreview();
    workPreview.classList.remove('is-visible');
    workPreview.setAttribute('aria-hidden', 'true');
  };
  document.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('.student-tile-link')) hideWorkPreview();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') hideWorkPreview();
  });
  window.addEventListener('scroll', hideWorkPreview, { passive: true, capture: true });
  window.addEventListener('blur', hideWorkPreview);

  const productionMembers = [...document.querySelectorAll('.footer-production-team li')];
  const getProductionStudentName = (member) => member?.dataset.studentName || member?.textContent.trim() || '';
  const getProductionRole = (member) => member?.dataset.productionRole || 'Production team';
  const studentPreviewDelay = 1000;

  teamCards.forEach((card) => {
    const name = card.querySelector('.student-name-pill')?.textContent.trim();
    const tile = card.querySelector('.student-tile-link');
    if (!name || !tile) return;
    const record = getEssayForStudent(name);
    const normalizedName = normalizeName(name);
    const productionMemberships = productionMembers.filter((member) => {
      const productionName = normalizeName(getProductionStudentName(member));
      return productionName === normalizedName || productionName.startsWith(normalizedName) || normalizedName.startsWith(productionName);
    });
    const isProductionMember = productionMemberships.length > 0;
    const productionRole = [...new Set(productionMemberships.map(getProductionRole))].join(' / ');
    const portrait = card.querySelector('.portrait-photo');
    const previewRecord = isProductionMember
      ? {
          topic: 'Website Production',
          kind: productionRole,
          lesson: '',
          hasContent: true,
          content: 'Contributed to creating the Readings in the Philippine History project website.',
          preview: portrait?.getAttribute('src') || '',
          previewAlt: `Portrait of ${name}`,
          previewInitials: card.querySelector('.portrait-initials')?.textContent.trim() || ''
        }
      : record || { topic: 'Student work', kind: 'Student', hasContent: false };
    const previewName = isProductionMember ? name : record?.name || name;
    tile.tabIndex = 0;
    if (tile.tagName !== 'A') tile.setAttribute('role', 'button');
    tile.setAttribute('aria-haspopup', 'dialog');
    tile.setAttribute('aria-describedby', workPreview.id);
    tile.setAttribute('aria-label', isProductionMember
      ? `Preview ${name}, ${productionRole} team member`
      : `Preview ${previewName}’s work`);
    const openStudentPreview = () => {
      cancelPendingPreview();
      hideWorkPreview();
      const cleanText = record ? (window.RPH_CLEAN_ESSAY_TEXT?.(record.content, record) || record.content || '') : '';
      const excerpt = cleanText.split(/\n\s*\n+/).map((part) => part.trim()).find((part) => part.length > 70);
      openTapPreview({
        label: name, title: previewRecord.topic,
        description: isProductionMember ? `${productionRole} · ${previewRecord.content}`
          : excerpt ? `${excerpt.slice(0, 240).trim()}${excerpt.length > 240 ? '…' : ''}` : 'A written preview is not available for this student yet.',
        image: previewRecord.preview || portrait?.getAttribute('src'),
        imageAlt: previewRecord.previewAlt || `Portrait of ${name}`,
        actionLabel: record ? 'Read student work' : undefined,
        href: record ? `student-essay.html?student=${encodeURIComponent(record.id)}` : undefined
      }, tile);
    };
    tile.addEventListener('click', (event) => {
      if (tile.tagName === 'A' && !useTapPreviews()) return;
      event.preventDefault();
      openStudentPreview();
    });
    if (tile.tagName !== 'A') tile.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openStudentPreview(); }
    });
    tile.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse' || useTapPreviews() || previewReturnFocus) return;
      hideWorkPreview();
      studentPreviewTimer = window.setTimeout(() => showWorkPreview(previewRecord, previewName), studentPreviewDelay);
    });
    tile.addEventListener('pointerleave', () => {
      hideWorkPreview();
    });
    tile.addEventListener('focusin', () => {
      if (useTapPreviews() || previewReturnFocus || !tile.matches(':focus-visible')) return;
      cancelPendingPreview();
      showWorkPreview(previewRecord, previewName);
    });
    tile.addEventListener('focusout', (event) => {
      if (!tile.contains(event.relatedTarget)) {
        cancelPendingPreview();
        hideWorkPreview();
      }
    });
  });

  productionMembers.forEach((member, index) => {
    const name = member.textContent.trim();
    const studentName = getProductionStudentName(member);
    const role = getProductionRole(member);
    const normalizedName = normalizeName(studentName);
    const rosterCard = teamCards.find((card) => {
      const rosterName = card.querySelector('.student-name-pill')?.textContent.trim();
      if (!rosterName) return false;
      const normalizedRosterName = normalizeName(rosterName);
      return normalizedName === normalizedRosterName || normalizedName.startsWith(normalizedRosterName) || normalizedRosterName.startsWith(normalizedName);
    });
    const portrait = rosterCard?.querySelector('.portrait-photo');
    member.tabIndex = 0;
    member.setAttribute('role', 'button');
    member.setAttribute('aria-haspopup', 'dialog');
    member.setAttribute('aria-label', `Preview ${name}, ${role}`);
    const openMemberPreview = () => {
      const essay = getEssayForStudent(studentName);
      openTapPreview({
        label: 'Production team', title: name,
        description: `${role} · Contributed to the design and production of the project website.`,
        image: portrait?.getAttribute('src'), imageAlt: `Portrait of ${name}`,
        actionLabel: essay ? 'Read student work' : undefined,
        href: essay ? `student-essay.html?student=${encodeURIComponent(essay.id)}` : undefined
      }, member);
    };
    member.addEventListener('click', openMemberPreview);
    member.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openMemberPreview(); }
    });
    const memberPreview = document.createElement('aside');
    memberPreview.className = 'production-member-preview';
    memberPreview.id = `production-preview-${normalizedName}-${index}`;
    memberPreview.setAttribute('aria-label', `${name}, ${role} production team preview`);
    member.setAttribute('aria-describedby', memberPreview.id);

    if (portrait) {
      const memberPhoto = document.createElement('img');
      memberPhoto.src = portrait.getAttribute('src');
      memberPhoto.alt = `Portrait of ${name}`;
      memberPreview.append(memberPhoto);
    }

    const memberCopy = document.createElement('div');
    memberCopy.className = 'production-member-preview-copy';
    const memberLabel = document.createElement('p');
    memberLabel.className = 'production-member-preview-label';
    memberLabel.textContent = 'Production team';
    const memberTitle = document.createElement('h3');
    memberTitle.textContent = name;
    const memberRole = document.createElement('p');
    memberRole.className = 'production-member-preview-role';
    memberRole.textContent = role;
    const memberDescription = document.createElement('p');
    memberDescription.className = 'production-member-preview-description';
    memberDescription.textContent = 'Contributed to the design and production of the Readings in the Philippine History project website.';
    memberCopy.append(memberLabel, memberTitle, memberRole, memberDescription);
    memberPreview.append(memberCopy);
    member.append(memberPreview);
  });
}

const essayTopicControls = [...document.querySelectorAll('.hero-outline-topic, .lesson-frame')];

essayTopicControls.forEach((topicButton) => {
  let openingFromPreview = false;
  topicButton.addEventListener('click', (event) => {
    if (topicButton.classList.contains('lesson-frame') && useTapPreviews() && !openingFromPreview) {
      event.preventDefault();
      const photo = topicButton.querySelector('.frame-photo');
      const people = topicButton.dataset.reflectionPeople?.split('|').filter(Boolean).join(' · ')
        || topicButton.dataset.reflectionPerson;
      openTapPreview({
        label: 'Lesson preview', title: topicButton.dataset.reflectionTopic,
        description: `Assigned to: ${people || 'Student writer'}`,
        image: photo?.src, imageAlt: photo?.alt, actionLabel: 'Open reflective essay',
        onAction: () => {
          openingFromPreview = true;
          topicButton.click();
          openingFromPreview = false;
        }
      }, topicButton);
      return;
    }
    const { reflectionTopic, reflectionPerson, reflectionPhoto, reflectionInitials = '' } = topicButton.dataset;
    const essayRecord = essayAliases.get((reflectionPerson || '').toLowerCase());
    const readerHref = essayRecord ? `student-essay.html?student=${encodeURIComponent(essayRecord.id)}` : '#team';
    const updateWithMotion = (element, update) => {
      element.classList.remove('essay-content-enter');
      void element.offsetWidth;
      update();
      element.classList.add('essay-content-enter');
    };

    updateWithMotion(essayTopicTitle, () => { essayTopicTitle.textContent = reflectionTopic; });
    updateWithMotion(essayAssigneeLink, () => {
      const writerName = essayRecord?.name || reflectionPerson;
      const writerPhoto = essayRecord?.photo || reflectionPhoto;
      essayWriterName.textContent = writerName;
      if (writerPhoto) {
        essayWriterPhoto.src = writerPhoto;
        essayWriterPhoto.alt = `Portrait of ${writerName}`;
        essayWriterPhoto.hidden = false;
        essayWriterPlaceholder.hidden = true;
      } else {
        essayWriterPhoto.hidden = true;
        essayWriterPlaceholder.textContent = reflectionInitials || '—';
        essayWriterPlaceholder.hidden = false;
      }
      essayAssigneeLink.href = readerHref;
    });
    if (essayCoverLabel && essayRecord) essayCoverLabel.textContent = essayRecord.kind;
    if (essayCoverPhoto && essayRecord?.preview) {
      essayCoverPhoto.classList.remove('essay-content-enter');
      void essayCoverPhoto.offsetWidth;
      essayCoverPhoto.src = essayRecord.preview;
      essayCoverPhoto.alt = `Topic preview for ${reflectionTopic}`;
      essayCoverPhoto.classList.add('essay-content-enter');
    }

    essayTopicControls.forEach((button) => {
      button.classList.toggle('is-selected', button === topicButton);
      if (button === topicButton) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });

    essaySection.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  });
});


