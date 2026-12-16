const essayLibrary = window.RPH_ESSAYS || [];
const readerParams = new URLSearchParams(window.location.search);
const isPdfRender = readerParams.get('pdf') === '1';
const studentId = readerParams.get('student') || 'untalan-ailene';
const selectedEssay = essayLibrary.find((essay) => essay.id === studentId);

const readerTopic = document.querySelector('#essay-reader-topic');
const readerKind = document.querySelector('#essay-reader-kind');
const readerStudent = document.querySelector('#essay-reader-student');
const readerPhoto = document.querySelector('#essay-reader-photo');
const readerInitials = document.querySelector('#essay-reader-initials');
const readerLesson = document.querySelector('#essay-reader-lesson');
const readerBody = document.querySelector('#essay-reader-body');
const readerPrompt = document.querySelector('#essay-reader-prompt');
const readerFilePath = document.querySelector('#essay-reader-file-path');
const downloadCardButton = document.querySelector('#essay-card-download');
const downloadStatus = document.querySelector('#essay-download-status');
let cardPdfObjectUrl = '';

function addInitials(essay) {
  return essay.name.split(/[ ,]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

function renderText(text, essay) {
  readerBody.replaceChildren();
  const cleanText = window.RPH_CLEAN_ESSAY_TEXT ? window.RPH_CLEAN_ESSAY_TEXT(text, essay) : (text || '');
  const paragraphs = cleanText.split(/\n\s*\n+/).map((paragraph) => paragraph.trim()).filter(Boolean);
  const typewriter = essay?.id === 'magana-krisse-angel'
    && !isPdfRender
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const blocks = [];
  paragraphs.forEach((paragraph) => {
    const block = document.createElement('p');
    const formattedParagraph = paragraph.replace(/\s*\n\s*/g, ' ');
    blocks.push({ block, text: formattedParagraph });
    if (!typewriter) block.textContent = formattedParagraph;
    readerBody.append(block);
  });
  readerBody.hidden = paragraphs.length === 0;
  readerPrompt.hidden = paragraphs.length > 0;

  if (typewriter && blocks.length) {
    readerBody.setAttribute('aria-busy', 'true');
    const typeParagraph = (paragraphIndex) => {
      if (paragraphIndex >= blocks.length) {
        readerBody.removeAttribute('aria-busy');
        return;
      }
      const { block, text: fullText } = blocks[paragraphIndex];
      const characters = Array.from(fullText);
      let position = 0;
      block.setAttribute('aria-label', fullText);
      block.classList.add('is-typing');
      const typeChunk = () => {
        position = Math.min(position + 4, characters.length);
        block.textContent = characters.slice(0, position).join('');
        if (position < characters.length) {
          window.setTimeout(typeChunk, 12);
          return;
        }
        block.classList.remove('is-typing');
        block.removeAttribute('aria-label');
        window.setTimeout(() => typeParagraph(paragraphIndex + 1), 120);
      };
      typeChunk();
    };
    typeParagraph(0);
  }
}

if (selectedEssay) {
  document.title = `${selectedEssay.name} | Readings in the Philippine History`;
  readerTopic.textContent = selectedEssay.topic;
  readerKind.textContent = selectedEssay.kind;
  readerStudent.textContent = selectedEssay.name;
  readerLesson.textContent = `Lesson ${selectedEssay.lesson}`;
  readerFilePath.textContent = `essay-content/${selectedEssay.file}`;
  if (selectedEssay.photo) {
    const hasPdfThumbnail = (window.RPH_CARD_THUMBNAIL_IDS || []).includes(selectedEssay.id);
    readerPhoto.src = isPdfRender && hasPdfThumbnail
      ? `assets/student-card-thumbnails/${encodeURIComponent(selectedEssay.id)}.jpg`
      : selectedEssay.photo;
    readerPhoto.alt = `Portrait of ${selectedEssay.name}`;
    readerPhoto.hidden = false;
    readerInitials.hidden = true;
  } else {
    readerInitials.textContent = addInitials(selectedEssay);
    readerInitials.hidden = false;
    readerPhoto.hidden = true;
  }

  const cardPdfModule = selectedEssay.file.replace(/\.txt$/i, '.js');
  const downloadSlug = selectedEssay.name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  downloadCardButton.download = `${downloadSlug}-lesson-${selectedEssay.lesson}.pdf`;
  downloadCardButton.setAttribute('aria-disabled', 'true');
  downloadStatus.textContent = 'Preparing the card PDF for download…';

  if (!isPdfRender) {
    const pdfModule = document.createElement('script');
    pdfModule.src = `essay-content/cards/${encodeURIComponent(cardPdfModule)}`;
    pdfModule.onload = () => {
      const encodedPdf = window.RPH_CARD_PDF_BASE64;
      if (!encodedPdf) {
        downloadStatus.textContent = 'This student’s card PDF is unavailable.';
        return;
      }

      const binaryPdf = atob(encodedPdf);
      const pdfBytes = new Uint8Array(binaryPdf.length);
      for (let index = 0; index < binaryPdf.length; index += 1) {
        pdfBytes[index] = binaryPdf.charCodeAt(index);
      }
      cardPdfObjectUrl = URL.createObjectURL(new Blob([pdfBytes], { type: 'application/pdf' }));
      downloadCardButton.href = cardPdfObjectUrl;
      downloadCardButton.removeAttribute('aria-disabled');
      downloadStatus.textContent = 'Downloads the complete essay card as a PDF.';
      delete window.RPH_CARD_PDF_BASE64;
    };
    pdfModule.onerror = () => {
      downloadStatus.textContent = 'This student’s card PDF is unavailable.';
    };
    document.head.append(pdfModule);

    downloadCardButton.addEventListener('click', () => {
      downloadStatus.textContent = 'The card PDF download has started.';
    });
  }

  renderText(selectedEssay.content || '', selectedEssay);
} else {
  document.title = 'Essay not found | Readings in the Philippine History';
  readerTopic.textContent = 'Essay not found';
  readerBody.hidden = true;
  readerPrompt.hidden = false;
  readerFilePath.textContent = 'Check the student key in essay-content/manifest.json.';
  downloadCardButton.hidden = true;
  downloadStatus.hidden = true;
}

window.addEventListener('pagehide', () => {
  if (cardPdfObjectUrl) URL.revokeObjectURL(cardPdfObjectUrl);
});

