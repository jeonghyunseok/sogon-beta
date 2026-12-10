import asyncio, functools, http.server, os, socketserver, threading
LIBS='/workspace/.sys/libs/usr/lib/x86_64-linux-gnu'
if os.path.isdir(LIBS): os.environ['LD_LIBRARY_PATH']=LIBS+':'+LIBS+'/nss'
from playwright.async_api import async_playwright
ROOT='/workspace/projects/sogon-free-beta'; OUT=os.path.join(ROOT,'shots-v0916')
def serve():
    h=functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    class Q(socketserver.TCPServer): allow_reuse_address=True
    s=Q(('127.0.0.1',8807),h); threading.Thread(target=s.serve_forever,daemon=True).start(); return s
async def main():
    srv=serve()
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox'])
        for w,h in ((320,700),(360,760)):
            ctx=await b.new_context(viewport={'width':w,'height':h}, is_mobile=True, has_touch=True, device_scale_factor=2)
            page=await ctx.new_page()
            await page.route('https://cdn.jsdelivr.net/**', lambda r: r.abort())
            await page.goto(f'http://127.0.0.1:8807/index.html'); await page.wait_for_timeout(900)
            await page.screenshot(path=f'{OUT}/m-{w}-home.png')
            ov=await page.evaluate("() => document.documentElement.scrollWidth - innerWidth")
            print(w, 'overflow', ov)
            await ctx.close()
        await b.close()
    srv.shutdown()
asyncio.run(main())
