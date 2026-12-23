/**
 * Self-contained HTML for the in-WebView / iframe face detection page.
 *
 * FIX: removed @mediapipe/camera_utils (that CDN version is broken).
 *      Replaced with a native requestAnimationFrame loop — more reliable.
 *
 * Loads only:
 *   @mediapipe/face_mesh  (WASM + JS, self-hosted via locateFile → CDN)
 *
 * All log steps are both:
 *   • shown in the on-screen #log div (visible in the iframe/WebView)
 *   • sent as postMessage({ type:'log', message }) so you can read them
 *     in the React Native / browser console via onMessage
 */
export const FACE_CAMERA_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"/>
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:100%;height:100%;background:#0d1117;overflow:hidden;
  font-family:system-ui,-apple-system,sans-serif;color:#f1f5f9}

/* camera fills the entire viewport */
#cam-box{position:fixed;inset:0;background:#000}
video{position:absolute;inset:0;width:100%;height:100%;
  object-fit:cover;transform:scaleX(-1)}
canvas#ov{position:absolute;inset:0;width:100%;height:100%;
  pointer-events:none;transform:scaleX(-1)}

/* oval wrapper — centred */
#oval-wrap{
  position:absolute;top:50%;left:50%;
  transform:translate(-50%,-54%);
  width:min(56vw,210px);
  aspect-ratio:3/4;
  pointer-events:none}

/* oval border ring */
#oval-guide{
  position:absolute;inset:0;
  border:2.5px solid #22c55e;
  border-radius:50%;
  transition:border-color .25s, box-shadow .25s;
  box-shadow: 0 0 0 1px rgba(34,197,94,0.15)}
#oval-guide.searching{
  border-color:rgba(148,163,184,0.5);
  box-shadow:none}
#oval-guide.blink{
  border-color:#f59e0b;
  box-shadow: 0 0 0 1px rgba(245,158,11,0.15)}

/* silhouette SVG inside oval */
#silhouette{
  position:absolute;
  left:50%;top:52%;
  transform:translate(-50%,-50%);
  width:62%;
  opacity:0.22}

/* status pill — anchored to bottom of oval, centered */
#status-pill{
  position:absolute;
  bottom:-14px;
  left:50%;
  transform:translateX(-50%);
  display:flex;align-items:center;gap:5px;
  padding:4px 13px;
  border-radius:999px;
  font-size:11px;font-weight:700;
  white-space:nowrap;
  transition:background .25s,color .25s;
  background:#f59e0b;color:#3b2300}
#status-pill.face{background:#22c55e;color:#052e14}

#status-pill .dot{
  width:6px;height:6px;border-radius:50%;
  background:currentColor;flex-shrink:0}

/* hide old tip */
#tip{display:none}
#wrap{display:contents}
#log-panel{display:none}
</style>
</head>
<body>
<div id="wrap">
  <div id="cam-box">
    <video id="vid" autoplay muted playsinline></video>
    <canvas id="ov"></canvas>

    <div id="oval-wrap">
      <div id="oval-guide" class="searching"></div>

      <!-- head + shoulders silhouette -->
      <svg id="silhouette" viewBox="0 0 100 130" fill="none" xmlns="http://www.w3.org/2000/svg">
        <!-- head -->
        <ellipse cx="50" cy="38" rx="26" ry="30" fill="white"/>
        <!-- neck -->
        <rect x="41" y="66" width="18" height="12" rx="4" fill="white"/>
        <!-- shoulders -->
        <path d="M4 130 C4 100 18 90 50 88 C82 90 96 100 96 130Z" fill="white"/>
      </svg>

      <div id="status-pill" class="searching">
        <span class="dot"></span>
        <span id="pill-text">Searching…</span>
      </div>
    </div>

    <div id="tip">Starting…</div>
  </div>
</div>

