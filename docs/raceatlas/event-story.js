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

  const controls = document.createElement('div');
  controls.style.cssText = 'display:grid;gap:12px;margin:12px 0';
  controls.innerHTML = '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" data-card-mode="start">Ik doe mee</button><button type="button" data-card-mode="finish">Ik ben gefinisht</button></div><label>Formaat <select data-card-format><option value="1920">Story · 9:16</option><option value="1350">Post · 4:5</option><option value="1080">Vierkant · 1:1</option></select></label><label>Stijl <select data-card-theme><option value="dark">Sport · donker</option><option value="light">Clean · licht</option><option value="lime">Energy · lime</option></select></label><div data-card-finish hidden><label>Jouw eindtijd (optioneel) <input data-card-time maxlength="14" placeholder="04:58:32" inputmode="text"></label><label>Prestatie <select data-card-badge><option>FINISHER</option><option>PERSONAL BEST</option><option>MIJN EERSTE FINISH</option><option>MEDAL MONDAY</option></select></label></div>';
  canvas.before(controls);
  const format=controls.querySelector('[data-card-format]');
  const theme=controls.querySelector('[data-card-theme]');
  const finishFields=controls.querySelector('[data-card-finish]');
  const finishTime=controls.querySelector('[data-card-time]');
  const badge=controls.querySelector('[data-card-badge]');
  const photoControls=photoInput.closest('.race-story-photo-controls');
  const modeButtons=controls.querySelectorAll('[data-card-mode]');
  const choice=document.getElementById('raceStoryChoice');
  function syncControls(){
    const finish=variant.value==='finish';
    choice.hidden=true;
    finishFields.hidden=!finish;
    if(photoControls)photoControls.hidden=!finish;
    for(const b of modeButtons){b.setAttribute('aria-pressed',String(b.dataset.cardMode===variant.value));b.style.fontWeight=b.dataset.cardMode===variant.value?'800':'400';}
    canvas.style.aspectRatio='1080 / '+format.value;
    canvas.style.height='auto';
  }
  for(const b of modeButtons)b.addEventListener('click',()=>{variant.value=b.dataset.cardMode;prepareCard();});
  for(const el of [format,theme,badge])el.addEventListener('change',prepareCard);
  finishTime.addEventListener('input',prepareCard);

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

  function drawCard(isFinish) {
    canvas.width=1080;canvas.height=Number(format.value);
    const ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('Canvas unavailable');
    const H=canvas.height,W=1080,P=76;
    const light=theme.value==='light',lime=theme.value==='lime';
    const bg=light?'#f1f5f2':lime?'#c7ff37':'#071925';
    const ink=light||lime?'#071925':'#f5fbf8';
    const accent=light||lime?'#24583c':isFinish?'#ffd873':'#c7ff37';
    const hasPhoto=isFinish&&photo;
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    ctx.textBaseline='top';
    const line=(t,x,y,size,color=ink,weight=800,max=W-2*P)=>{ctx.font=weight+' '+size+'px system-ui, sans-serif';ctx.fillStyle=color;ctx.fillText(t,x,y,max);};
    if(hasPhoto){
      const ph=Math.round(H*(H===1080?.39:.45)),pw=W;
      const scale=Math.max(pw/photo.naturalWidth,ph/photo.naturalHeight);
      const w=photo.naturalWidth*scale,h=photo.naturalHeight*scale,offset=Number(position.value)/100;
      ctx.save();ctx.beginPath();ctx.rect(0,0,pw,ph);ctx.clip();ctx.drawImage(photo,(pw-w)*offset,(ph-h)*offset,w,h);ctx.restore();
      const shade=ctx.createLinearGradient(0,ph*.65,0,ph);
      shade.addColorStop(0,'#00000000');shade.addColorStop(1,bg);
      ctx.fillStyle=shade;ctx.fillRect(0,ph*.65,W,ph*.35);
    }else{
      ctx.save();ctx.globalAlpha=.07;ctx.translate(W*.72,H*.26);ctx.rotate(-.16);
      line(isFinish?'✓':'Z',-250,-170,Math.round(H*.35),ink,900,900);ctx.restore();
    }
    const start=hasPhoto?Math.round(H*(H===1080?.39:.45)):Math.round(H*.20);
    const footer=H-140;
    const heading=isFinish?badge.value:'IK DOE MEE.';
    line(heading,P,start,hasPhoto?48:64,accent,900);
    let y=start+(hasPhoto?76:104);
    const time=isFinish?finishTime.value.trim():'';
    if(time){line(time,P,y,H===1080?104:132,ink,900);y+=H===1080?127:156;}
    const metadata=[dialog.dataset.raceDate,dialog.dataset.racePlace].filter(Boolean).join(' · ');
    const available=Math.max(84,footer-y-95);
    let size=hasPhoto?82:110, titleLines;
    do{ctx.font='850 '+size+'px system-ui, sans-serif';titleLines=linesFor(ctx,title,W-2*P);if(titleLines.length*size*1.12<=available||size<=28)break;size-=4;}while(true);
    titleLines.forEach((v,i)=>line(v,P,y+i*size*1.12,size,ink,850));
    y+=titleLines.length*size*1.12+18;
    line(metadata,P,Math.min(y,footer-51),32,ink,600);
    ctx.fillStyle=accent;ctx.fillRect(P,footer, W-2*P,3);
    line('TRIZENTRO',P,footer+23,34,accent,900);
    ctx.textAlign='right';line('trizentro.com',W-P,footer+23,29,ink,600);ctx.textAlign='left';
  }

  function prepareCard() {
    syncControls();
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
    choice.hidden = true;
    const day = new Date(today + 'T00:00:00Z');
    const daysSinceRace = (day.getTime() - Date.parse(raceDay)) / 86400000;
    if (!lastVariant && !finishAvailable) variant.value = 'start';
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
  openButton.textContent = 'Maak wedstrijd- of finishkaart';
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
  document.getElementById('copyRaceStoryLink').addEventListener('click', async () => {
    const link = new URL(location.pathname, location.origin);
    link.search = new URLSearchParams({
      utm_source: 'instagram',
      utm_medium: 'social',
      utm_campaign: variant.value === 'finish' ? 'medal_monday_story' : 'race_start_story'
    }).toString();
    const field = document.getElementById('raceStoryLink');
    const linkStatus = document.getElementById('raceStoryLinkStatus');
    try {
      await navigator.clipboard.writeText(link.href);
      field.hidden = true;
      linkStatus.textContent = 'Link gekopieerd. Plak hem in de linksticker van je Instagram-verhaal.';
    } catch {
      field.value = link.href;
      field.hidden = false;
      field.focus();
      field.select();
      linkStatus.textContent = 'Kopieer de geselecteerde link en plak hem in je linksticker.';
    }
  });
  variant.addEventListener('change', () => {
    document.getElementById('raceStoryLink').hidden = true;
    document.getElementById('raceStoryLinkStatus').textContent = '';
  });
  if (location.hash === '#storykaart') openStory();
})();
