# WebAR QA

`/demo/webar` uses the Memory Lens dialog, camera lifecycle, CSS and OpenCV worker. The demo reads two generated PNGs from `server/qa/webar-targets/`. The page and images require the QA gate. The mock poster uses a bundled Memory Kit layout and storefront image. The demo makes no calls to Account, Order or the invitation BFF.

## Run on HTTPS

Set the following server runtime variables on a separate development or staging instance.

```dotenv
MEMORA_DEPLOYMENT_TIER=qa
MEMORA_WEBAR_DEMO=1
MEMORA_WEBAR_QA_ORIGIN=https://your-qa-host.example
```

The QA ingress terminates TLS, passes the exact configured public `Host`, and sets `X-Forwarded-Proto` itself. The public origin must be HTTPS and have no path. The production deployment leaves the demo variables unset. `/demo/webar` and its target routes return HTTP `404` if the deployment tier, flag, HTTPS or host fails the gate.

For a temporary phone preview, publish only `/demo/webar`, the two target paths and their static assets. The preview used a loopback-only relay and Cloudflare Quick Tunnel. This kind of URL works while the preview and tunnel processes are running. [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)

## Phone test

1. Open `/demo/webar/target/soundwave` or `/demo/webar/target/fingerprint` on a laptop and display or print the PNG. Keep the whole image visible, including the corner marks.
2. Open `/demo/webar` on the phone, select the same target and tap **Open WebAR**. Allow camera access, then fit the PNG in the guide. The recognition transition plays automatically and stops the camera. Close the scanner to return to the demo, or open it again to rescan.
3. Select **Kéo dài bước chuẩn bị** before opening the scanner to observe loading. To test denial, block camera access in the browser. To test timeout, point away from the target for 35 seconds. Use **Try again** for recovery.
4. Use **Xem Digital Memory mẫu** on the QA page to inspect the storefront's poster renderer independently of scanner recognition.
