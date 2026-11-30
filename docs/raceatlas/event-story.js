(() => {
  'use strict';
  const openButton = document.getElementById('openRaceStory');
  const dialog = document.getElementById('raceStoryDialog');
  if (!openButton || !dialog || typeof dialog.showModal !== 'function') return;

  const canvas = document.getElementById('raceStoryPreview');
  const download = document.getElementById('downloadRaceStory');
  const share = document.getElementById('shareRaceStory');
  const status = document.getElementById('raceStoryStatus');
  const title = document.querySelector('main h1').textContent.trim();
  let preparing;
  let file;

  function linesFor(ctx, text, width) {
    const lines = [];
    let line = '';
    for (const word of text.split(/\s+/)) {
      const next = line ? line + ' ' + word : word;
      if (line && ctx.measureText(next).width > width) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawCard() {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    const background = ctx.createLinearGradient(0, 0, 1080, 1920);
    background.addColorStop(0, '#173b37');
    background.addColorStop(0.7, '#071925');
    background.addColorStop(1, '#071925');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 1080, 1920);
    ctx.strokeStyle = '#25444a';
    ctx.lineWidth = 3;
    for (let x = -700; x < 1300; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, 1920);
      ctx.lineTo(x + 530, 0);
      ctx.stroke();
    }

    ctx.textBaseline = 'top';
    ctx.fillStyle = '#c7ff37';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText('TRIZENTRO', 100, 280);
    ctx.fillRect(100, 365, 115, 10);
    ctx.font = '800 57px system-ui, sans-serif';
    ctx.fillText('IK STA AAN DE START', 100, 480, 880);

    let size = 116;
    let titleLines;
    do {
      ctx.font = '800 ' + size + 'px system-ui, sans-serif';
      titleLines = linesFor(ctx, title, 880);
      if (titleLines.length <= 4 || size <= 52) break;
      size -= 6;
    } while (true);
    ctx.fillStyle = '#f5fbf8';
    titleLines.forEach((line, index) => ctx.fillText(line, 100, 630 + index * size * 1.12, 880));

    const metadata = [dialog.dataset.raceDate, dialog.dataset.racePlace].filter(Boolean);
    let y = Math.max(1190, 680 + titleLines.length * size * 1.12);
    ctx.font = '650 43px system-ui, sans-serif';
    ctx.fillStyle = '#cbded8';
    for (const detail of metadata) {
      ctx.fillText(detail, 100, y, 880);
      y += 72;
    }

    ctx.fillStyle = '#c7ff37';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.fillText('trizentro.com', 100, 1580);
  }

  function prepareCard() {
    drawCard();
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (!blob) {
          reject(new Error('Image unavailable'));
          return;
        }
        const filename = 'trizentro-' + dialog.dataset.raceId + '-story.png';
        download.href = URL.createObjectURL(blob);
        download.download = filename;
        download.hidden = false;
        if (typeof File === 'function' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
          file = new File([blob], filename, {type: 'image/png'});
          try {
            share.hidden = !navigator.canShare({files: [file]});
          } catch {
            share.hidden = true;
          }
        }
        status.textContent = '';
        resolve();
      }, 'image/png');
    });
  }

  function openStory() {
    dialog.showModal();
    if (!preparing) {
      status.textContent = 'Je kaart wordt gemaakt…';
      preparing = Promise.resolve().then(prepareCard).catch(() => {
        status.textContent = 'De kaart kon niet worden gemaakt. Je kunt de wedstrijdlink delen via Meer opties.';
        preparing = null;
      });
    }
  }

  openButton.hidden = false;
  openButton.addEventListener('click', openStory);
  document.getElementById('closeRaceStory').addEventListener('click', () => dialog.close());
  share.addEventListener('click', async () => {
    if (!file) return;
    share.disabled = true;
    try {
      await navigator.share({files: [file]});
    } catch (error) {
      if (error?.name !== 'AbortError') status.textContent = 'Delen is niet gelukt. Download de kaart om hem in je verhaal te plaatsen.';
    } finally {
      share.disabled = false;
    }
  });
  if (location.hash === '#storykaart') openStory();
})();
