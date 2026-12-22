"""Import every public bullet and the roles that use it. No Office install required.

Bullets come from resume_rubrics/public_master/bullets.json, which leaves out private
entries. Contact details and downloads come from the published Word document.
"""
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
BULLETS = (Path(sys.argv[2]) if len(sys.argv) > 2 else PROFILE.parent / "resume_rubrics") / "public_master/bullets.json"
DEFAULT_ROLE = "generic-techie"
EVERYTHING = "complete"
LABELS = {DEFAULT_ROLE: "Developer and DevOps", EVERYTHING: "Everything"}
BASE = PROFILE / "docs/resumes/Matthew_Martin_generic_techie"
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
# First commits, on the last_code_before_ai branch where a project has one.
PROJECT_YEARS = {"Dedlin": 2022, "jiggle_version": 2018, "Toki pona parser": 2014,
                 "ai_shell": 2023, "paipi": 2025, "Ghost in the Lenovo": 2026}
PROJECT = re.compile(r"(.+?)\.? (https://github\.com/\S+) (.+)")
ROLE = re.compile(r".+, .+, \w+ \d{4}-(\w+ \d{4}|current)")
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


def published():
    """Contact lines and bullets from the Word document visitors download."""
    header, bullets = [], []
    section = "header"
    for line in paragraphs():
        if line in ("Professional Experience", "Projects"):
            section = line
        elif section == "header":
            header.append(line)
        elif section == "Professional Experience" and not ROLE.fullmatch(line):
            bullets.append(line)
    return header, bullets


def clean(text):
    return " ".join(text.split())


def when(text):
    month, year = text.split()
    return int(year), f"{year}-{MONTHS.index(month[:3]) + 1:02}"


def read_jobs(source):
    stacks = load("work_experience")["experience"]
    for job in source["jobs"]:
        prefix, tools = STACKS[job["employer"]]
        stack = next(item for item in stacks if item["id"].startswith(prefix))
        if not set(tools).issubset(stack["technologies"]):
            raise ValueError(f"Review the technology list for {job['employer']}")
        current = job["end"] == "current"
        start, start_date = when(job["start"])
        end, end_date = (None, None) if current else when(job["end"])
        yield dict(title=job["title"], company=job["employer"], start=start, end=end,
                   startText=job["start"], startDate=start_date,
                   endText=None if current else job["end"], endDate=end_date, tools=tools,
                   bullets=[dict(text=clean(b["text"]), roles=b["roles"]) for b in job["bullets"]])


def read_projects(source):
    for item in source["projects"]:
        name, url, description = PROJECT.fullmatch(clean(item["text"])).groups()
        yield dict(name=name, year=PROJECT_YEARS[name], url=url, group=item["group"], roles=item["roles"],
                   description=description.replace("simular", "similar"))


def read_roles():
    """Every public résumé, the default first and the complete one last."""
    rows = [row for row in load("resumes")["resumes"] if row["status"] == "active"]
    rows.sort(key=lambda row: (row["id"] != DEFAULT_ROLE, row["id"] == EVERYTHING))
    if rows[0]["id"] != DEFAULT_ROLE or rows[-1]["id"] != EVERYTHING:
        raise ValueError("Review the résumé list in resumes.toml")
    return [dict(id=row["id"], label=LABELS.get(row["id"], row["label"]), pdf=row["url"],
                 docx=row["url"].removesuffix(".pdf") + ".docx") for row in rows]


def read_resume():
    source = json.loads(BULLETS.read_text(encoding="utf-8"))
    header, bullets = published()
    roles = read_roles()
    jobs = list(read_jobs(source))
    projects = list(read_projects(source))
    known = {role["id"] for role in roles}
    used = {role for item in [b for job in jobs for b in job["bullets"]] + projects for role in item["roles"]}
    if used != known - {EVERYTHING}:
        raise ValueError(f"Bullets and résumé list name different roles: {used ^ (known - {EVERYTHING})}")
    default = [b["text"] for job in jobs for b in job["bullets"] if DEFAULT_ROLE in b["roles"]]
    if default != bullets:
        raise ValueError("The Word document and bullets.json differ. Run make recut in resume_rubrics first.")
    name, contact, _, summary, education, clearance = header
    location, phone, email = contact.split(" | ")
    profiles = {p["service"]: p["url"] for p in load("identity")["profiles"]}
    links = {label: profiles[key] for label, key in [
        ("GitHub", "Github"), ("LinkedIn", "LinkedIn"), ("Mastodon", "Mastodon"), ("Bluesky", "BlueSky")
    ]}
    return dict(name=name, location=location, phone=phone, email=email, summary=summary,
                education=education, clearance=clearance, profiles=links, defaultRole=DEFAULT_ROLE,
                roles=roles, jobs=jobs, projects=projects)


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
