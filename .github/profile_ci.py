"""Offline CI for the organization's profile repository."""
import argparse
from pathlib import Path
import re
import tempfile
import zipfile

parser = argparse.ArgumentParser()
parser.add_argument("stage", choices=["lint", "test", "build"])
parser.add_argument("--root", type=Path, default=Path.cwd())
args = parser.parse_args()
files = ["profile/README.md", "README.md", "CONTRIBUTING.md", "SECURITY.md"]
docs = {}
for name in files:
    path = args.root / name
    if not path.resolve().is_relative_to(args.root.resolve()):
        raise SystemExit("Outside workspace")
    docs[name] = path.read_text(encoding="utf-8-sig")

if args.stage == "lint":
    for name, body in docs.items():
        if not body.strip() or re.search(r"^(<<<<<<<|=======|>>>>>>>)", body, re.M):
            raise SystemExit(f"{name}: empty or unresolved conflict")
elif args.stage == "test":
    profile = docs[files[0]]
    if len(re.findall(r"^# .+", profile, re.M)) != 1:
        raise SystemExit("Expected one profile title")
    if not re.search(r"(?<!!)\[[ \t]*[^\s\[\]][^\[\]\n]*\]\(https://github\.com/tubatek/mfe/?\)", profile):
        raise SystemExit("Missing runtime link")
else:
    with tempfile.TemporaryDirectory() as temp:
        archive = Path(temp) / "profile.zip"
        with zipfile.ZipFile(archive, "w") as bundle:
            for name, body in docs.items():
                bundle.writestr(name, body)
        with zipfile.ZipFile(archive) as bundle:
            if any(bundle.read(name).decode() != body for name, body in docs.items()):
                raise SystemExit("Bundle mismatch")
print(args.stage, "OK")
