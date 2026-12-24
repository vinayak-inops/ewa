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
#oval-guide.too-far{border-color:#f59e0b;box-shadow:0 0 0 1px rgba(245,158,11,0.15)}
#oval-guide.too-close{border-color:#ef4444;box-shadow:0 0 0 1px rgba(239,68,68,0.15)}
#oval-guide.misaligned{border-color:#f59e0b;box-shadow:0 0 0 1px rgba(245,158,11,0.15)}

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
var CALIBRATION_FRAMES = 8;
var BLINK_CLOSE_RATIO = 0.70;
var BLINK_OPEN_RATIO = 0.82;
var BLINK_MIN_DURATION_MS = 100;
var BLINK_RECOVERY_MS = 900;
var openEarBaseline = 0;

/* ═══════════════════════════════════════════════════
   STATE
═══════════════════════════════════════════════════ */
var MODE         = 'blink';   /* replaced by buildFaceCameraHtml() */
var MANUAL_CAPTURE = false;
var armed        = false;     /* 'auto' mode: capture starts only after the button is tapped */
var steadyFrames = 0;
var STEADY_NEEDED = 12;       /* ~0.4s of a steady face before auto capture */
var captured     = false;
var blinkPhase = 'calibrating';
var baselineSamples = 0;
var stableFaceFrames = 0;
var blinkStartedAt = 0;
var lastFramingStatus = '';
var blinkConfirmed = false;
var frameCount   = 0;
var rafId        = null;
var processingFrame = false;
var lastFrameSentAt = 0;
var FRAME_PROCESS_INTERVAL_MS = 25;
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

