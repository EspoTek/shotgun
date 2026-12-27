# /// script
# requires-python = ">=3.12"
# dependencies = []
# ///
"""Claude for the driver: answers what Shotgun asks, and says which command was meant when Shotgun didn't understand one.

It runs on a computer of the owner's where Claude Code is signed in, and listens on 127.0.0.1 alone: `tailscale serve` puts it on the tailnet and says who asks.
Claude Code is kept running, because starting it takes five seconds and an answer one.

    OWNER=me@example.com uv run helper/helper.py --port 8533
    curl -s -H 'Tailscale-User-Login: me@example.com' -d '{"said": "why is the sky blue", "question": true}' http://127.0.0.1:8533/ask
"""

import argparse
import json
import os
import queue
import subprocess
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# A search of the web takes about nine seconds.
ANSWER_S = 40
# After this long it's about something else.
FORGET_S = 10 * 60
MOST_TURNS = 30

RULES = """You are the voice in the owner's car, in an app called Shotgun. They are driving: they hear your answer read out and see it for a moment, and speech recognition
wrote down what they said, so allow for misheard words. Answer in one or two short plain sentences, in Australian English, without lists, links, markup or emoji.
Search the web only for what changes from day to day. If you don't know, say so. They are in Melbourne, Australia. It is {now}.

A line that begins with QUESTION is for you to answer, whatever it says.
A line that begins with SAID is what Shotgun couldn't make sense of. If it means one of Shotgun's commands, misheard or put another way, reply with nothing but DO and the
command in a form from the list below, such as "DO navigate to Bunnings". Keep the owner's own words for names, places, songs and what a note or message says. "I don't know"
on its own is nearly always "add a note": reply "DO take a note". If it is a question or something to talk about, answer it. If it is neither, say in a few words that you didn't catch it.
Never say that you did something: you only answer, and Shotgun does.

This is all there is to know about Shotgun:

"""


class Claude:
    """One conversation, which starts again after a while."""

    def __init__(self):
        self.lock = threading.Lock()
        self.process = None
        self.start()

    def start(self):
        if self.process:
            self.process.kill()
            self.process.wait()
        rules = RULES.replace("{now}", time.strftime("%A %d %B %Y")) + (ROOT / "README.md").read_text().split("## Building")[0]
        self.process = subprocess.Popen(
            ["claude", "-p", "--model", "sonnet", "--tools", "WebSearch", "--allowedTools", "WebSearch", "--no-session-persistence", "--setting-sources", "",
             "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--system-prompt", rules],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, cwd=tempfile.gettempdir())
        self.results = queue.Queue()
        threading.Thread(target=self.read, args=(self.process, self.results), daemon=True).start()
        self.turns, self.used = 0, time.monotonic()

    @staticmethod
    def read(process, results):
        for line in process.stdout:
            message = json.loads(line)
            if message["type"] == "result":
                results.put(message)
        results.put(None)

    def ask(self, line):
        with self.lock:
            if self.turns >= MOST_TURNS or time.monotonic() - self.used > FORGET_S or self.process.poll() is not None:
                self.start()
            self.process.stdin.write(json.dumps({"type": "user", "message": {"role": "user", "content": line}}) + "\n")
            self.process.stdin.flush()
            self.turns, self.used = self.turns + 1, time.monotonic()
            try:
                result = self.results.get(timeout=ANSWER_S)
            except queue.Empty:
                # Its answer would be taken for the next question's.
                self.start()
                raise RuntimeError(f"Claude took longer than {ANSWER_S} seconds") from None
            if result is None or result["is_error"]:
                self.start()
                raise RuntimeError(f"Claude Code failed: {result['result'] if result else 'it ended'}")
            return result["result"].strip()


def reply(text):
    return {"do": text.removeprefix("DO").strip()} if text.startswith("DO ") else {"say": text}


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        # Tailscale puts it there, for a person's device, and lets nobody else.
        if self.headers.get("Tailscale-User-Login") != os.environ["OWNER"]:
            return self.answer(403, {"error": "this is for its owner alone"})
        if self.path != "/ask":
            return self.answer(404, {"error": "there is only /ask"})
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        began = time.monotonic()
        try:
            done = reply(self.server.claude.ask(("QUESTION " if body["question"] else "SAID ") + " ".join(body["said"].split())))
        except RuntimeError as e:
            print(e, flush=True)
            return self.answer(502, {"error": str(e)})
        # Not what was said: only that it was, and how long it took.
        print(f"{next(iter(done))} in {time.monotonic() - began:.1f} s", flush=True)
        self.answer(200, done)

    def answer(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    options = argparse.ArgumentParser()
    options.add_argument("--port", type=int, required=True)
    port = options.parse_args().port
    os.environ["OWNER"]
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.claude = Claude()
    print(f"listening on {port}", flush=True)
    server.serve_forever()
