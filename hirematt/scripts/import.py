"""Refresh a reviewable snapshot from Matthew's published complete Word résumé."""
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile
import json
import re
import sys

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1]) if len(sys.argv)>1 else root.parent.parent / "matthewdeanmartin/docs/resumes/Matthew_Martin_complete.docx"
generic = json.loads((root.parent / "hire-matt/src/data/resume.json").read_text(encoding="utf8"))
with ZipFile(source) as doc:
    paragraphs = [" ".join("".join(t.text or "" for t in p.findall(".//{*}t")).split())
                  for p in ElementTree.fromstring(doc.read("word/document.xml")).findall(".//{*}p")]
jobs = []
for line in paragraphs[paragraphs.index("Professional Experience")+1:paragraphs.index("Projects")]:
    if match := re.fullmatch(r"(.+), (.+), (\d{4})-(\d{4}|current)", line):
        title, company, start, end = match.groups()
        job = next(j for j in generic["jobs"] if j["company"] == company)
        if (title, int(start), None if end=="current" else int(end)) != (job["title"],job["start"],job["end"]):
            raise ValueError("Review role dates or title for " + company)
        jobs.append({**job, "id":re.sub("[^a-z0-9]+","-",company.lower())+"-"+start, "bullets":[]})
    elif line:
        jobs[-1]["bullets"].append(line)
if len(jobs)!=len(generic["jobs"]) or len({j["id"] for j in jobs})!=len(jobs):
    raise ValueError("Review job headings")
out = root / "data/complete.json"
previous = json.loads(out.read_text(encoding="utf8")) if out.exists() else []
for job in jobs:
    old = {b["text"]:b["id"] for prev in previous if prev["id"]==job["id"] for b in prev["bullets"]}
    number = max([int(key.split(".")[-1]) for key in old.values()] or [0])
    if not job["bullets"] or len(set(job["bullets"]))!=len(job["bullets"]):
        raise ValueError("Review bullets for "+job["id"])
    for index, text in enumerate(job["bullets"]):
        if text not in old:
            number += 1
            old[text] = f'{job["id"]}.{number}'
        job["bullets"][index] = {"id":old[text], "text":text}
out.parent.mkdir(exist_ok=True)
out.write_text(json.dumps(jobs,ensure_ascii=False,indent=2)+"\n", encoding="utf8",newline="\n")
