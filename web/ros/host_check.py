"""Read-only interface inventory. No CAN sockets, serial ports or drivers are opened."""
import argparse
import json
import os
import platform
from pathlib import Path


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--config-only', action='store_true')
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    io = json.loads((root / 'io.json').read_text(encoding='utf-8'))
    h = json.loads((root / 'hardware.json').read_text(encoding='utf-8'))
    meta = json.loads((root.parent / 'data/manifest.json').read_text(encoding='utf-8'))
    if (h != io['hardware'] or h['host']['id'] != io['board'] or io['board'] != meta['board']
            or meta['application'] != io['application'] or meta.get('scene_id') != io.get('scene')):
        raise ValueError('Inconsistent workspace, controller or scene')
    print(meta['scope'], h['host']['name'], '/', h['ioBoard'])
    print('ROS 2', h['rosDistro'], 'on', h['rosTarget'])
    for bus in h['busEstimate']:
        print(bus['name'], bus['rate'], 'bit/s', round(bus['load'] * 100, 2), '%')
    for device in ['camera', 'imu']:
        if h[device]:
            print(h[device]['model'], h[device]['link'], h[device]['topic'])
    if 'sheet' in h:
        sheet = h['sheet']
        camera = json.loads((root / 'cameras.json').read_text(encoding='utf-8'))
        if camera != sheet['cameras']:
            raise ValueError('Inconsistent camera profile')
        print('Candidate circuits', len(sheet['lines']), 'Power entries', len(sheet['power']))
        print('Wrist cameras', [w['side'] + ' ' + w['model'] for w in camera['wrists']])
        print('Calibrated', camera['calibrated'], 'Physical wiring not verified')
    for warning in h['warnings']:
        print('REVIEW', warning)
    if io['errors']:
        raise ValueError(io['errors'])
    if args.config_only:
        return
    print(platform.system(), platform.machine(), 'ROS_DISTRO', os.getenv('ROS_DISTRO', 'unset'))
    interfaces = {p.name for p in Path('/sys/class/net').glob('*')}
    for bus in h['canChannels']:
        print(bus, 'interface present' if bus in interfaces else 'not found on this host')
    print('Presence does not verify bitrate, pin wiring, firmware or motor readiness.')


if __name__ == '__main__':
    main()
