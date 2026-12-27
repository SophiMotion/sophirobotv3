"""Local-only SophiRobot Arduino Q development server. Python 3.9+, no pip dependencies."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from http.client import HTTPConnection
from pathlib import Path
from threading import Lock, Thread
from zipfile import ZipFile, ZIP_DEFLATED
import argparse
import io
import json
import os
import re
import secrets
import shlex
import shutil
import subprocess
import tempfile
import time
import webbrowser

ROOT = Path(__file__).resolve().parents[1]
CACHE = Path.home() / 'Library/Caches/SophiRobot/q-1.1.0'
IDE = '/Applications/Arduino IDE.app/Contents/Resources/app/lib/backend/resources/arduino-cli'
CLI = shutil.which('arduino-cli') or (IDE if Path(IDE).exists() else None)
CFG = CACHE / 'arduino.yaml'
ADB = shutil.which('adb') or next((str(path) for root in [CACHE/'target', Path.home()/'Library/Arduino15', Path.home()/'.arduino15']
                                   for path in root.glob('packages/arduino/tools/adb/*/adb') if path.is_file()), None)
BOARDS = {'unoq': ('uno-q','arduino,imola'), 'ventunoq': ('ventuno-q','arduino,monza')}
TOKEN = secrets.token_urlsafe(32)
STATIC = {'index.html':'text/html; charset=utf-8', 'style.css':'text/css', 'app.js':'text/javascript; charset=utf-8',
          'pick.html':'text/html', 'arduino.html':'text/html', 'assets/brand.svg':'image/svg+xml',
          'assets/geist.woff2':'font/woff2', **{'apps/sophi-'+k+'.zip':'application/zip' for k,_ in BOARDS.values()}}
STATIC.update({f.relative_to(ROOT).as_posix(): 'image/webp' for f in (ROOT/'assets/scenes').glob('*.webp') if f.is_file() and not f.is_symlink()})
for ext, mime in [('jpg','image/jpeg'),('webp','image/webp'),('png','image/png')]:
    STATIC.update({f.relative_to(ROOT).as_posix(): mime for f in (ROOT/'assets/hardware').glob('*.'+ext) if f.is_file() and not f.is_symlink()})
STATIC.update({f.relative_to(ROOT).as_posix(): 'image/jpeg' for f in (ROOT/'assets/studio').glob('*.jpg') if f.is_file() and not f.is_symlink()})


def run(args, timeout=12, data=None):
    res = subprocess.run(args, input=data, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=timeout)
    text = res.stdout.decode('utf8', 'replace').strip()
    if res.returncode:
        raise ValueError(text[-5000:] or f'进程退出码 {res.returncode}')
    return text


def devices():
    if not ADB:
        raise ValueError('缺少 ADB。请安装 Android Platform Tools 或 Arduino Q Boards。')
    options = []
    for line in run([ADB,'devices','-l']).splitlines():
        cols = line.split()
        if len(cols) > 1 and cols[1] in ('device','unauthorized','offline') and re.fullmatch(r'[a-zA-Z0-9_.-]+',cols[0]):
            options.append((cols[0],cols[1]))
    return options


def probe(board, serial):
    choices = devices()
    if not choices:
        raise ValueError('未发现 USB 主板。检查数据线、供电和板端 ADB 服务。')
    if not serial and len(choices)>1:
        return {'choose':[s for s,state in choices]}
    serial = serial or choices[0][0]
    if dict(choices).get(serial) != 'device':
        raise ValueError('目标设备不在线或尚未授权，请检查 USB 连接。')
    cmd = [ADB,'-s',serial,'shell','-T']
    identity = run(cmd+['cat /proc/device-tree/compatible'])
    if BOARDS[board][1] not in identity.split(chr(0)):
        raise ValueError('USB 设备与所选 Q 板型号不匹配，已阻止部署。')
    run(cmd+['command -v arduino-app-cli && command -v python3'])
    buses = run(cmd+['ls -1 /sys/class/net']).splitlines()
    return dict(serial=serial,board=board,buses=[b for b in buses if re.fullmatch(r'(?:sl)?can[0-9]+',b)])


def stage(req):
    board = req['board']
    prefix = 'sophi-' + BOARDS[board][0]
    files = {'sketch/sketch.ino':req['sketch'], 'python/main.py':req['python'], 'sketch/io_config.h':req['header']}
    if not all(isinstance(v,str) and 0 < len(v) <= 128000 for v in files.values()):
        raise ValueError('源文件为空或大于 128 KB。')
    compile(files['python/main.py'], 'main.py', 'exec')
    with ZipFile(ROOT / 'apps' / (prefix+'.zip')) as z:
        for path in ('sketch/trajectory.h','sketch/sketch.yaml','python/profile_q.py'):
            files[path] = z.read(prefix+'/'+path).decode()
    return files


def compile_local(board, files):
    if not CLI:
        raise ValueError('缺少 Arduino CLI。安装 Arduino IDE 与 Arduino Q Boards 后可本地编译。')
    with tempfile.TemporaryDirectory(prefix='sophi-q-') as tmp:
        src = Path(tmp)/'sketch'
        src.mkdir()
        for path, text in files.items():
            if path.startswith('sketch/'):
                (Path(tmp)/path).write_text(text)
        args = [CLI] + (['--config-file', str(CFG)] if CFG.exists() else [])
        return run(args+['compile','--jobs','4','--fqbn','arduino:zephyr:'+board,str(src)], 240)


def bundle(board, files, config, token):
    folder = 'sophi-'+BOARDS[board][0]
    buf = io.BytesIO()
    files = dict(files)
    files['python/profile_q.py'] += '\nIO = '+repr(config)+'\nSTUDIO_TOKEN = '+repr(token)+'\n'
    with ZipFile(ROOT / 'apps' / (folder+'.zip')) as src, ZipFile(buf,'w',ZIP_DEFLATED,compresslevel=2) as dest:
        for name in src.namelist():
            path = name[len(folder)+1:]
            if path not in files:
                dest.writestr(path, src.read(name))
        for path,value in files.items():
            dest.writestr(path,value)
    return buf.getvalue()


class Studio:
    def __init__(self):
        self.lock = Lock()
        self.device = None
        self.forward = None
        self.job = dict(state='idle',log=[])

    def release(self):
        if self.forward:
            serial, port, _ = self.forward
            self.forward = None
            try:
                run([ADB,'-s',serial,'forward','--remove','tcp:'+str(port)],4)
            except (OSError, ValueError, subprocess.TimeoutExpired):
                pass

    def state(self):
        return dict(device=self.device, usb=bool(self.forward), compiler=bool(CLI), adb=bool(ADB), **self.job)

    def control(self, req):
        link = self.forward
        action = req['action']
        if not link or action not in ('status','run','pause','reset') or req['board'] != self.device['board']:
            raise ValueError('请重新连接并运行对应主板程序。')
        conn = HTTPConnection('127.0.0.1',link[1],timeout=5)
        try:
            data = json.dumps(dict(action=action,board=req['board'],program='P03B1',code=link[2]))
            conn.request('POST','/api/q',data,{'Content-Type':'application/json'})
            resp = conn.getresponse()
            if resp.status!=200:
                raise ValueError('板端未就绪，HTTP '+str(resp.status))
            return json.loads(resp.read(65536))
        finally:
            conn.close()

    def operate(self, req):
        op, board = req['op'], req['board']
        if board not in BOARDS:
            raise ValueError('未知板型')
        if op=='state':
            return self.state()
        if op=='control':
            return self.control(req)
        with self.lock:
            if self.job['state']=='busy':
                raise ValueError('上一任务仍在执行。')
            if op=='disconnect':
                self.release()
                self.device = None
                self.job = dict(state='idle',log=['USB 已断开，板端应用状态不变。'])
            elif op=='connect':
                self.release()
                self.device = None
                result = probe(board,req.get('serial'))
                if 'choose' in result:
                    return result
                self.device = result
                self.job = dict(state='idle',log=['已核对主板型号、ADB 和板载 Arduino App CLI。'])
            elif op in ('verify','deploy','stop'):
                if op!='verify' and (not self.device or self.device['board']!=board or
                                     req.get('serial')!=self.device['serial'] or req.get('confirmed') is not True):
                    raise ValueError('需要连接所选主板并确认操作。')
                self.job = dict(state='busy',log=[],board=board,op=op)
                Thread(target=self.worker,args=(req,),daemon=True).start()
            else:
                raise ValueError('未知操作')
            return self.state()

    def worker(self, req):
        op, board = req['op'], req['board']
        log = self.job['log'].append
        token = secrets.token_hex(24)
        try:
            if op!='stop':
                log('检查 Python 语法和工程文件…')
                files = stage(req)
                if op=='verify' or CLI and CFG.exists():
                    log('Arduino CLI · arduino:zephyr:'+board+' · 编译中…')
                    log(compile_local(board, files)[-1400:])
                    log('编译通过，尚未写入主板。')
                if op=='verify':
                    self.job['state']='ok'
                    return
            serial = self.device['serial']
            probe(board, serial)
            script = (ROOT/'tools/q_board_install.py').read_text()
            args = [ADB,'-s',serial,'shell','-T','python3 -c '+shlex.quote(script)+' '+board+' '+op]
            self.release()
            if op=='stop':
                run(args,90)
                log('板端工作台应用已停止。')
            else:
                log('USB 同步代码，板端编译、烧录并启动应用，首次安装依赖可能需要几分钟…')
                response = run(args,720,bundle(board, files, req['io'], token))
                log(response[-950:].replace(token,'***'))
                log('Arduino App CLI 已完成启动。正在核对程序状态…')
                port = int(run([ADB,'-s',serial,'forward','tcp:0','tcp:7000']))
                self.forward = (serial,port,token)
                for _ in range(12):
                    try:
                        status = self.control(dict(board=board,action='status'))
                        if status.get('board') == board and status.get('program')=='P03B1':
                            break
                    except Exception:
                        pass
                    time.sleep(1)
                else:
                    self.release()
                    raise ValueError('App CLI 已启动应用，但未验证到 P03B1 回执。检查 main.py、Bridge 和 7000 端口。')
                log('收到 STM32 轨迹状态。可进入主板控制读取 I/O 并运行轨迹。')
            self.job['state']='ok'
        except Exception as exc:
            log(('任务超时。请核查板端实际状态。' if isinstance(exc,subprocess.TimeoutExpired) else str(exc)).replace(token,'***')[-5000:])
            self.job['state']='error'


class Handler(BaseHTTPRequestHandler):
    def trusted(self):
        return self.headers.get('Host') == '127.0.0.1:'+str(self.server.server_port)

    def respond(self, status, mime, data):
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = self.path.split('?')[0].lstrip('/') or 'index.html'
        if not self.trusted() or path not in STATIC:
            return self.send_error(404)
        data = (ROOT/path).read_bytes()
        if path=='index.html':
            data = data.replace(b'<head>',f'<head><meta name="q-local" content="{TOKEN}">'.encode())
        self.respond(200,STATIC[path],data)

    def do_POST(self):
        if (not self.trusted() or self.path!='/studio' or self.headers.get('Origin')!='http://'+self.headers.get('Host')
                or not secrets.compare_digest(self.headers.get('X-Sophi-Session',''),TOKEN)):
            return self.send_error(403)
        try:
            size = int(self.headers.get('Content-Length','0'))
            if not 0<size<=512000:
                raise ValueError('请求大小超限。')
            answer = self.server.studio.operate(json.loads(self.rfile.read(size)))
        except Exception as exc:
            answer = dict(error=str(exc)[:800])
        self.respond(200,'application/json',json.dumps(answer).encode())

    def log_message(self, *args):
        pass


if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--no-open',action='store_true')
    parser.add_argument('--port',type=int,default=8765)
    args = parser.parse_args()
    server = ThreadingHTTPServer(('127.0.0.1',args.port),Handler)
    server.studio = Studio()
    url = f'http://127.0.0.1:{server.server_port}/#flash'
    print('SophiRobot Arduino Q ·', url, flush=True)
    if not args.no_open:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.studio.release()
        server.server_close()
