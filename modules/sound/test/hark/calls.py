# A call in many voices, and what the recogniser that lies in the app writes for it: as it is, and leaning towards a few words. Made-up names only. Started by .github/workflows/hark-apple.yml.
#   python calls.py say <folder of voices> <out folder> <line> [<line> ...]
#   python calls.py hear <folder of the model> <out.json> <words to lean towards, with commas> <folder of 16 kHz sounds, or one long sound> [...]
#   python calls.py shows <out folder> <item of archive.org>:<how many of its files> [...]
#   python calls.py count <the name, as a pattern> <what was written.json> [...]
import glob, json, os, re, shutil, subprocess, sys, time, urllib.parse, urllib.request, wave
import numpy as np

R = 16000


def read(path):
    with wave.open(path) as w:
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768


def save(path, x):
    with wave.open(path, "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(R)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())


def say(voices, out, *lines):
    import sherpa_onnx as s
    os.makedirs(out, exist_ok=True)
    for name, model in (("us", "en_US-libritts_r-medium"), ("gb", "en_GB-vctk-medium"), ("l2", "en_US-l2arctic-medium")):
        d = f"{voices}/vits-piper-{model}-int8"
        tts = s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(vits=s.OfflineTtsVitsModelConfig(model=f"{d}/{model}.onnx", lexicon="", tokens=f"{d}/tokens.txt", data_dir=f"{d}/espeak-ng-data"), num_threads=3), max_num_sentences=1))
        step = max(1, tts.num_speakers // 16)
        for i in range(16):
            a = tts.generate(lines[i % len(lines)], sid=(i * step) % tts.num_speakers, speed=(1, 1.15, 0.9)[i % 3])
            x = np.asarray(a.samples, dtype=np.float64)
            n = int(len(x) * R / a.sample_rate)
            save(f"{out}/{name}-{i:02d}.wav", np.fft.irfft(np.fft.rfft(x)[: n // 2 + 1], n) * n / len(x))


def even(x, level):  # a voice across the room as loud as one beside the phone: up at once, down slowly (Hark.swift)
    y = np.empty_like(x)
    for i in range(0, len(x), 160):
        part = x[i : i + 160]
        level = max(float(np.sqrt(np.mean(part * part))), level * 0.9985)
        y[i : i + 160] = np.clip(part * min(40.0, 0.1 / max(level, 1e-5)), -1, 1)
    return y, level


def heard(ear, x):
    stream, level, lines, last = ear.create_stream(), 0.0, [], ""
    x = np.concatenate([np.zeros(R // 2, np.float32), x, np.zeros(int(1.2 * R), np.float32)])
    for i in range(0, len(x), 1600):
        y, level = even(x[i : i + 1600].copy(), level)
        stream.accept_waveform(R, y)
        while ear.is_ready(stream):
            ear.decode_stream(stream)
        last = ear.get_result(stream).strip() or last
        if ear.is_endpoint(stream):
            if last:
                lines.append([f"{i / R - 0.5:.1f}", last])
            last = ""
            ear.reset(stream)
    return lines + ([[f"{len(x) / R:.1f}", last]] if last else [])


def hear(model, out, words, *sounds):
    import sherpa_onnx
    f = lambda name: glob.glob(f"{model}/**/{name}", recursive=True)[0]
    tokens = f("tok*.txt")
    with open("/tmp/bpe.vocab", "w") as v:  # the pieces of its words, the commoner first
        v.writelines(f"{l.rsplit(' ', 1)[0]}\t{-i}\n" for i, l in enumerate(open(tokens, encoding="utf-8").read().splitlines()) if l)
    open("/tmp/words.txt", "w").write("\n".join(words.split(",")) + "\n")
    said = {}
    for score in map(float, os.environ.get("LEANS", "0,2,4,6").split(",")):
        more = dict(decoding_method="modified_beam_search", max_active_paths=4, hotwords_file="/tmp/words.txt", hotwords_score=score, modeling_unit="bpe", bpe_vocab="/tmp/bpe.vocab") if score else dict(decoding_method="greedy_search")
        ear = sherpa_onnx.OnlineRecognizer.from_transducer(tokens=tokens, encoder=f("encoder.onnx"), decoder=f("decoder.onnx"), joiner=f("joiner.onnx"), num_threads=2, enable_endpoint_detection=True,
            rule1_min_trailing_silence=1.2, rule2_min_trailing_silence=0.8, rule3_min_utterance_length=300, **more)
        for s in sounds:
            files, began = sorted(glob.glob(f"{s}/*.wav")) if os.path.isdir(s) else [s], time.time()
            said[f"{os.path.basename(s)} · leans {score:g}"] = {os.path.basename(p): heard(ear, read(p)) for p in files}
            print(f"its own: {os.path.basename(s)} · leans {score:g}: {len(files)} sounds in {time.time() - began:.0f} s", flush=True)
    json.dump(said, open(out, "w"), ensure_ascii=False)


def shows(out, *items):
    os.makedirs(out, exist_ok=True)
    for item in items:
        name, most = item.rsplit(":", 1)
        all_files = json.load(urllib.request.urlopen(f"https://archive.org/metadata/{name}", timeout=60))["files"]
        mp3 = sorted((x for x in all_files if x["name"].endswith(".mp3") and int(x.get("size", 0)) > 2_000_000), key=lambda x: (not x["name"].endswith("_64kb.mp3"), x["name"]))[: int(most)]
        for x in mp3:
            to = f"{out}/{name}-{len(os.listdir(out))}"
            urllib.request.urlretrieve(f"https://archive.org/download/{name}/{urllib.parse.quote(x['name'])}", to + ".mp3")
            subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16@16000", "-c", "1", to + ".mp3", to + ".wav"] if shutil.which("afconvert") else ["ffmpeg", "-nostdin", "-loglevel", "error", "-i", to + ".mp3", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", to + ".wav"], check=True)
            os.remove(to + ".mp3")
            print("show:", x["name"], f"{os.path.getsize(to + '.wav') / 32000 / 60:.0f} min", flush=True)


def count(name, *written):
    is_name = re.compile(name, re.I)
    for w in written:
        for way, sounds in json.load(open(w)).items():
            hits = {p: [l for _, l in lines if is_name.search(l)] for p, lines in sounds.items()}
            if len(sounds) > 1:
                kinds = sorted({p.split("-")[0] for p in sounds})
                print(f"{way:34s} {sum(map(bool, hits.values()))} of {len(sounds)}   " + "  ".join(f"{k} {sum(1 for p in sounds if p.startswith(k + '-') and hits[p])}/{sum(1 for p in sounds if p.startswith(k + '-'))}" for k in kinds))
                print("      not: " + " | ".join(f"{p[:-4]}: {' / '.join(l for _, l in sounds[p]) or '-'}" for p in sounds if not hits[p])[:1500])
            else:
                (p, lines), = sounds.items()
                print(f"{way:34s} {len(lines)} lines, {sum(len(l.split()) for _, l in lines)} words, the name in {len(hits[p])}: " + " | ".join(h[:120] for h in hits[p][:8]))


{"say": say, "hear": hear, "shows": shows, "count": count}[sys.argv[1]](*sys.argv[2:])
