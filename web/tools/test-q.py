"""Test the packaged Python HTTP service against the real Sketch using a host clock."""
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from types import ModuleType
from zipfile import ZipFile
import importlib.util
import json
import os
import subprocess
import sys
import time

WEB = Path(__file__).resolve().parents[1]
STUB = r'''
#include <cstdio>
#include <string>
#include <cstdint>
using String = std::string;
uint32_t ticks;
uint32_t millis() { return ticks; }
void delay(int) {}
struct {
  void begin() {}
  void provide_safe(const char*,String(*)(int)) {}
} Bridge;
'''
TEST = r'''
#include "sketch.ino"
int main() {
  setup();
  int op;
  while (scanf("%u %d", &ticks, &op)==2) {
    loop();
    puts(p03(op).c_str());
    fflush(stdout);
  }
}
'''

PINS = r'''
enum {LOW=0,HIGH=1,INPUT,INPUT_PULLUP,RISING};
enum {D2=2,D3,D4,D5,D6,D7,D8,D9,D10,D11,D12,D13,A0,A1,A2,A3};
int state[18];
void (*irq[18])();
void pinMode(int,int) {}
int digitalRead(int pin) { return state[pin]; }
int digitalPinToInterrupt(int pin) { return pin; }
void attachInterrupt(int pin,void (*handler)(),int) { irq[pin]=handler; }
'''
IO_TEST = r'''
#include <cassert>
#include "sketch.ino"
int main() {
  state[D10]=state[D11]=HIGH;  // right pair normally open
  setup();
  assert(inputsReady() && irq[A2] && !irq[D2]);
  state[D3]=HIGH;
  irq[A2]();
  assert(p03Inputs()=="1,0,0,0,0,0");
  p03(1); ticks=110; loop();
  assert(playing && elapsedMs==110);
  assert(String(jointTargets[1][2].port)=="can1" && jointTargets[1][2].node==3);
  assert(jointTargets[1][2].value==targets[12]);
  assert(liftTargets[0].node==11 && liftTargets[0].value==targets[0]);
  assert(String(liftTargets[1].port)=="A0/A1" && liftTargets[1].value==(targets[9]+2)/5);
  state[D8]=HIGH; ticks=120; loop();
  assert(!playing && elapsedMs==110 && p03Inputs()=="1,1,0,0,0,0");
  state[D8]=LOW; ticks=140; loop();
  assert(!playing && elapsedMs==110);
  p03(1); ticks=150; loop();
  assert(playing && elapsedMs==120);
  state[D11]=LOW; ticks=160; loop();
  assert(!playing && p03Inputs()=="1,0,0,0,0,1");
  p03(1); assert(!playing);
}
'''

def check_wiring(ino,model,macro):
    header = subprocess.check_output(['node','--input-type=module','-e',"""
        import {defaults,generateIO} from './src/qIO.js'
        const io=defaults(true)
        io[0].a='A2'
        io[1].limit='no'
        io[1].lift='step'
        console.log(generateIO(io,process.argv[1]))
    """,model.replace('-','')], cwd=WEB, text=True)
    extra = '  void provide_safe(const char*,String(*)()) {}'
    (ino / 'Arduino_RouterBridge.h').write_text(STUB.replace('} Bridge;',extra+'\n} Bridge;')+PINS)
    (ino / 'io_config.h').write_text(header)
    (ino / 'io-test.cpp').write_text(IO_TEST)
    subprocess.run([os.getenv('CXX','c++'),'-std=c++17','-D'+macro,'-I.','io-test.cpp','-o','io-test'],cwd=ino,check=True)
    subprocess.run([str(ino / 'io-test')],cwd=ino,check=True)
    print(model,'generated target routing, A/B and NC/NO input tests passed')


