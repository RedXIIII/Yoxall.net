"use strict";
const start = document.querySelector('#start');
const save = document.querySelector('#save');
const note = document.querySelector('#note');
const secret = location.hash.slice(1);
const hash = "95dad99974b884508abc56ce69413890eb19504db8edf8816eb4f23935369115";
if (!/^[0-9a-f]{64}$/.test(secret)) {
  start.textContent = "Full link required";
  note.textContent = "Open the original link including everything after the #. The key stays in your browser.";
} else if (!globalThis.crypto?.subtle) {
  start.textContent = "Open in Chrome";
} else {
  start.disabled = false;
  start.textContent = "Download APK";
  note.textContent = "Your browser will unlock and verify the app on this phone.";
  start.onclick = async () => {
    start.disabled = true;
    start.textContent = "Downloading…";
    note.textContent = "Keep this page open until the download finishes.";
    try {
      const response = await fetch("./package.bin", {credentials:"omit", referrerPolicy:"no-referrer"});
      if (!response.ok) throw Error();
      const payload = new Uint8Array(await response.arrayBuffer());
      start.textContent = "Verifying…";
      const key = await crypto.subtle.importKey("raw",Uint8Array.from(secret.match(/../g),x=>parseInt(x,16)),"AES-GCM",false,["decrypt"]);
      const apk = await crypto.subtle.decrypt({name:"AES-GCM",iv:payload.subarray(0,12)},key,payload.subarray(12));
      const checked = new Uint8Array(await crypto.subtle.digest("SHA-256",apk));
      if (Array.from(checked,n=>n.toString(16).padStart(2,"0")).join("") !== hash) throw Error();
      save.href = URL.createObjectURL(new Blob([apk],{type:"application/vnd.android.package-archive"}));
      save.textContent = "Save APK again";
      start.hidden = true;
      save.hidden = false;
      note.textContent = "File verified. If the download didn’t start, tap Save APK again or open the original link in Chrome.";
      save.click();
    } catch {
      note.textContent = "Couldn’t verify the file. Check your connection and reopen the full private link in Chrome.";
      start.disabled = false;
      start.textContent = "Try again";
    }
  };
}