function updateGuidance(message){
  tip.textContent = message;
  postUp({type:'guidance', message:message});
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

function checkFaceFraming(lm){
  var faceWidth = Math.abs(lm[454].x - lm[234].x);
  var faceHeight = Math.abs(lm[152].y - lm[10].y);
  var centerX = (lm[454].x + lm[234].x) / 2;
  var centerY = (lm[152].y + lm[10].y) / 2;
  if(faceWidth < 0.27 || faceHeight < 0.35) return 'too-far';
  if(faceWidth > 0.58 || faceHeight > 0.76) return 'too-close';
  if(centerX < 0.35 || centerX > 0.65 || centerY < 0.25 || centerY > 0.75) return 'misaligned';
  return 'ready';
}

/* ═══════════════════════════════════════════════════
   Capture frame → send base64 JPEG
═══════════════════════════════════════════════════ */
function capture(){
  if(captured){ logWarn('Capture skipped: photo already captured'); return; }
  if(MODE === 'blink' && !blinkConfirmed){ logWarn('Capture skipped: blink not confirmed'); return; }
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

    var dataUrl = cap.toDataURL('image/jpeg',0.95);

    tip.textContent = '✓ Sending…';
    logOk('Photo captured at '+cap.width+'x'+cap.height+'; sending photo event');
    postUp({type:'photo', data:dataUrl, blinkConfirmed:blinkConfirmed});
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
    if(faceNotified){
      logWarn(blinkConfirmed
        ? 'Face lost after blink; photo capture is still queued'
        : 'Face lost before blink confirmation; no photo sent');
      if(!blinkConfirmed) updateGuidance('Face not clear. Center your face inside the oval and hold still.');
    }
    guide.className  = 'searching';
    pill.className   = 'searching';
    pillText.textContent = 'Searching…';
    if(blinkPhase === 'eyes_closed' && Date.now() - blinkStartedAt > BLINK_RECOVERY_MS){
      blinkPhase = 'eyes_open';
      logWarn('Blink timed out while face tracking was lost; waiting for another blink');
    }
    stableFaceFrames = 0;
    faceNotified = false;
    lastFramingStatus = '';
    steadyFrames = 0;
    return;
  }

  /* face present — update pill */
  guide.className = 'face';
  pill.className  = 'face';
  pillText.textContent = 'Face detected';
  if(!faceNotified){
    faceNotified = true;
    logOk('Face detected; watching for an eye blink');
    postUp({type:'face_detected'});
  }
  stableFaceFrames++;
  if(stableFaceFrames < 3){
    updateGuidance('Hold still while the camera checks your face.');
    return;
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
  var framing = checkFaceFraming(lm);
  if(framing !== 'ready'){
    stableFaceFrames = 0;
    if(blinkPhase === 'eyes_closed') blinkPhase = 'eyes_open';
    if(framing !== lastFramingStatus){
      lastFramingStatus = framing;
      if(framing === 'too-far'){
        guide.className = 'too-far'; pillText.textContent = 'Move closer';
        updateGuidance('Your face looks too small. Move closer until it fits inside the oval.');
      } else if(framing === 'too-close'){
        guide.className = 'too-close'; pillText.textContent = 'Move farther';
        updateGuidance('Your face is too close. Move farther back until it fits inside the oval.');
      } else {
        guide.className = 'misaligned'; pillText.textContent = 'Center face';
        updateGuidance('Move your face to the center of the oval.');
      }
      pill.className = 'searching';
      log('Face framing guidance: '+framing+' (width '+(Math.abs(lm[454].x-lm[234].x)).toFixed(3)+', height '+(Math.abs(lm[152].y-lm[10].y)).toFixed(3)+')');
    }
    return;
  }
  if(lastFramingStatus && lastFramingStatus !== 'ready'){
    logOk('Face fits the guide oval');
    updateGuidance('Good position. Hold still and blink once.');
  }
  lastFramingStatus = 'ready';
  var lEAR = ear(lm, L_EYE);
  var rEAR = ear(lm, R_EYE);
  var avg  = (lEAR + rEAR) / 2;
  frameCount++;
  if(blinkPhase === 'calibrating'){
    openEarBaseline = (openEarBaseline * baselineSamples + avg) / (baselineSamples + 1);
    baselineSamples++;
    updateGuidance('Hold still; checking your eyes…');
    if(baselineSamples >= CALIBRATION_FRAMES){
      blinkPhase = 'eyes_open';
      logOk('Eye calibration complete; open-eye EAR '+openEarBaseline.toFixed(3)+'. Waiting for blink.');
      updateGuidance('Look at the camera and blink once.');
    }
    return;
  }

  var closedThreshold = Math.max(0.18, openEarBaseline * BLINK_CLOSE_RATIO);
  var openThreshold = openEarBaseline * BLINK_OPEN_RATIO;
  if(frameCount % 5 === 0){
    log('Eye check: phase '+blinkPhase+', EAR '+avg.toFixed(3)+', close below '+closedThreshold.toFixed(3)+', reopen above '+openThreshold.toFixed(3));
  }

  if(blinkPhase === 'eyes_open'){
    if(avg >= openThreshold){
      openEarBaseline = openEarBaseline * 0.98 + avg * 0.02;
    } else if(avg < closedThreshold){
      blinkPhase = 'eyes_closed';
      blinkStartedAt = Date.now();
      guide.className = 'blink';
      pill.className = '';
      pillText.textContent = 'Blinking…';
      log('Eye closure detected: EAR '+avg.toFixed(3)+' below '+closedThreshold.toFixed(3));
      updateGuidance('Eyes closed detected. Open your eyes to complete the blink.');
    }
    return;
  }

  if(blinkPhase === 'eyes_closed'){
    if(avg >= openThreshold){
      var blinkDuration = Date.now() - blinkStartedAt;
      if(blinkDuration < BLINK_MIN_DURATION_MS){
        blinkPhase = 'eyes_open';
        logWarn('Blink was too fast ('+blinkDuration+' ms); waiting for another blink');
        updateGuidance('Blink was too quick. Close and reopen your eyes at a normal pace.');
      } else {
        blinkConfirmed = true;
        blinkPhase = MANUAL_CAPTURE ? 'awaiting_capture' : 'captured';
        logOk('Blink confirmed: duration '+blinkDuration+' ms; eyes reopened at EAR '+avg.toFixed(3));
        updateGuidance(MANUAL_CAPTURE ? 'Live face confirmed. Tap Capture photo to continue.' : 'Blink detected. Capturing photo…');
        postUp({type:'blink_detected'});
        if(!MANUAL_CAPTURE) capture();
      }
    } else if(Date.now() - blinkStartedAt > BLINK_RECOVERY_MS){
      blinkPhase = 'eyes_open';
      logWarn('Blink timed out before eyes reopened; waiting for another blink');
      updateGuidance('That blink was too slow. Close and reopen your eyes, then try again.');
    }
  }
}

/* ═══════════════════════════════════════════════════
   RAF frame loop  (replaces broken camera_utils)
═══════════════════════════════════════════════════ */
function frameLoop(){
  if(captured){ return; }
  var now = Date.now();
  if(fm && !processingFrame && now - lastFrameSentAt >= FRAME_PROCESS_INTERVAL_MS && vid.readyState >= 2 && vid.videoWidth > 0){
    processingFrame = true;
    lastFrameSentAt = now;
    fm.send({image: vid}).then(function(){
      processingFrame = false;
    }).catch(function(err){
      processingFrame = false;
      logWarn('FaceMesh frame processing failed: '+(err && err.message || String(err)));
    });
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
      video:{ facingMode:'user', width:{ideal:1280}, height:{ideal:720}, frameRate:{ideal:30} },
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
      minDetectionConfidence: 0.4,
      minTrackingConfidence:  0.4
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
window.__capture = function(){
  if(!blinkConfirmed){ logWarn('Manual capture blocked: live blink not confirmed'); return; }
  logOk('Manual capture requested by user');
  capture();
};
window.addEventListener('message', function(e){
  if(e.data === 'arm') window.__arm();
  if(e.data === 'capture') window.__capture();
});

boot().catch(function(e){
  showFatal('Unhandled boot error: '+(e&&e.message||String(e)));
});

})();
</script>
</body>
</html>`;


/** 'blink' = original blink-to-capture; 'auto' = capture automatically as soon as a face is steady. */
export function buildFaceCameraHtml(mode: 'blink' | 'blink-manual' | 'auto' = 'blink'): string {
  if(mode === 'auto'){
    return FACE_CAMERA_HTML
      .replace("var MODE         = 'blink';", "var MODE         = 'auto';")
      .replace("var armed        = false;", "var armed        = true;");
  }
  return mode === 'blink-manual'
    ? FACE_CAMERA_HTML.replace('var MANUAL_CAPTURE = false;', 'var MANUAL_CAPTURE = true;')
    : FACE_CAMERA_HTML;
}
