import array
import asyncio
import subprocess

import edge_tts
import imageio_ffmpeg

VOIX = "fr-FR-DeniseNeural"
SONS = {
    "BONJOUR": "Bonjour ! Je suis pr\u00eate \u00e0 jouer avec toi.",
    "ATTENTION": "Attention, doucement !",
}
FF = imageio_ffmpeg.get_ffmpeg_exe()


async def synthese(texte, mp3):
    await edge_tts.Communicate(texte, VOIX).save(mp3)


def convertir(mp3, raw):
    subprocess.run(
        [FF, "-y", "-i", mp3,
         "-af", "silenceremove=start_periods=1:start_threshold=-45dB",
         "-ar", "16000", "-ac", "1", "-f", "s16le", raw],
        check=True, capture_output=True)


sortie = [
    "// Genere par generer_sons.py : PCM 16 kHz, 16 bits, mono",
    "#pragma once",
    "#include <Arduino.h>",
    "",
]
for nom, texte in SONS.items():
    mp3 = f"/tmp/{nom}.mp3"
    raw = f"/tmp/{nom}.raw"
    asyncio.run(synthese(texte, mp3))
    convertir(mp3, raw)
    donnees = array.array("h")
    with open(raw, "rb") as f:
        donnees.frombytes(f.read())
    print(f"{nom} : {len(donnees)} echantillons, {len(donnees) / 16000:.1f} s")
    sortie.append(f"const size_t SON_{nom}_N = {len(donnees)};")
    sortie.append(f"const int16_t SON_{nom}[] PROGMEM = {{" + ",".join(str(x) for x in donnees) + "};")

with open("/tmp/sons.h", "w") as f:
    f.write("\n".join(sortie) + "\n")
print("sons.h cree")