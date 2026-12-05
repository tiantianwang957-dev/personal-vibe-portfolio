from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
import threading, subprocess, math
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root/'public')))
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
    browser=p.chromium.launch(channel='msedge',headless=True)
    page=browser.new_page(viewport={'width':1440,'height':900},device_scale_factor=1)
    page.goto(f'http://127.0.0.1:{server.server_port}/demo/usage-platform-full/index.html')
    page.wait_for_timeout(2500)
    print(page.locator('.nav').inner_text(),flush=True)
    for view in ['overview','ranking','push','workflow','usage']:
        page.locator(f'.nav [data-view="{view}"]').click()
        page.wait_for_timeout(1300)
        frames=root/'tmp'/('record-'+view);frames.mkdir(exist_ok=True)
        page.screenshot(path=str(root/'public/media/usage-platform'/('tour-'+view+'.jpg')))
        for i in range(48):
            # Record an actual page browse; return to the start for a seamless loop.
            page.evaluate('(y)=>window.scrollTo(0,y)',int(360*(1-math.cos(2*math.pi*i/47))/2))
            page.screenshot(path=str(frames/f'{i:03d}.png'))
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-framerate','8','-i',str(frames/'%03d.png'),'-c:v','libx264','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart',str(root/'public/media/usage-platform'/('tour-'+view+'.mp4'))],check=True)
        print('recorded',view,flush=True)
    browser.close()
server.shutdown()