<script>
(function(){
'use strict';

/* ═══════════════════════════════════════════════════
   CONSTANTS
═══════════════════════════════════════════════════ */
var FM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619';
/* NOTE: camera_utils CDN is broken — we use RAF instead (see frameLoop) */

var L_EYE       = [33,160,158,133,153,144];
var R_EYE       = [362,385,387,263,373,380];
var EAR_THRESH  = 0.22;   /* < this = eyes closed          */
var CLOSED_MIN  = 2;      /* consecutive closed frames needed */
var CAPTURE_LAG = 80;     /* ms after eye-open to snap photo  */

/* ═══════════════════════════════════════════════════
   STATE
═══════════════════════════════════════════════════ */
var MODE         = 'blink';   /* replaced by buildFaceCameraHtml() */
var armed        = false;     /* 'auto' mode: capture starts only after the button is tapped */
var steadyFrames = 0;
var STEADY_NEEDED = 12;       /* ~0.4s of a steady face before auto capture */
var captured     = false;
var closedCount  = 0;
var eyeWasClosed = false;
var frameCount   = 0;
var rafId        = null;
var fm           = null;   /* FaceMesh instance */

/* ═══════════════════════════════════════════════════
   DOM
═══════════════════════════════════════════════════ */
var vid        = document.getElementById('vid');
var guide      = document.getElementById('oval-guide');
var pill       = document.getElementById('status-pill');
var pillText   = document.getElementById('pill-text');
var tip        = document.getElementById('tip');
var faceNotified = false;

/* ═══════════════════════════════════════════════════
   LOGGING  (console + postMessage only — no on-screen output)
═══════════════════════════════════════════════════ */
function log(msg, level){
  level = level || 'info';
  postUp({type:'log', level:level, message:msg});
}

function logOk  (m){ log(m,'ok');    }
function logWarn(m){ log(m,'warn');  }
function logErr (m){ log(m,'error'); }

/* ═══════════════════════════════════════════════════
   postMessage bridge (RN WebView + iframe parent)
═══════════════════════════════════════════════════ */
function postUp(obj){
  var s = JSON.stringify(obj);
  if(window.ReactNativeWebView){
    window.ReactNativeWebView.postMessage(s);
  } else {
    try{ window.parent.postMessage(s,'*'); }catch(e){}
    try{ window.postMessage(s,'*'); }catch(e){}
  }
}

/* ═══════════════════════════════════════════════════
   UI helpers
═══════════════════════════════════════════════════ */
function showFatal(msg){
  logErr(msg);
  tip.textContent = '⚠ Error';
  tip.style.color = '#f87171';
  postUp({type:'error', message:msg});
}

/* ═══════════════════════════════════════════════════
   EAR math
═══════════════════════════════════════════════════ */
function dist(a,b){
  return Math.sqrt((a.x-b.x)*(a.x-b.x)+(a.y-b.y)*(a.y-b.y));
}
function ear(lm,idx){
  var p = idx.map(function(i){ return lm[i]; });
  return (dist(p[1],p[5])+dist(p[2],p[4]))/(2*dist(p[0],p[3]));
}

/* ═══════════════════════════════════════════════════
   Capture frame → send base64 JPEG
═══════════════════════════════════════════════════ */
function capture(){
  if(captured) return;
  captured = true;
  if(rafId){ cancelAnimationFrame(rafId); rafId=null; }

  tip.textContent = '📸 Capturing…';

  try{
    var cap = document.createElement('canvas');
    cap.width  = vid.videoWidth  || 640;
    cap.height = vid.videoHeight || 480;

    var ctx = cap.getContext('2d');
    /* flip back to natural (un-mirrored) for server */
    ctx.translate(cap.width,0);
    ctx.scale(-1,1);
    ctx.drawImage(vid,0,0);

    var dataUrl = cap.toDataURL('image/jpeg',0.88);

    tip.textContent = '✓ Sending…';
    postUp({type:'photo', data:dataUrl});
  }catch(e){
    showFatal('Capture failed: '+(e&&e.message||String(e)));
  }
}

/* ═══════════════════════════════════════════════════
   FaceMesh results → EAR blink detection
═══════════════════════════════════════════════════ */
function onResults(res){
  if(captured) return;

  var lms = res && res.multiFaceLandmarks;
  var hasFace = lms && lms.length > 0;

  if(!hasFace){
    guide.className  = 'searching';
    pill.className   = 'searching';
    pillText.textContent = 'Searching…';
    closedCount  = 0;
    eyeWasClosed = false;
    faceNotified = false;
    steadyFrames = 0;
    return;
  }

  /* face present — update pill */
  guide.className = 'face';
  pill.className  = 'face';
  pillText.textContent = 'Face detected';
  if(!faceNotified){
    faceNotified = true;
    postUp({type:'face_detected'});
  }

  if(MODE === 'auto'){
    if(!armed){
      tip.textContent = 'Position your face in the oval — capturing automatically';
      return;
    }
    steadyFrames++;
    pillText.textContent = 'Hold still…';
    tip.textContent = 'Hold still — capturing automatically';
    if(steadyFrames >= STEADY_NEEDED) capture();
    return;
  }

  var lm  = lms[0];
  var lEAR = ear(lm, L_EYE);
  var rEAR = ear(lm, R_EYE);
  var avg  = (lEAR + rEAR) / 2;
  frameCount++;

  if(avg < EAR_THRESH){
    closedCount++;
    if(closedCount === CLOSED_MIN){
      eyeWasClosed = true;
      guide.className  = 'blink';
      pill.className   = '';
      pillText.textContent = 'Blinking…';
    }
  } else {
    if(eyeWasClosed){
      postUp({type:'blink_detected'});
      setTimeout(capture, CAPTURE_LAG);
    }
    eyeWasClosed = false;
    closedCount  = 0;
    if(!captured){
      guide.className = 'face';
      pill.className  = 'face';
      pillText.textContent = 'Face detected';
    }
  }
}

/* ═══════════════════════════════════════════════════
   RAF frame loop  (replaces broken camera_utils)
═══════════════════════════════════════════════════ */
function frameLoop(){
  if(captured){ return; }
  if(fm && vid.readyState >= 2 && vid.videoWidth > 0){
    fm.send({image: vid}).catch(function(){});
  }
  rafId = requestAnimationFrame(frameLoop);
}

/* ═══════════════════════════════════════════════════
   Script loader
═══════════════════════════════════════════════════ */
function loadScript(src){
  return new Promise(function(resolve, reject){
    var s = document.createElement('script');
    s.src = src;
    s.onload  = resolve;
    s.onerror = function(){ reject(new Error('Script load failed: '+src)); };
    document.head.appendChild(s);
  });
}

/* ═══════════════════════════════════════════════════
   BOOT sequence
═══════════════════════════════════════════════════ */
async function boot(){
  /* 1 — load FaceMesh JS */
  try{
    await loadScript(FM_CDN+'/face_mesh.js');
  }catch(e){
    showFatal('face_mesh.js load error: '+(e&&e.message));
    return;
  }

  /* 2 — camera */
  var stream;
  try{
    stream = await navigator.mediaDevices.getUserMedia({
      video:{ facingMode:'user', width:{ideal:640}, height:{ideal:480} },
      audio:false
    });
  }catch(e){
    showFatal('Camera error ('+e.name+'): '+e.message);
    return;
  }

  vid.srcObject = stream;
  await new Promise(function(r){ vid.onloadedmetadata = r; });

  /* 3 — FaceMesh init */
  try{
    fm = new window.FaceMesh({
      locateFile: function(f){ return FM_CDN+'/'+f; }
    });
    fm.setOptions({
      maxNumFaces:      1,
      refineLandmarks:  true,
      minDetectionConfidence: 0.5,
      minTrackingConfidence:  0.5
    });
    fm.onResults(onResults);
    await fm.send({image:vid});
  }catch(e){
    showFatal('FaceMesh init error: '+(e&&e.message));
    return;
  }

  /* 4 — start RAF loop */
  tip.textContent = MODE === 'auto'
    ? 'Position your face in the oval — capturing automatically'
    : 'Look straight and blink once';
  frameLoop();
}

window.__arm = function(){ armed = true; steadyFrames = 0; };
window.addEventListener('message', function(e){ if(e.data === 'arm') window.__arm(); });

boot().catch(function(e){
  showFatal('Unhandled boot error: '+(e&&e.message||String(e)));
});

})();
</script>
</body>
</html>`;


/** 'blink' = original blink-to-capture; 'auto' = capture automatically as soon as a face is steady. */
export function buildFaceCameraHtml(mode: 'blink' | 'auto' = 'blink'): string {
  return mode === 'auto'
    ? FACE_CAMERA_HTML
        .replace("var MODE         = 'blink';", "var MODE         = 'auto';")
        .replace("var armed        = false;", "var armed        = true;")
    : FACE_CAMERA_HTML;
}
