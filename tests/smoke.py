"""Optional browser test. Uses synthetic fixtures, no recruitment site traffic."""
from pathlib import Path
import tempfile
import subprocess
import sys
import os
import json
import time
import secrets
from urllib.request import urlopen, Request
from urllib.error import HTTPError
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    packed = '--packed' in sys.argv
    (root/'dist').mkdir(exist_ok=True)
    token = secrets.token_urlsafe(32)
    cmd = [root/'dist'/'JobHarbor.exe'] if packed else [sys.executable,'app.py']
    proc = subprocess.Popen([*cmd,'--headless'], cwd=root,
        stdout=subprocess.PIPE, env=dict(os.environ, JOBHARBOR_HOME=tmp, JOBHARBOR_TEST_TOKEN=token))
    try:
        url='http://127.0.0.1:18273/#'+token
        for _ in range(150):
            if Path(tmp,'board.sqlite3').exists() or proc.poll() is not None:
                break
            time.sleep(.1)
        assert proc.poll() is None and Path(tmp,'board.sqlite3').exists(), 'Check port 18273'
        base=url.split('#')[0]
        pair=Path(tmp,'pair.txt').read_text()
        browser=pw.chromium.launch(channel='msedge',headless=True)
        page=browser.new_page(viewport={'width':1366,'height':820})
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.goto(url)
        page.wait_for_selector('.empty')
        page.screenshot(path=str(root/'dist'/'first.png'))
        page.click('button[data-page="profile"]')
        page.locator('[name=roles]').fill('算法工程师，视觉算法')
        page.set_input_files('#file',dict(name='demo.txt',mimeType='text/plain',
                            buffer=b'Python PyTorch OpenCV C++'))
        page.get_by_text("demo.txt",exact=True).wait_for(timeout=4000)
        assert 'PyTorch' in page.input_value('[name=skills]')
        page.locator('[name=skills]').fill('Python，PyTorch，OpenCV，C++，深度学习')
        page.locator('[name=city]').fill('杭州，上海，深圳')
        page.click('#profile .primary')
        page.click('[data-action="add"]')
        page.fill('#new [name=title]','视觉算法工程师')
        page.fill('#new [name=company]','云栖科技（示例）')
        page.fill('#new [name=salary]','18-28K')
        page.fill('#new [name=city]','杭州')
        page.fill('#new [name=detail]','Python 深度学习 OpenCV')
        page.click('#new button')
        page.click('tbody button')
        page.select_option('#stage',label='面试')
        page.fill('#note','周五上午')
        page.click('#save')
        page.wait_for_selector('tbody tr')
        jobs=[]
        for i,(name,co,salary,city,tech) in enumerate([
            ('图像算法工程师','青岚智能','20-32K','深圳','Python PyTorch OpenCV'),
            ('计算机视觉算法工程师','知行实验室','18-25K','上海','Python OpenCV'),
            ('感知算法工程师','松屿科技','22-30K','杭州','Python'),
            ('视觉算法实习生','星帆机器人','300元/天','深圳','Python C++'),
            ('深度学习工程师','鹿野网络','15-23K','杭州','Python PyTorch'),
            ('Python 开发工程师','远山数据','15-20K','上海','Python')]):
            jobs.append(dict(title=name,company=co,city=city,detail=tech,salary=salary))
        def collect(path,origin):
            return json.load(urlopen(Request(base+path,data=json.dumps(dict(jobs=jobs)).encode(),
                 headers={'Origin':origin,'X-Harbor':pair})))
        for path,origin in [('state','chrome-extension://test'),('collect','https://example.org')]:
            try:
                collect(path,origin)
                raise AssertionError('unauthorized access')
            except HTTPError as ex:
                assert ex.code==403
        assert collect('collect','chrome-extension://test')['added']==6
        page.reload()
        page.wait_for_selector('tbody tr:nth-child(7)')
        for i,stage in [(2,'已沟通'),(4,'已发简历'),(5,'已回复')]:
            page.click(f'tbody tr[data-job="{i}"] button')
            page.select_option('#stage',label=stage)
            with page.expect_response('**/update'):
                page.click('#save')
            page.wait_for_selector('dialog',state='hidden')
        page.mouse.move(10,10)
        page.evaluate("document.getElementById('toast').className=''")
        page.screenshot(path=str(root/'dist'/'dashboard.png'))
        page.click('[data-page="review"]')
        assert page.locator('tbody tr').count()==3
        page.click('[data-page="history"]')
        page.fill('#q','云栖')
        page.click('tbody button')
        assert page.input_value('#note')=='周五上午'
        page.click('.close')
        with page.expect_download() as download:
            page.click('[data-action=export]')
        assert download.value.suggested_filename.endswith('.xlsx')
        page.set_viewport_size({'width':390,'height':800})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors,errors
        script=(root/'extension'/'popup.js').read_text('utf-8').split('const $ =')[0]
        page.goto('about:blank')
        page.set_content('<div class="job-card-box"><a class="job-name" href="https://www.zhipin.com/job_detail/abc.html">测试岗位</a></div><textarea id="chat-input"></textarea>')
        page.add_script_tag(content=script)
        assert page.evaluate("inspectPage('save','')[0].title")=='测试岗位'
        page.evaluate("inspectPage('fill','招呼语')")
        assert page.input_value('#chat-input')=='招呼语'
        page.set_content("""<ul class="user-list-content"><li class="active"><span class="name-text">Mock</span></li></ul>
        <div ka="geek_chat_job_detail">Dev</div><div class="panel-resume"><ul class="resume-list">
        <li class="active">sample.pdf</li></ul><button class="btn-confirm" onclick="window.clicked++">确认发送</button></div>""")
        page.evaluate('window.clicked=0; window.confirm=()=>false')
        page.evaluate("inspectPage('send','')")
        assert page.evaluate('clicked')==0
        page.evaluate("window.confirm=()=>true; inspectPage('send','')")
        assert page.evaluate('clicked')==1
        page.evaluate("document.querySelector('.resume-list').innerHTML+='<li class=active>other.pdf</li>'; inspectPage('send','')")
        assert page.evaluate('clicked')==1
        print('Browser smoke passed')
        browser.close()
    finally:
        if proc.poll() is None:
            try:
                urlopen(Request(url.split('#')[0]+'quit',data=b'{}',headers={'X-Harbor':token}),timeout=3)
            except OSError:
                proc.terminate()
        proc.wait()
