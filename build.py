# Builds public/index.html (the website) as one self-contained file from the shared engine in extension/.
import pathlib
root = pathlib.Path(__file__).parent
ext = root / "extension"
t = (root / "website" / "template.html").read_text()
for marker, f in [("/*CSS*/", "ui.css"), ("/*FEATURES*/", "features.js"), ("/*DETECTOR*/", "detector.js"), ("/*UI*/", "ui.js")]:
    t = t.replace(marker, (ext / f).read_text())
(root / "public").mkdir(exist_ok=True)
(root / "public" / "index.html").write_text(t)
print("built public/index.html")
