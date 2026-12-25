"""Package exactly the files used by the local Caisson build path."""
import argparse
import io
from pathlib import Path
from zipfile import ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
source = root / "examples" / "caisson"
public = root / "public" / "caisson"
parser = argparse.ArgumentParser()
parser.add_argument("--check", action="store_true")
args = parser.parse_args()

files = [
    source / name for name in
    ("README.md", "pyproject.toml", "uv.lock", "Dockerfile", ".dockerignore", ".gitignore")
]
files += [*source.glob("caisson/*.py"), *source.glob("tests/test_*.py")]
out = io.BytesIO()
with ZipFile(out, "w") as z:
    for path in sorted(files):
        member = ZipInfo("caisson/" + path.relative_to(source).as_posix())
        # Store uncompressed for byte-for-byte reproducibility across zlib versions.
        z.writestr(member, path.read_bytes())
artifacts = {
    public / "starter.zip": out.getvalue(),
    public / "build-guide.md": (source / "README.md").read_bytes(),
}
for path, data in artifacts.items():
    if args.check:
        if not path.exists() or path.read_bytes() != data:
            parser.exit(1, f"{path.name} is stale. Run python3 scripts/build-caisson-download.py\n")
    else:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
print("Caisson starter and build guide match the source.")
