const $ = id => document.getElementById(id);
const video = $('video');
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
let stream = null, timer = null, lauf = 0;

const merke = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const lies = k => { try { return localStorage.getItem(k); } catch { return null; } };
const status = t => { $('status').textContent = t; };

function stoppe() {
  lauf++;
  clearTimeout(timer);
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = null;
  video.srcObject = null;
  $('bild').hidden = true;
}

async function starte(deviceId) {
  stoppe();
  const meinLauf = lauf;
  $('ergebnis').hidden = true;
  if (typeof jsQR !== 'function') return status('Der QR-Leser konnte nicht geladen werden. Bitte Internet prüfen und Seite neu laden.');
  if (!navigator.mediaDevices?.getUserMedia) return status('Dieser Browser erlaubt hier keine Kamera. Seite über https öffnen (z. B. GitHub Pages) und Chrome oder Edge nutzen.');
  status('Kamera wird gestartet …');
  const groesse = { width: { ideal: 1280 }, height: { ideal: 720 } };
  try {
    let neu;
    try {
      neu = await navigator.mediaDevices.getUserMedia({ video: deviceId ? { ...groesse, deviceId: { exact: deviceId } } : groesse });
    } catch (e) {
      // Gemerkte Kamera ist nicht mehr da: irgendeine nehmen
      if (!deviceId || e.name === 'NotAllowedError') throw e;
      neu = await navigator.mediaDevices.getUserMedia({ video: groesse });
    }
    if (meinLauf !== lauf) return neu.getTracks().forEach(t => t.stop());
    stream = neu;
    video.srcObject = stream;
    $('bild').hidden = false;
    await video.play();
    await listeKameras();
    $('start').hidden = true;
    $('leiste').hidden = false;
    status('QR-Code vor die Webcam halten.');
    suche(meinLauf);
  } catch (e) {
    if (meinLauf !== lauf) return;
    stoppe();
    $('start').hidden = false;
    $('leiste').hidden = true;
    status({
      NotAllowedError: 'Kamera wurde nicht erlaubt. Bitte oben in der Adresszeile die Kamera freigeben.',
      NotFoundError: 'Keine Kamera gefunden. Ist die Webcam eingesteckt?',
      NotReadableError: 'Die Kamera wird gerade von einem anderen Programm benutzt.'
    }[e.name] || 'Kamera-Fehler: ' + e.name);
  }
}

async function listeKameras() {
  const liste = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
  const aktiv = stream?.getVideoTracks()[0].getSettings().deviceId;
  $('kameras').replaceChildren(...liste.map((d, i) => new Option(d.label || 'Kamera ' + (i + 1), d.deviceId, false, d.deviceId === aktiv)));
}

function suche(meinLauf) {
  if (meinLauf !== lauf) return;
  const w = video.videoWidth, h = video.videoHeight;
  if (w && h) {
    canvas.width = w; canvas.height = h;
    ctx.drawImage(video, 0, 0, w, h);
    const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h);
    if (code?.data) return zeige(code.data);
  }
  timer = setTimeout(() => suche(meinLauf), 200);
}

function webAdresse(t) {
  try {
    const u = new URL(t.trim());
    return ['http:', 'https:'].includes(u.protocol) ? u.href : null;
  } catch { return null; }
}

function zeige(inhalt) {
  stoppe(); // Kamera aus, solange das Ergebnis gezeigt wird
  piep();
  $('text').textContent = inhalt;
  $('oeffnen').hidden = !webAdresse(inhalt);
  $('leiste').hidden = true;
  $('ergebnis').hidden = false;
  status('Code erkannt.');
}

let audio;
function piep() {
  try {
    const o = audio.createOscillator();
    o.frequency.value = 880;
    o.connect(audio.destination);
    o.start(); o.stop(audio.currentTime + 0.15);
  } catch {}
}

function los(id) {
  try { audio ||= new AudioContext(); audio.resume(); } catch {}
  starte(id);
}

$('start').onclick = () => los(lies('kamera'));
$('weiter').onclick = () => los(lies('kamera'));
$('kameras').onchange = e => { merke('kamera', e.target.value); los(e.target.value); };
$('spiegeln').onclick = () => merke('spiegel', video.classList.toggle('spiegel') ? '1' : '0');
$('stopp').onclick = () => { stoppe(); $('leiste').hidden = true; $('start').hidden = false; status('Kamera ist aus.'); };
$('oeffnen').onclick = () => { const u = webAdresse($('text').textContent); if (u) window.open(u, '_blank', 'noopener'); };
$('kopieren').onclick = async () => {
  try { await navigator.clipboard.writeText($('text').textContent); status('Kopiert.'); }
  catch { status('Kopieren ging nicht. Bitte Text markieren.'); }
};
if (lies('spiegel') === '0') video.classList.remove('spiegel');
