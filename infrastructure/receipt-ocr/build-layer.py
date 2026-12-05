"""Package the two Linux ARM64 shared libraries Tess4J loads and the English model."""
import argparse
import hashlib
import io
from pathlib import Path
import stat
from urllib.request import urlopen
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[2]
MAVEN = "https://repo.maven.apache.org/maven2/org/bytedeco"
PRESETS = "https://raw.githubusercontent.com/bytedeco/javacpp-presets/d57d8a28635211e174df378611cb1952f751c943"
MODEL_LICENSE = "https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/87416418657359cb625c412a48b6e1d6d41c29bd/LICENSE"
# (Maven artifact, version, SHA-256 of its linux-arm64 JAR, ELF name)
LIBRARIES = (
    ("leptonica", "1.87.0-1.5.14", "c39d53a254e06c7de7193bb3f6d1046238ff8b623ecbcf8a42daf81fbaf227c2", "libleptonica.so.6"),
    ("tesseract", "5.5.3-1.5.14", "7fb3acb7bd14ec3355c62a1e4129fea8b5ea6b017002d2ebf74217eef8af502f", "libtesseract.so.5.5"),
)
LEPTONICA_LICENSES = (
    "leptonica-license.txt", "COPYING.giflib", "COPYING.libwebp", "COPYRIGHT.tiff",
    "LICENSE.libjpeg-turbo", "LICENSE.libpng", "LICENSE.openjpeg", "LICENSE.zlib",
)


def download(url):
    with urlopen(url, timeout=30) as response:
        return response.read()


def verified(data, expected, name):
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError(f"Checksum mismatch for {name}")
    return data


def write_entry(archive, name, data, mode=stat.S_IFREG | 0o644):
    entry = ZipInfo(name)  # fixed ZIP timestamp
    entry.create_system = 3
    entry.external_attr = mode << 16
    archive.writestr(entry, data, compress_type=ZIP_DEFLATED)


def build(output):
    entries = {}
    for artifact, version, digest, library in LIBRARIES:
        filename = f"{artifact}-{version}-linux-arm64.jar"
        data = verified(download(f"{MAVEN}/{artifact}/{version}/{filename}"), digest, filename)
        with ZipFile(io.BytesIO(data)) as jar:
            entries[f"lib/{library}"] = jar.read(f"org/bytedeco/{artifact}/linux-arm64/{library}")
    entries["tessdata/eng.traineddata"] = verified(
        (ROOT / "OCR/tessdata/eng.traineddata").read_bytes(),
        "7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2", "English model")
    for name in LEPTONICA_LICENSES:
        entries[f"licenses/leptonica/{name}"] = download(f"{PRESETS}/leptonica/{name}")
    entries["licenses/tesseract/LICENSE"] = download(f"{PRESETS}/tesseract/LICENSE")
    entries["licenses/javacpp-presets/LICENSE.txt"] = download(f"{PRESETS}/LICENSE.txt")
    entries["licenses/tessdata_fast/LICENSE"] = download(MODEL_LICENSE)

    output.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(output, "w") as archive:
        for name in sorted(entries):
            write_entry(archive, name, entries[name])
        for artifact, _, _, library in LIBRARIES:
            write_entry(archive, f"lib/lib{artifact}.so", library, stat.S_IFLNK | 0o777)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="Path of the deployment ZIP")
    build(parser.parse_args().output)
