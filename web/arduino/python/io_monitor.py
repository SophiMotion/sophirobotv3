"""Observe existing SocketCAN links. No configuration, transmit or motor enable."""
import socket
import struct
import threading
import time


class Monitor:
    def __init__(self, rows):
        self.rows = rows
        self.channels = {}
        self.nodes = {}
        self.arms = {}
        for row in rows:
            if row['arm'] != 'off':
                self.channels[row['bus']] = {}
                ids = row['ids'].replace('，', ',').split(',')
                self.arms.setdefault(row['bus'], set()).update((row['arm'], int(n)) for n in ids)
            if row['lift'] == 'can':
                self.channels[row['liftBus']] = {}
                self.nodes.setdefault(row['liftBus'], set()).add(int(row['node']))
        for bus in self.channels:
            threading.Thread(target=self.watch, args=(bus,), daemon=True).start()

    def watch(self, bus):
        while True:
            try:
                with socket.socket(socket.AF_CAN, socket.SOCK_RAW, socket.CAN_RAW) as sock:
                    sock.bind((bus,))
                    self.channels[bus] = dict(count=0, nodes={})
                    while True:
                        packet = sock.recv(16)
                        self.observe(bus, packet)
            except (AttributeError, OSError) as e:
                self.channels[bus] = dict(error=str(e))
                time.sleep(3)

    def observe(self, bus, packet):
        ident, size, payload = struct.unpack('=IB3x8s', packet)
        if ident & 0x60000000:
            return  # Remote request or error frame
        now = time.monotonic()
        old = self.channels[bus]
        nodes = dict(old.get('nodes', {}))
        # RobStride private protocol type 2 carries the motor ID in bits 8..15.
        # Generic mode observes standard frame IDs directly.
        seen = dict(old.get('seen', {}))
        source = None
        if ident & 0x80000000:
            if (ident >> 24) & 31 == 2 and size == 8:
                source = ('rs', (ident >> 8) & 255)
        else:
            source = ('raw', ident)
        if source in self.arms.get(bus, ()):
            seen[source] = now
        if size == 1 and ident-0x700 in self.nodes.get(bus, ()):
            nodes[ident-0x700] = (payload[0], now)
        self.channels[bus] = dict(count=old.get('count', 0)+1, last=now, nodes=nodes, seen=seen,
                                  frame=f'{ident & 0x1fffffff:X}  {payload[:size].hex(" ")}')

    def sample(self, raw):
        fields = [int(v) for v in raw.split(',')]
        if len(fields) != 6:
            raise ValueError('Invalid input report')
        now = time.monotonic()
        links = dict(self.channels)
        result = []
        for i, r in enumerate(self.rows):
            count, upper, lower = fields[3*i:3*i+3]
            data = {}
            if r['arm'] != 'off':
                seen = links[r['bus']].get('seen', {})
                ids = [int(n) for n in r['ids'].replace('，', ',').split(',')]
                data['arm'] = r['bus']
                data['seen'] = [n for n in ids if now-seen.get((r['arm'], n), -10) < 3]
            if r['encoder'] == 'ab':
                data['ticks'] = count
            if r['limit'] != 'off':
                data.update(upper=upper, lower=lower)
            if r['lift'] == 'can':
                heartbeat = links[r['liftBus']].get('nodes', {}).get(int(r['node']))
                data['heartbeat'] = heartbeat[0] if heartbeat and now-heartbeat[1] < 3 else None
            result.append(data)
        buses = {}
        for k, entry in links.items():
            buses[k] = {key: value for key, value in entry.items() if key not in ('nodes', 'last', 'seen')}
            if 'last' in entry:
                buses[k]['age'] = round(now-entry['last'], 1)
        return dict(axes=result, buses=buses)
