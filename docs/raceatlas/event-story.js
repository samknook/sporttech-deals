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
  const variant = document.getElementById('raceStoryVariant');
  const photoInput = document.getElementById('raceStoryPhoto');
  const position = document.getElementById('raceStoryPosition');
  const cropControls = document.getElementById('raceStoryCrop');
  let photo;
  let photoSelection = 0;
  const dayFormat = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit'});
  let lastVariant;
  let generation = 0;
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

  function drawPhoto(ctx) {
    const scale = Math.max(1080 / photo.naturalWidth, 1920 / photo.naturalHeight);
    const width = photo.naturalWidth * scale;
    const height = photo.naturalHeight * scale;
    const offset = Number(position.value) / 100;
    ctx.drawImage(photo, (1080 - width) * offset, (1920 - height) * offset, width, height);

    const shade = ctx.createLinearGradient(0, 0, 0, 1920);
    shade.addColorStop(0, '#071925b3');
    shade.addColorStop(0.34, '#07192500');
    shade.addColorStop(0.47, '#07192500');
    shade.addColorStop(0.70, '#071925e8');
    shade.addColorStop(1, '#071925');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1080, 1920);
  }

  function drawCard(isFinish) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.textBaseline = 'top';
    const accent = isFinish ? '#ffd873' : '#c7ff37';
    const background = ctx.createLinearGradient(0, 0, 1080, 1920);
    background.addColorStop(0, isFinish ? '#44311f' : '#214337');
    background.addColorStop(0.64, '#071925');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 1080, 1920);
    if (photo) {
      drawPhoto(ctx);
    } else {
      ctx.save();
      ctx.translate(755, 630);
      ctx.rotate(-0.18);
      ctx.font = 'italic 900 740px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = isFinish ? '#ffd87316' : '#c7ff3720';
      ctx.fillText(isFinish ? '✓' : 'Z', 0, -235);
      ctx.restore();
    }

    ctx.font = '800 38px system-ui, sans-serif';
    ctx.fillStyle = '#071925';
    ctx.beginPath();
    ctx.roundRect(86, 240, 370, 78, 18);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillText(isFinish ? 'MEDAL MONDAY' : 'RACE DAY READY', 113, 261);

    ctx.fillStyle = accent;
    ctx.fillRect(86, 998, 112, 10);
    ctx.font = 'italic 900 67px system-ui, sans-serif';
    ctx.fillText(isFinish ? 'IK HEB ’M GEFINISHT' : 'IK STA AAN DE START', 86, 1040, 908);

    let size = 112;
    let titleLines;
    do {
      ctx.font = '800 ' + size + 'px system-ui, sans-serif';
      titleLines = linesFor(ctx, title, 908);
      if (titleLines.length * size * 1.04 <= 340 || size <= 46) break;
      size -= 6;
    } while (true);
    ctx.fillStyle = '#f5fbf8';
    titleLines.forEach((line, index) => ctx.fillText(line, 86, 1147 + index * size * 1.04, 908));

    const metadata = [dialog.dataset.raceDate, dialog.dataset.racePlace].filter(Boolean).join('  ·  ');
    ctx.font = '650 39px system-ui, sans-serif';
    ctx.fillStyle = '#d9e9e4';
    ctx.fillText(metadata, 86, 1527, 908);

    ctx.strokeStyle = '#bdd4cf80';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(86, 1608);
    ctx.lineTo(994, 1608);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.font = '800 39px system-ui, sans-serif';
    ctx.fillText('TRIZENTRO', 86, 1640);
    ctx.textAlign = 'right';
    ctx.fillText('trizentro.com', 994, 1640);
    ctx.textAlign = 'left';
  }

  function prepareCard() {
    const selected = variant.value;
    const isFinish = selected === 'finish';
    const current = ++generation;
    file = null;
    share.hidden = true;
    download.hidden = true;
    if (download.hasAttribute('href')) {
      URL.revokeObjectURL(download.href);
      download.removeAttribute('href');
    }
    status.textContent = 'Je kaart wordt gemaakt…';
    const fail = () => {
      lastVariant = null;
      status.textContent = 'De kaart kon niet worden gemaakt. Je kunt de wedstrijdlink delen via Meer opties.';
    };
    try {
      drawCard(isFinish);
      canvas.toBlob(blob => {
        if (current !== generation) return;
        if (!blob) {
          fail();
          return;
        }
        const filename = 'trizentro-' + dialog.dataset.raceId + (isFinish ? '-finish' : '-story') + '.png';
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
      }, 'image/png');
      lastVariant = selected;
    } catch {
      fail();
    }
  }

  function openStory() {
    const today = dayFormat.format(new Date());
    const raceDay = dialog.dataset.raceDay;
    const finishAvailable = /^\d{4}-\d{2}-\d{2}$/.test(raceDay) && raceDay < today;
    document.getElementById('raceStoryChoice').hidden = !finishAvailable;
    const day = new Date(today + 'T00:00:00Z');
    const daysSinceRace = (day.getTime() - Date.parse(raceDay)) / 86400000;
    if (!finishAvailable) variant.value = 'start';
    else if (!lastVariant && day.getUTCDay() === 1 && daysSinceRace <= 3) variant.value = 'finish';
    dialog.showModal();
    if (lastVariant !== variant.value) prepareCard();
  }

  photoInput.addEventListener('change', async () => {
    const selected = photoInput.files[0];
    if (!selected) return;
    const current = ++photoSelection;
    const url = URL.createObjectURL(selected);
    const image = new Image();
    try {
      image.src = url;
      await image.decode();
      if (current !== photoSelection) return;
      photo = image;
      position.value = '50';
      cropControls.hidden = false;
      prepareCard();
    } catch {
      if (current === photoSelection) {
        photoInput.value = '';
        status.textContent = 'Deze foto kon niet worden geopend. Probeer een JPG of PNG.';
      }
    } finally {
      URL.revokeObjectURL(url);
    }
  });
  position.addEventListener('change', prepareCard);
  document.getElementById('removeRaceStoryPhoto').addEventListener('click', () => {
    ++photoSelection;
    photo = null;
    photoInput.value = '';
    cropControls.hidden = true;
    prepareCard();
  });

  variant.addEventListener('change', prepareCard);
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
