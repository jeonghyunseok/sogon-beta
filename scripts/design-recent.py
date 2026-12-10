import asyncio, functools, http.server, os, socketserver, threading
_HERE=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS='/workspace/.sys/libs/usr/lib/x86_64-linux-gnu'
if os.path.isdir(LIBS): os.environ['LD_LIBRARY_PATH']=LIBS+':'+LIBS+'/nss'
from playwright.async_api import async_playwright
ROOT=_HERE; OUT=os.path.join(ROOT,'shots-v0916'); PORT=8806
def serve():
    h=functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    class Q(socketserver.TCPServer): allow_reuse_address=True
    s=Q(('127.0.0.1',PORT),h); threading.Thread(target=s.serve_forever,daemon=True).start(); return s
async def main():
    srv=serve()
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox'])
        for theme in ('light','dark'):
            for w,h,tag,mob in ((390,844,'m',True),(1280,800,'d',False)):
                ctx=await b.new_context(viewport={'width':w,'height':h}, is_mobile=mob, has_touch=mob, device_scale_factor=2)
                page=await ctx.new_page()
                await page.route('https://cdn.jsdelivr.net/**', lambda r: r.abort())
                await page.add_init_script(f"""try{{localStorage.setItem('mg.v2.settings', JSON.stringify({{theme:'{theme}'}}));}}catch(e){{}}""")
                await page.goto(f'http://127.0.0.1:{PORT}/index.html'); await page.wait_for_timeout(800)
                # 샘플 두 개 열고 첫 화면으로
                await page.click('.start [data-action="start:sample"]'); await page.wait_for_timeout(1500)
                await page.click('.brand[data-action="new"]'); await page.wait_for_timeout(400)
                await page.click('.top-r [data-action="modal:menu"]'); await page.wait_for_timeout(350)
                await page.click('.modal [data-action="start:sample"]'); await page.wait_for_timeout(1500)
                await page.click('.brand[data-action="new"]'); await page.wait_for_timeout(600)
                await page.screenshot(path=f'{OUT}/{tag}-{theme}-06-recent.png')
                print('✓', tag, theme)
                await ctx.close()
        await b.close()
    srv.shutdown()
asyncio.run(main())
