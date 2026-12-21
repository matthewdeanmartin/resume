"""Import the published Generic Techie document. No Office install required."""
import json
import re
import shutil
import sys
import tomllib
import zipfile
from pathlib import Path
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
PROFILE = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent.parent / "matthewdeanmartin"
BASE = PROFILE / "docs/resumes/Matthew_Martin_generic_techie"
# First commits on each project's last_code_before_ai branch.
PROJECT_YEARS = {"Dedlin": 2022, "jiggle_version": 2018, "Toki pona parser": 2014}
ROLE = re.compile(r"(.+), (.+), (\d{4})-(\d{4}|current)")
# The document groups some contracts and uses different dates from work_experience.toml.
# Use that file only to supplement the list of tools for each employer.
STACKS = {
    "Booz Allen": ("booz-allen", ["CloudFormation", "Docker", "AWS Lambda"]),
    "Artemis Consulting": ("artemis", ["GitLab CI", "Selenium"]),
    "ASRC": ("asrc", ["Kubernetes", "Azure", "Jenkins"]),
    "Burson Marsteller": ("burson", ["Celery", "Ansible"]),
    "Fors Marsh": ("fors-marsh", ["TypeScript", "JavaScript"]),
    "CACI": ("caci", ["C#", "ASP.NET", "PL/SQL"]),
    "Procentrix": ("procentrix", ["T-SQL", "JavaScript"]),
    "DRC": ("dynamics", ["SSIS", "VB.NET"]),
    "Prince William County": ("prince-william", ["T-SQL", "Visual FoxPro", "VBA"]),
}


def load(name):
    return tomllib.loads((PROFILE / f"data/{name}.toml").read_text(encoding="utf-8"))


def paragraphs():
    with zipfile.ZipFile(BASE.with_suffix(".docx")) as doc:
        root = ElementTree.fromstring(doc.read("word/document.xml"))
    for p in root.findall(".//{*}p"):
        text = "".join(t.text or "" for t in p.findall(".//{*}t"))
        if text.strip():
            yield " ".join(text.split())


def read_resume():
    header, roles, projects = [], [], []
    section = "header"
    stacks = load("work_experience")["experience"]
    for line in paragraphs():
        if line in ("Professional Experience", "Projects"):
            section = line
        elif section == "header":
            header.append(line)
        elif section == "Professional Experience":
            if match := ROLE.fullmatch(line):
                title, company, start, end = match.groups()
                prefix, tools = STACKS[company]
                source = next(job for job in stacks if job["id"].startswith(prefix))
                if not set(tools).issubset(source["technologies"]):
                    raise ValueError(f"Review the technology list for {company}")
                roles.append(dict(title=title, company=company, start=int(start),
                                  end=None if end == "current" else int(end), tools=tools, bullets=[]))
            else:
                roles[-1]["bullets"].append(line)
        elif line != "Pre-AI Projects, Handwritten Code":
            name, link = line.split(" https://github.com/")
            url, description = link.split(" ", 1)
            projects.append(dict(name=name, year=PROJECT_YEARS[name], url="https://github.com/" + url,
                                 description=description.replace("simular", "similar")))

    if not roles or not projects or any(not job["bullets"] for job in roles):
        raise ValueError("Review the headings in the Generic Techie document")
    name, contact, _, summary, education, clearance = header
    location, phone, email = contact.split(" | ")
    profiles = {p["service"]: p["url"] for p in load("identity")["profiles"]}
    links = {label: profiles[key] for label, key in [
        ("GitHub", "Github"), ("LinkedIn", "LinkedIn"), ("Mastodon", "Mastodon"), ("Bluesky", "BlueSky")
    ]}
    return dict(name=name, location=location, phone=phone, email=email, summary=summary,
                education=education, clearance=clearance, profiles=links, jobs=roles, projects=projects)


if __name__ == "__main__":
    document = read_resume()
    (ROOT / "src/data/resume.json").write_text(
        json.dumps(document, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n"
    )
    for extension in (".pdf", ".docx"):
        shutil.copyfile(BASE.with_suffix(extension), ROOT / f"public/Matthew_Martin{extension}")
    vcard = [
        "BEGIN:VCARD", "VERSION:3.0", "N:Martin;Matthew;;;", "FN:" + document["name"],
        "EMAIL:" + document["email"], "TEL;TYPE=VOICE:" + document["phone"],
        "URL:https://matthewdeanmartin.github.io/resume/", "END:VCARD", "",
    ]
    (ROOT / "public/Matthew_Martin.vcf").write_bytes("\r\n".join(vcard).encode())