class Link:
    def __init__(self, process):
        self.process = process
        self.now = 0
        self.multiplier = 0
        self.base = time.monotonic()
        self.missing = False

    def call(self, name, op, timeout):
        assert name == 'p03' and timeout > 0
        if self.missing:
            raise TimeoutError
        ms = self.now + round((time.monotonic()-self.base)*1000*self.multiplier)
        self.process.stdin.write(f'{ms} {op}\n')
        self.process.stdin.flush()
        return self.process.stdout.readline().strip()


def check(api, link, server):
    def request(action, status=200, **kw):
        conn = HTTPConnection(*server.server_address, timeout=4)
        params = dict(action=action, board=api.BOARD, code=api.CODE, program='P03B1')
        params.update(kw)
        conn.request('POST', '/api/q', json.dumps(params), {'Content-Type': 'application/json'})
        resp = conn.getresponse()
        assert resp.status == status, (action, resp.status)
        return json.loads(resp.read())

    request('run', 403, code='invalid')
    request('run', 409, board='other')
    request('jog', 400)
    link.missing = True
    request('run', 503)
    link.missing = False
    assert not request('status')['running']
    assert request('run')['running']
    link.now = 5200
    assert request('pause')['ms'] == 5200
    link.now += 7000
    assert request('status')['ms'] == 5200
    assert request('run')['running']
    link.now += 18000
    done = request('status')
    assert not done['running'] and done['ms'] == 17900
    assert request('run')['ms'] == 0
    link.now += 5000
    assert request('reset')['ms'] == 0
    samples = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
        "import {commandAt} from './src/cell.js'; console.log(JSON.stringify(Array.from({length:180},(_,i)=>commandAt(i/10))))"
    ], cwd=WEB))
    link.now = 2**32-8134
    request('run')
    max_error = 0
    for i, expected in enumerate(samples):
        frame = api.exchange('status')
        assert frame['ms'] == i*100 and len(frame['targets']) == 18
        max_error = max(max_error, max(abs(a-b) for a,b in zip(expected, frame['targets'])))
        link.now = (link.now+100) % (2**32)
    assert max_error < .00001
    print(api.BOARD, '180 frames, max SI error', max_error, 'HTTP + clock tests passed')


def run(model, live=False):
    with TemporaryDirectory() as temp:
        folder = 'sophi-' + model
        with ZipFile(WEB / 'apps' / (folder + '.zip')) as z:
            assert not z.testzip()
            z.extractall(temp)
        base = Path(temp) / folder
        ino = base / 'sketch'
        (ino / 'Arduino_RouterBridge.h').write_text(STUB)
        (ino / 'test.cpp').write_text(TEST)
        exe = str(ino / 'test')
        macro = 'ARDUINO_' + model.upper().replace('-', '_')
        subprocess.run([os.getenv('CXX', 'c++'), '-std=c++17', '-D'+macro, '-I.', 'test.cpp', '-o', exe], cwd=ino, check=True)
        with subprocess.Popen([exe], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as proc:
            link = Link(proc)
            mock = ModuleType('arduino.app_utils')
            mock.App, mock.Bridge = None, link
            sys.modules['arduino.app_utils'] = mock
            sys.modules.pop('profile_q', None)
            sys.path.insert(0, str(base / 'python'))
            spec = importlib.util.spec_from_file_location('main', base / 'python/main.py')
            api = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(api)
            sys.path.pop(0)
            assert api.BOARD == model.replace('-', '')
            assert f'content="{api.BOARD}"' in (api.WWW / 'index.html').read_text()
            api.Handler.log_message = lambda *args: None
            with ThreadingHTTPServer(('127.0.0.1', 0), api.Handler) as server:
                Thread(target=server.serve_forever, daemon=True).start()
                try:
                    if live:
                        link.multiplier = 1
                        print(json.dumps([server.server_port, api.CODE]), flush=True)
                        sys.stdin.readline()
                    else:
                        check(api, link, server)
                finally:
                    server.shutdown()
        if not live:
            check_wiring(ino,model,macro)


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == '--serve':
        run(sys.argv[2], True)
    else:
        for name in ['uno-q', 'ventuno-q']:
            run(name)
