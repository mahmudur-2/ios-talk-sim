# What the ear that waits for a call would write down beside a TV, for hours: free shows and podcasts go through the recogniser that lies in the app, evened as the app evens them (Hark.swift), and
# each line is kept with its second. Which of them would pass for the call is asked elsewhere, for the call is not known here. Started by .github/workflows/hark-tv.yml.
#   python reads.py <folder of the model> <out.json> <item of archive.org>:<how many of its files> [...]
import glob, json, subprocess, sys, time, urllib.parse, urllib.request
import numpy as np
import sherpa_onnx

model, out, items = sys.argv[1], sys.argv[2], sys.argv[3:]


def files(item):  # of each recording the smallest form that has sound
    name, most = item.rsplit(":", 1)
    best = {}
    for x in json.load(urllib.request.urlopen(f"https://archive.org/metadata/{name}", timeout=60))["files"]:
        stem, _, end = x["name"].rpartition(".")
        if end.lower() in ("mp3", "ogg", "mp4") and int(x.get("size", 0)) > 2_000_000:
            key = stem.replace("_512kb", "").replace("_64kb", "").replace("_vbr", "")
            if key not in best or int(x["size"]) < int(best[key]["size"]):
                best[key] = x
    return [f"https://archive.org/download/{name}/{urllib.parse.quote(best[k]['name'])}" for k in sorted(best)][: int(most)]


urls = [u for item in items for u in files(item)]
print(len(urls), "recordings")
f = lambda name: glob.glob(f"{model}/**/{name}", recursive=True)[0]
ear = sherpa_onnx.OnlineRecognizer.from_transducer(tokens=f("tok*.txt"), encoder=f("encoder.onnx"), decoder=f("decoder.onnx"), joiner=f("joiner.onnx"), num_threads=1, decoding_method="greedy_search",
    enable_endpoint_detection=True, rule1_min_trailing_silence=1.2, rule2_min_trailing_silence=0.8, rule3_min_utterance_length=300)


def even(x, level):  # a voice across the room as loud as one beside the phone: up at once, down slowly
    y = np.empty_like(x)
    for i in range(0, len(x), 160):
        part = x[i:i + 160]
        level = max(float(np.sqrt(np.mean(part * part))), level * 0.9985)
        y[i:i + 160] = np.clip(part * min(40.0, 0.1 / max(level, 1e-5)), -1, 1)
    return y, level


all_lines, began = {}, time.time()
for url in urls:
    raw = subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-i", url, "-vn", "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True)
    x = np.frombuffer(raw.stdout, dtype=np.int16).astype(np.float32) / 32768
    if len(x) < 16000 * 60:
        print("no sound:", url, raw.stderr[-200:])
        continue
    stream, level, lines, last = ear.create_stream(), 0.0, [], ""
    for i in range(0, len(x), 1600):
        y, level = even(x[i:i + 1600].copy(), level)
        stream.accept_waveform(16000, y)
        while ear.is_ready(stream):
            ear.decode_stream(stream)
        text = ear.get_result(stream).strip()
        last = text or last
        if ear.is_endpoint(stream):
            if last:
                lines.append([round(i / 16000, 1), last])
            last = ""
            ear.reset(stream)
    if last:
        lines.append([round(len(x) / 16000, 1), last])
    all_lines[url.rsplit("/", 1)[-1]] = {"seconds": round(len(x) / 16000), "lines": lines}
    json.dump(all_lines, open(out, "w"))
    print(url.rsplit("/", 1)[-1], round(len(x) / 3600 / 16000, 2), "hours,", len(lines), "lines,", round(time.time() - began), "s")
