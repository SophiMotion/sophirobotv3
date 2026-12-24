"""Sent over USB as a fixed, non-interactive installer. Runs on the Arduino Linux host."""
import io
import os
from pathlib import Path
import pwd
import shutil
import subprocess
import sys
import tempfile
import zipfile

def main(board, op):
    ids = {'unoq':'arduino,imola', 'ventunoq':'arduino,monza'}
    if ids[board] not in Path('/proc/device-tree/compatible').read_bytes().decode().split(chr(0)):
        raise RuntimeError('Board identity changed')
    user = pwd.getpwnam('arduino')
    if os.getuid() == 0:
        os.initgroups(user.pw_name, user.pw_gid)
        os.setgid(user.pw_gid)
        os.setuid(user.pw_uid)
    if os.getuid() != user.pw_uid:
        raise PermissionError('Expected the arduino user')
    os.environ.update(HOME=user.pw_dir, USER='arduino', LOGNAME='arduino')
    os.chdir(user.pw_dir)
    apps = Path(user.pw_dir) / 'ArduinoApps'
    apps.mkdir(exist_ok=True)
    dest = apps / ('sophi-studio-' + board)
    if dest.is_symlink() or (dest.exists() and not (dest / '.sophi-studio').is_file()):
        raise RuntimeError('Another project already uses this name')
    def stop_existing():
        if not dest.exists():
            return
        stop = subprocess.run(['arduino-app-cli', 'app', 'stop', str(dest)], stdin=subprocess.DEVNULL,
                              stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        if stop.returncode and not any(s in stop.stdout.lower() for s in ('not running','not started','already stopped')):
            raise RuntimeError(stop.stdout[-1300:])
    if op == 'stop':
        stop_existing()
        return
    os.umask(0o022)
    stage = Path(tempfile.mkdtemp(prefix='.sophi-new-', dir=user.pw_dir))
    try:
        with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as bundle:
            bundle.extractall(stage)
        descriptor = stage / 'app.yaml'
        descriptor.write_text(descriptor.read_text().replace('name: SophiRobot ', 'name: SophiRobot Studio ', 1))
        (stage / '.sophi-studio').touch()
        stage.chmod(0o755)
        backup = Path(user.pw_dir) / ('.sophi-previous-' + board)
        if backup.is_symlink() or (backup.exists() and not (backup / '.sophi-studio').is_file()):
            raise RuntimeError('Backup directory is not managed by SophiRobot')
        if dest.exists():
            stop_existing()
            if backup.exists():
                shutil.rmtree(backup)
            dest.rename(backup)
        try:
            stage.rename(dest)
        except OSError:
            if backup.exists():
                backup.rename(dest)
            raise
        subprocess.run(['arduino-app-cli', 'app', 'start', str(dest)], stdin=subprocess.DEVNULL, check=True)
    finally:
        if stage.exists():
            shutil.rmtree(stage)

if __name__ == '__main__':
    main(*sys.argv[1:])
