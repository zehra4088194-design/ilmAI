# Headless browser checks for the deep module

Not part of the app build. Used to verify the scenes in a real browser (no Playwright download needed):

```
mkdir /tmp/br && cd /tmp/br && npm init -y && npm i puppeteer-core @sparticuz/chromium
cp <repo>/scripts/deep-browser-smoke/*.mjs /tmp/br/ && mkdir -p /tmp/br/shots
# in the repo: npx vite dev --port 5199 --host 127.0.0.1   (keep it running)
cd /tmp/br && node interact.mjs          # drives every scene, finishes the missions through the UI, reduced motion, mobile
node phenomena-shots.mjs                 # screenshots of the 11 effects at a key frame, into shots/
```
Notes: drop `--single-process` / `--no-zygote` from the chromium args (the script does). Use CDP `Page.captureScreenshot` with
`fromSurface:false` for screenshots, the normal `page.screenshot` crashed this headless build. The main app has its own
"Time" slider and "Pause" button under the scene overlay, so scripts must scope to the scene's (last) controls.
