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
files += [
    *source.glob("caisson/*.py"),
    *source.glob("tests/test_*.py"),
    *source.glob("eval_lane/*.py"),
    *source.glob("eval_lane/fixtures/*.py"),
    *source.glob("eval_lane/data/*.json"),
    source / "EVAL-DRILLS.md",
    source / "TASK.md",
]
def archive(entries):
    out = io.BytesIO()
    with ZipFile(out, "w") as z:
        for name, data in sorted(entries):
            # Uncompressed for byte-for-byte reproducibility across zlib versions.
            z.writestr(ZipInfo(name), data)
    return out.getvalue()


artifacts = {
    public / "starter.zip": archive([
        ("caisson/" + path.relative_to(source).as_posix(), path.read_bytes())
        for path in files
    ]),
    public / "candidate.zip": archive([
        ("caisson-candidate/TASK.md", (source / "TASK.md").read_bytes()),
        ("caisson-candidate/importer.py", (source / "eval_lane/fixtures/starter.py").read_bytes()),
        ("caisson-candidate/test_importer.py", (source / "eval_lane/fixtures/public_smoke.py").read_bytes()),
    ]),
    public / "build-guide.md": (source / "README.md").read_bytes(),
    public / "eval-drills.md": (source / "EVAL-DRILLS.md").read_bytes(),
}
for path, data in artifacts.items():
    if args.check:
        if not path.exists() or path.read_bytes() != data:
            parser.exit(1, f"{path.name} is stale. Run python3 scripts/build-caisson-download.py\n")
    else:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
print("Caisson starter and build guide match the source.")
