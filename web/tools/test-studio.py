"""Exercise the USB deployment protocol with isolated ADB, SocketCAN and MCU doubles."""
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from types import SimpleNamespace
from unittest.mock import patch
from zipfile import ZipFile
import contextlib
import importlib
import io
import json
import shutil
import struct
import subprocess
import sys
import tempfile
import time

import q_studio as studio

ROOT = studio.ROOT
sys.path.insert(0, str(ROOT/'arduino/python'))
from io_monitor import Monitor

def fixture():
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
      import {defaults,generateIO,checkIO} from './src/qIO.js'
      import {commandAt} from './src/cell.js'
      import assert from 'node:assert/strict'
      const rows=defaults(true)
      assert.deepEqual(checkIO(rows),[])
      const conflict=r=>assert(checkIO([rows[0],{...rows[1],...r}]).length)
      conflict({bus:'can0'});conflict({a:'D2'});conflict({node:1});conflict({ids:'1,2,3'})
      assert(checkIO([{...rows[0],a:'D8'},{...rows[1],a:'A0'}]).some(e=>e.includes('EXTI')))
      console.log(JSON.stringify({io:rows,header:generateIO(rows),targets:commandAt(0)}))
    """],cwd=ROOT))


class FakeUSB:
    def __init__(self):
        self.model = 'unoq'
        self.dir = tempfile.TemporaryDirectory()
        self.web = None
        self.events = []

    def close(self):
        if self.web:
            self.web.shutdown()
            self.web.server_close()
            self.web = None
        self.dir.cleanup()

    def run(self, args, timeout=12, data=None):
        assert args[0]=='test-adb'
        if args[1]=='devices':
            return 'List of devices attached\nTEST-Q device'
        assert args[1:3]==['-s','TEST-Q']
        cmd = args[-1]
        if cmd.startswith('cat /proc/'):
            return studio.BOARDS[self.model][1]+chr(0)
        if cmd.startswith('command -v'):
            return 'arduino-app-cli'
        if cmd.startswith('ls -1'):
            return 'can0\ncan1'
        if cmd.startswith('python3 -c '):
            if cmd.endswith(' stop'):
                self.events.append('stop')
                return 'Stopped test app'
            assert cmd.endswith(' '+self.model+' deploy')
            self.events.append('install')
            with ZipFile(io.BytesIO(data)) as z:
                assert z.testzip() is None
                z.extractall(self.dir.name)
            path = Path(self.dir.name)
            assert 'attachInterrupt' in (path/'sketch/io_config.h').read_text()
            assert 'void setup' in (path/'sketch/sketch.ino').read_text()
            assert self.model in (path/'sketch/trajectory.h').read_text()
            assert (path/'python/www/index.html').exists()
            sys.path.insert(0,str(path/'python'))
            for mod in ('main','profile_q'):
                sys.modules.pop(mod,None)
            targets = ','.join(str(round(x*1e6)) for x in sample['targets'])
            def call(name, *args, timeout):
                if name=='p03_io':
                    return '248,0,1,-98,0,0'
                return f'P03B1-{self.model},0,0,{targets}'
            sys.modules['arduino.app_utils'] = SimpleNamespace(App=None, Bridge=SimpleNamespace(call=call))
            with patch.object(Monitor,'watch',lambda self,bus:None):
                api = importlib.import_module('main')
            sys.path.pop(0)
            api.Handler.log_message=lambda *args:None
            api.MONITOR.observe('can0', struct.pack('=IB3x8s',0x820003FD,8,bytes(8)))
            api.MONITOR.observe('can0', struct.pack('=IB3x8s',0x70B,1,bytes([5])))
            self.web=ThreadingHTTPServer(('127.0.0.1',0),api.Handler)
            Thread(target=self.web.serve_forever,daemon=True).start()
            return 'Test fixture · App started'
        if 'forward' in args:
            return str(self.web.server_port)
        raise AssertionError(args)

def run_check(board, dev, fake):
    fake.model=board
    def op(name,**kw):
        return dev.operate(dict(board=board,op=name,**kw))
    def finish():
        for _ in range(200):
            state=op('state')
            if state['state']!='busy':
                assert state['state']=='ok',state
                return state
            time.sleep(.05)
        raise AssertionError('timeout')
    try:
        studio.probe('unoq' if board=='ventunoq' else 'ventunoq','TEST-Q')
        raise AssertionError('wrong model')
    except ValueError:
        pass
    assert op('connect')['device']['serial']=='TEST-Q'
    try:
        op('deploy',serial='TEST-Q',confirmed=False)
        raise AssertionError('confirmation')
    except ValueError:
        pass
    op('deploy',serial='TEST-Q',confirmed=True,sketch=(ROOT/'arduino/sketch/sketch.ino').read_text(),
       python=(ROOT/'arduino/python/main.py').read_text(),header=sample['header'],io=sample['io'])
    assert finish()['usb']
    data=op('control',action='status')
    assert data['board']==board and len(data['targets'])==18
    left,right=data['io']['axes']
    assert left['ticks']==248 and left['lower']==1 and right['ticks']==-98
    assert left['heartbeat']==5 and left['seen']==[3] and right['seen']==[]
    assert data['io']['buses']['can0']['count']==2
    op('stop',serial='TEST-Q',confirmed=True)
    assert not finish()['usb'] and fake.events==['install','stop']
    print(board, 'PASS · mock USB deploy, API response, encoder, limit, CAN and stop')

if __name__=='__main__':
    sample=fixture()
    with contextlib.ExitStack() as stack:
        fake=FakeUSB()
        stack.callback(fake.close)
        stack.enter_context(patch.object(studio,'run',fake.run))
        stack.enter_context(patch.object(studio,'ADB','test-adb'))
        stack.enter_context(patch.object(studio,'compile_local',lambda board,files:'[TEST] compiler stand-in'))
        if len(sys.argv)>1 and sys.argv[1]=='--serve':
            server=ThreadingHTTPServer(('127.0.0.1',0),studio.Handler)
            server.studio=studio.Studio()
            Thread(target=server.serve_forever,daemon=True).start()
            print(server.server_port,flush=True)
            sys.stdin.readline()
            server.shutdown()
        else:
            for board in studio.BOARDS:
                run_check(board,studio.Studio(),fake)
                fake.close()
                fake=FakeUSB()
                stack.callback(fake.close)
                studio.run=fake.run
