#!/usr/bin/env python3
"""Unprivileged console-only Chromium supervision; never exposes a debug socket."""
import datetime
import fcntl
import json
import os
from pathlib import Path
import select
import signal
import subprocess
import time
from zoneinfo import ZoneInfo


def scheduled(now):
    return now.weekday() < 5 and 7 <= now.hour < 15


def page_healthy(value):
    return (value.get('ready') == 'complete'
            and value.get('url', '').startswith('https://')
            and not value.get('error'))


def log(message):
    # Only fixed reason strings; CDP errors/URLs/page data can contain credentials.
    print(time.strftime('%Y-%m-%dT%H:%M:%S%z'), message, flush=True)


def display(on):
    try:
        subprocess.run(['xset', 'dpms', 'force', 'on' if on else 'off'],
                       stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                       stderr=subprocess.DEVNULL, timeout=5, check=True)
        return True
    except (OSError, subprocess.SubprocessError):
        log('Monitor power request failed')
        return False


class Browser:
    def __init__(self, url):
        self.process = None
        self.reader = self.writer = None
        self.buffer = b''
        self.sequence = 0
        self.session = None
        incoming, child_output = os.pipe()
        child_input, outgoing = os.pipe()
        # Keep source descriptors clear of the destination descriptors 3/4.
        high_input = fcntl.fcntl(child_input, fcntl.F_DUPFD_CLOEXEC, 10)
        high_output = fcntl.fcntl(child_output, fcntl.F_DUPFD_CLOEXEC, 10)
        os.close(child_input)
        os.close(child_output)
        child_input, child_output = high_input, high_output
        self.reader, self.writer = incoming, outgoing
        try:
            # Map private anonymous pipes to Chromium's required descriptors.
            # All terminal descriptors are detached before Snap starts.
            command = ['bash', '-c',
                       'exec 3<&"$1" 4>&"$2"; eval "exec ${1}<&- ${2}>&-"; shift 2; exec "$@"',
                       'kiosk-chromium', str(child_input), str(child_output),
                       '/snap/bin/chromium', '--kiosk', '--disable-gpu',
                       '--no-first-run', '--no-default-browser-check', '--noerrdialogs',
                       '--disable-session-crashed-bubble', '--disable-translate',
                       '--disable-pinch', '--overscroll-history-navigation=0',
                       '--password-store=basic', '--remote-debugging-pipe', 'about:blank']
            # Browser output can contain private URLs: discard it. Monitor logs
            # contain fixed reasons only, and remain local to the kiosk account.
            self.process = subprocess.Popen(command, pass_fds=(child_input, child_output),
                                            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                            stderr=subprocess.DEVNULL, start_new_session=True)
        except BaseException:
            self.close()
            raise
        finally:
            os.close(child_input)
            os.close(child_output)
        try:
            deadline = time.monotonic() + 30
            target = None
            while target is None:
                targets = self.call('Target.getTargets')['targetInfos']
                target = next((t for t in targets if t['type'] == 'page'), None)
                if target is None:
                    if time.monotonic() >= deadline:
                        raise TimeoutError('Browser page did not start')
                    time.sleep(0.5)
            self.session = self.call('Target.attachToTarget',
                                     {'targetId': target['targetId'], 'flatten': True})['sessionId']
            self.call('Page.enable', session=True)
            self.call('Page.navigate', {'url': url}, session=True)
        except BaseException:
            self.close()
            raise

    def call(self, method, params=None, session=False):
        self.sequence += 1
        request = {'id': self.sequence, 'method': method, 'params': params or {}}
        if session:
            request['sessionId'] = self.session
        packet = json.dumps(request).encode() + b'\0'
        deadline = time.monotonic() + 8
        os.set_blocking(self.writer, False)
        while packet:
            remaining = deadline - time.monotonic()
            if remaining <= 0 or not select.select([], [self.writer], [], remaining)[1]:
                raise TimeoutError('Browser write timed out')
            packet = packet[os.write(self.writer, packet):]
        while True:
            while b'\0' in self.buffer:
                raw, self.buffer = self.buffer.split(b'\0', 1)
                reply = json.loads(raw)
                if reply.get('id') == self.sequence:
                    if 'error' in reply:
                        raise RuntimeError('Browser command failed')
                    return reply.get('result', {})
            remaining = deadline - time.monotonic()
            if remaining <= 0 or not select.select([self.reader], [], [], remaining)[0]:
                raise TimeoutError('Browser response timed out')
            chunk = os.read(self.reader, 65536)
            if not chunk:
                raise RuntimeError('Browser pipe closed')
            self.buffer += chunk
            if len(self.buffer) > 1024 * 1024:
                raise RuntimeError('Browser response exceeded limit')

    def healthy(self):
        if self.process.poll() is not None:
            return False
        result = self.call('Runtime.evaluate', {
            'expression': "({ready:document.readyState,url:location.href,error:document.documentURI.startsWith('chrome-error:')||!!document.querySelector('#main-frame-error')})",
            'returnByValue': True, 'timeout': 5000}, session=True)
        return page_healthy(result.get('result', {}).get('value', {}))

    def close(self):
        if self.process is not None:
            # Kill only this browser's session, including renderers left by Snap.
            try:
                os.killpg(self.process.pid, signal.SIGTERM)
                self.process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                pass
            except ProcessLookupError:
                pass
            finally:
                try:
                    os.killpg(self.process.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                self.process.wait(timeout=5)
        for fd in (self.reader, self.writer):
            if fd is not None:
                os.close(fd)
        self.reader = self.writer = None


def main():
    os.umask(0o077)
    zone = ZoneInfo(os.environ.get('SECURLY_KIOSK_TIMEZONE', 'America/New_York'))
    url = Path('/etc/roomgoblin/securly-kiosk-url').read_text().strip()
    if not url.startswith('https://') or len(url.encode()) > 8192:
        raise ValueError('Invalid protected kiosk URL')
    # A second Openbox autostart must not spawn another browser supervisor.
    lock = open(Path.home() / '.securly-kiosk-monitor.lock', 'w')
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        return
    running = True

    def stop(*_):
        nonlocal running
        running = False

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    browser = None
    failures, delay, retry_at, started = 0, 15, 0, 0
    screen_on = None
    confirmed = False
    try:
        while running:
            active = scheduled(datetime.datetime.now(zone))
            now = time.monotonic()
            if not active:
                if browser:
                    browser.close()
                    browser = None
                # Reassert sleep after accidental keyboard/mouse wakeups.
                if display(False) and screen_on is not False:
                    log('Outside weekday hours; browser stopped and monitor sleeping')
                    screen_on = False
                failures, delay, retry_at = 0, 15, 0
            else:
                if screen_on is not True and display(True):
                    log('Weekday hours; monitor awake')
                    screen_on = True
                if browser is None and now >= retry_at:
                    try:
                        browser = Browser(url)
                        started = time.monotonic()
                        failures = 0
                        confirmed = False
                        log('Browser started; checking page responsiveness')
                    except Exception:
                        log('Browser startup failed; retry delayed')
                        retry_at = time.monotonic() + delay
                        delay = min(300, delay * 2)
                elif browser is not None:
                    try:
                        healthy = browser.healthy()
                    except Exception:
                        healthy = False
                    failures = 0 if healthy else failures + 1
                    if healthy and not confirmed:
                        log('Kiosk page loaded and responsive')
                        confirmed = True
                    if healthy and now - started >= 300:
                        delay = 15
                    if failures >= 3 and now - started >= 90:
                        log('Page unresponsive or failed to load; restarting browser after delay')
                        browser.close()
                        browser = None
                        retry_at = time.monotonic() + delay
                        delay = min(300, delay * 2)
            # Short sleeps let tty-session shutdown stop this owner promptly.
            for _ in range(30):
                if not running:
                    break
                time.sleep(1)
    finally:
        if browser:
            browser.close()
        lock.close()


if __name__ == '__main__':
    try:
        main()
    except Exception:
        log('Kiosk monitor stopped unexpectedly; check local installation')
        raise SystemExit(1)
